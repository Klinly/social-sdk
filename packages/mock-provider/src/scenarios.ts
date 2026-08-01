import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ErrorCode, PlatformId, ScenarioId, SocialError } from "@social-sdk/types";
import { createError, sleep } from "@social-sdk/utils";

export type ScenarioFlags = Partial<Record<ScenarioId, boolean>>;

export interface ScenariosConfig {
  global?: ScenarioFlags;
  platforms?: Partial<Record<string, ScenarioFlags>>;
}

export type ScenariosInput = ScenarioFlags | ScenariosConfig;

export const ALL_SCENARIO_IDS: readonly ScenarioId[] = [
  "oauth_expired",
  "invalid_token",
  "rate_limited",
  "server_error",
  "bad_gateway",
  "timeout",
  "network_offline",
  "permission_missing",
  "invalid_scope",
  "media_too_large",
  "upload_failed",
  "webhook_failure",
  "malformed_json",
  "slow_network",
  "partial_failure",
  "provider_outage",
] as const;

function isScenariosConfig(value: unknown): value is ScenariosConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return "global" in value || "platforms" in value;
}

export function normalizeScenarios(input?: ScenariosInput | null): ScenariosConfig {
  if (!input) return {};
  if (isScenariosConfig(input)) {
    return {
      global: input.global ? { ...input.global } : undefined,
      platforms: input.platforms
        ? Object.fromEntries(
            Object.entries(input.platforms).map(([k, v]) => [k, v ? { ...v } : v]),
          )
        : undefined,
    };
  }
  return { global: { ...input } };
}

export function resolveScenarioFlags(
  config: ScenariosConfig | undefined,
  platform?: string,
): ScenarioFlags {
  const merged: ScenarioFlags = { ...(config?.global ?? {}) };
  if (platform && config?.platforms?.[platform]) {
    Object.assign(merged, config.platforms[platform]);
  }
  return merged;
}

export function isScenarioEnabled(
  flags: ScenarioFlags | undefined,
  id: ScenarioId,
): boolean {
  return Boolean(flags?.[id]);
}

export async function loadScenarios(cwd: string = process.cwd()): Promise<ScenariosConfig> {
  try {
    const raw = await readFile(join(cwd, ".social-sdk", "scenarios.json"), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return normalizeScenarios(parsed as ScenariosInput);
  } catch {
    return {};
  }
}

export async function saveScenarios(
  cwd: string,
  scenarios: ScenariosInput,
): Promise<void> {
  const dir = join(cwd, ".social-sdk");
  await mkdir(dir, { recursive: true });
  await writeFile(
    join(dir, "scenarios.json"),
    JSON.stringify(normalizeScenarios(scenarios), null, 2),
    "utf8",
  );
}

export type ScenarioOperation =
  | "oauth"
  | "publish"
  | "upload"
  | "delete"
  | "webhook"
  | "refresh"
  | "validate";

interface ScenarioErrorSpec {
  code: ErrorCode;
  message: string;
  retryable?: boolean;
  status?: number;
  retryAfterMs?: number;
}

const SCENARIO_ERRORS: Partial<Record<ScenarioId, ScenarioErrorSpec>> = {
  oauth_expired: {
    code: "token_expired",
    message: "Mock scenario: OAuth token expired.",
    retryable: true,
    status: 401,
  },
  invalid_token: {
    code: "invalid_token",
    message: "Mock scenario: invalid access token.",
    retryable: false,
    status: 401,
  },
  rate_limited: {
    code: "rate_limited",
    message: "Mock scenario: rate limited.",
    retryable: true,
    status: 429,
    retryAfterMs: 1000,
  },
  server_error: {
    code: "provider_error",
    message: "Mock scenario: internal server error.",
    retryable: true,
    status: 500,
  },
  bad_gateway: {
    code: "provider_error",
    message: "Mock scenario: bad gateway.",
    retryable: true,
    status: 502,
  },
  timeout: {
    code: "timeout",
    message: "Mock scenario: request timed out.",
    retryable: true,
    status: 408,
  },
  network_offline: {
    code: "network_error",
    message: "Mock scenario: network offline.",
    retryable: true,
  },
  permission_missing: {
    code: "missing_permission",
    message: "Mock scenario: required permission missing.",
    retryable: false,
    status: 403,
  },
  invalid_scope: {
    code: "oauth_error",
    message: "Mock scenario: invalid or missing OAuth scope.",
    retryable: false,
    status: 403,
  },
  media_too_large: {
    code: "validation_error",
    message: "Mock scenario: media file too large.",
    retryable: false,
    status: 413,
  },
  upload_failed: {
    code: "media_upload_failed",
    message: "Mock scenario: media upload failed.",
    retryable: true,
    status: 500,
  },
  webhook_failure: {
    code: "provider_error",
    message: "Mock scenario: webhook delivery failed.",
    retryable: true,
    status: 500,
  },
  malformed_json: {
    code: "provider_error",
    message: "Mock scenario: malformed JSON response from provider.",
    retryable: false,
    status: 502,
  },
  partial_failure: {
    code: "publish_failed",
    message: "Mock scenario: partial failure while publishing.",
    retryable: true,
    status: 500,
  },
  provider_outage: {
    code: "provider_error",
    message: "Mock scenario: provider outage.",
    retryable: true,
    status: 503,
  },
};

const OPERATION_SCENARIOS: Record<ScenarioOperation, ScenarioId[]> = {
  oauth: [
    "provider_outage",
    "network_offline",
    "slow_network",
    "timeout",
    "rate_limited",
    "server_error",
    "bad_gateway",
    "oauth_expired",
    "invalid_token",
    "invalid_scope",
    "permission_missing",
    "malformed_json",
  ],
  refresh: [
    "provider_outage",
    "network_offline",
    "slow_network",
    "timeout",
    "rate_limited",
    "oauth_expired",
    "invalid_token",
    "server_error",
    "bad_gateway",
  ],
  validate: [
    "provider_outage",
    "network_offline",
    "slow_network",
    "oauth_expired",
    "invalid_token",
    "permission_missing",
    "invalid_scope",
  ],
  publish: [
    "provider_outage",
    "network_offline",
    "slow_network",
    "timeout",
    "rate_limited",
    "server_error",
    "bad_gateway",
    "oauth_expired",
    "invalid_token",
    "permission_missing",
    "invalid_scope",
    "partial_failure",
    "malformed_json",
  ],
  upload: [
    "provider_outage",
    "network_offline",
    "slow_network",
    "timeout",
    "rate_limited",
    "media_too_large",
    "upload_failed",
    "server_error",
    "bad_gateway",
    "oauth_expired",
    "invalid_token",
    "permission_missing",
    "malformed_json",
  ],
  delete: [
    "provider_outage",
    "network_offline",
    "slow_network",
    "timeout",
    "rate_limited",
    "server_error",
    "bad_gateway",
    "oauth_expired",
    "invalid_token",
    "permission_missing",
    "malformed_json",
  ],
  webhook: [
    "provider_outage",
    "network_offline",
    "slow_network",
    "webhook_failure",
    "server_error",
    "bad_gateway",
    "timeout",
    "malformed_json",
  ],
};

const SLOW_NETWORK_MS = 1500;

export function scenarioToError(
  scenario: ScenarioId,
  platform: PlatformId,
  operation: string,
): SocialError {
  const spec = SCENARIO_ERRORS[scenario] ?? {
    code: "provider_error" as ErrorCode,
    message: `Mock scenario: ${scenario}`,
    retryable: true,
  };

  return createError({
    platform,
    operation,
    code: spec.code,
    message: spec.message,
    retryable: spec.retryable,
    status: spec.status,
    retryAfterMs: spec.retryAfterMs,
    details: { scenario },
    providerCode: scenario,
  });
}

export interface ApplyScenariosOptions {
  flags: ScenarioFlags;
  operation: ScenarioOperation;
  platform: PlatformId;
  slowNetworkMs?: number;
}

/**
 * Applies enabled failure scenarios for an operation.
 * Throws SocialError for failure scenarios; delays for slow_network.
 */
export async function applyScenarios(options: ApplyScenariosOptions): Promise<void> {
  const { flags, operation, platform, slowNetworkMs = SLOW_NETWORK_MS } = options;
  const candidates = OPERATION_SCENARIOS[operation];

  if (isScenarioEnabled(flags, "slow_network") && candidates.includes("slow_network")) {
    await sleep(slowNetworkMs);
  }

  for (const id of candidates) {
    if (id === "slow_network") continue;
    if (!isScenarioEnabled(flags, id)) continue;
    throw scenarioToError(id, platform, operation);
  }
}

/** Merge file-based and option-based scenarios, then resolve for a platform. */
export async function mergeRuntimeScenarios(options: {
  cwd?: string;
  scenarios?: ScenariosInput;
  platform?: string;
}): Promise<ScenarioFlags> {
  const fromFile = await loadScenarios(options.cwd ?? process.cwd());
  const fromOptions = normalizeScenarios(options.scenarios);

  const platformKeys = new Set([
    ...Object.keys(fromFile.platforms ?? {}),
    ...Object.keys(fromOptions.platforms ?? {}),
  ]);

  const platforms: NonNullable<ScenariosConfig["platforms"]> = {};
  for (const key of platformKeys) {
    platforms[key] = {
      ...(fromFile.platforms?.[key] ?? {}),
      ...(fromOptions.platforms?.[key] ?? {}),
    };
  }

  const merged: ScenariosConfig = {
    global: { ...(fromFile.global ?? {}), ...(fromOptions.global ?? {}) },
    platforms: platformKeys.size > 0 ? platforms : undefined,
  };

  return resolveScenarioFlags(merged, options.platform);
}
