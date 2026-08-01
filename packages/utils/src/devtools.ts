import { appendFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type {
  DevtoolsOptions,
  DevtoolsRecorder,
  InspectedRequest,
  LogEvent,
  Logger,
  SdkEnvironment,
  TimelineEvent,
} from "@social-sdk/types";
import { createId, maskToken } from "./crypto.js";
import { createLogger, formatLogEvent } from "./logger.js";

const SENSITIVE_HEADER_KEYS = new Set([
  "authorization",
  "proxy-authorization",
  "x-api-key",
  "api-key",
  "cookie",
  "set-cookie",
]);

export function resolveSocialSdkRoot(cwd = process.cwd()): string {
  return join(cwd, ".social-sdk");
}

export function maskHeaders(
  headers?: Record<string, string>,
): Record<string, string> | undefined {
  if (!headers) return undefined;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    out[key] = SENSITIVE_HEADER_KEYS.has(key.toLowerCase())
      ? maskToken(value)
      : value;
  }
  return out;
}

function looksLikeSecretString(value: string): boolean {
  if (value.length < 16) return false;
  if (/^(Bearer\s+)/i.test(value)) return true;
  if (/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(value)) {
    return true;
  }
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(value)) return true;
  if (/\b(sk|rk|pk)-[A-Za-z0-9]{20,}\b/.test(value)) return true;
  if (/\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{20,}\b/.test(value)) return true;
  if (/\bxox[baprs]-[A-Za-z0-9-]{10,}\b/.test(value)) return true;
  return false;
}

export function maskDeep<T>(value: T, depth = 0): T {
  if (depth > 8 || value == null) return value;
  if (typeof value === "string") {
    if (looksLikeSecretString(value)) {
      return maskToken(value.replace(/^Bearer\s+/i, "")) as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => maskDeep(item, depth + 1)) as T;
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(obj)) {
      if (
        /token|secret|password|authorization|client_secret|code_verifier|codeverifier|code_challenge|codechallenge|pkce|api[_-]?key|cookie/i.test(
          key,
        )
      ) {
        out[key] =
          typeof nested === "string" ? maskToken(nested) : "[redacted]";
      } else {
        out[key] = maskDeep(nested, depth + 1);
      }
    }
    return out as T;
  }
  return value;
}

async function appendJsonl(path: string, record: unknown): Promise<void> {
  await mkdir(join(path, ".."), { recursive: true });
  await appendFile(path, `${JSON.stringify(record)}\n`, "utf8");
}

export interface CreateDevtoolsRecorderOptions extends DevtoolsOptions {
  environment?: SdkEnvironment;
}

/**
 * Filesystem recorder for local diagnostics (CLI inspect / doctor).
 * Writes JSONL to `.social-sdk/logs.jsonl` consumed by CLI commands that read `.social-sdk/logs.jsonl`.
 */
export function createDevtoolsRecorder(
  options: CreateDevtoolsRecorderOptions = {},
): DevtoolsRecorder {
  const cwd = options.cwd ?? process.cwd();
  const logsPath = join(resolveSocialSdkRoot(cwd), "logs.jsonl");
  const environment = options.environment ?? "sandbox";
  let queue: Promise<void> = Promise.resolve();

  function enqueue(record: Record<string, unknown>): void {
    queue = queue
      .then(() => appendJsonl(logsPath, record))
      .catch(() => undefined);
  }

  return {
    recordRequest(request) {
      const id = request.id ?? createId("req");
      const record: InspectedRequest = {
        ...request,
        id,
        type: "request",
        environment: request.environment ?? environment,
        timestamp: request.timestamp ?? Date.now(),
        providerRequest: request.providerRequest
          ? {
              ...request.providerRequest,
              headers: maskHeaders(request.providerRequest.headers),
              body: maskDeep(request.providerRequest.body),
            }
          : undefined,
        sdkPayload: maskDeep(request.sdkPayload),
        providerResponse: request.providerResponse
          ? {
              ...request.providerResponse,
              headers: maskHeaders(request.providerResponse.headers),
              body: maskDeep(request.providerResponse.body),
            }
          : undefined,
        normalizedResponse: maskDeep(request.normalizedResponse),
        error: request.error
          ? { ...request.error, raw: maskDeep(request.error.raw) }
          : undefined,
        message:
          request.message ??
          `${request.sdkFunction}${request.platform ? ` · ${request.platform}` : ""}`,
        level:
          request.severity === "error"
            ? "error"
            : request.severity === "warn"
              ? "warn"
              : "info",
      };
      enqueue(record as unknown as Record<string, unknown>);
    },

    recordTimeline(event) {
      const id = event.id ?? createId("evt");
      const record: TimelineEvent = {
        ...event,
        id,
        type: "timeline",
        environment: event.environment ?? environment,
        timestamp: event.timestamp ?? Date.now(),
        data: event.data ? maskDeep(event.data) : undefined,
      };
      enqueue(record as unknown as Record<string, unknown>);
    },

    recordLog(event) {
      enqueue({
        type: "log",
        level: event.level,
        message: event.message,
        timestamp: event.timestamp,
        correlationId: event.correlationId,
        platform: event.platform,
        operation: event.operation,
        requestId: event.requestId,
        durationMs: event.durationMs,
        retries: event.retries,
        environment,
        data: event.data ? maskDeep(event.data) : undefined,
      });
    },
  };
}

/**
 * Logger that mirrors to console and optionally to a DevtoolsRecorder.
 */
export function createDevtoolsLogger(options: {
  recorder: DevtoolsRecorder;
  level?: LogEvent["level"];
  debug?: boolean;
  verbose?: boolean;
  console?: boolean;
}): Logger {
  const consoleEnabled = options.console !== false;
  const base = createLogger({
    level: options.level,
    debug: options.debug,
    verbose: options.verbose,
    sink: consoleEnabled
      ? undefined
      : () => {
          /* silent console */
        },
  });

  return (event: LogEvent) => {
    base(event);
    void options.recorder.recordLog(event);

    // Promote structured HTTP / retry events into inspector + timeline
    if (event.data?.devtoolsRequest) {
      void options.recorder.recordRequest(
        event.data.devtoolsRequest as Omit<InspectedRequest, "type" | "id">,
      );
    }
    if (event.data?.devtoolsTimeline) {
      void options.recorder.recordTimeline(
        event.data.devtoolsTimeline as Omit<TimelineEvent, "type" | "id">,
      );
    }
    if (event.operation === "http" && event.data?.method && event.data?.url) {
      void options.recorder.recordRequest({
        sdkFunction: "http.request",
        platform: event.platform,
        correlationId: event.correlationId,
        requestId: event.requestId,
        durationMs: event.durationMs,
        retries: event.retries,
        timestamp: event.timestamp,
        method: String(event.data.method),
        url: String(event.data.url),
        status: (event.data.status as number | undefined) ?? (event.level === "error" ? "error" : "ok"),
        severity:
          event.level === "error"
            ? "error"
            : event.level === "warn"
              ? "warn"
              : "info",
        providerRequest: {
          method: String(event.data.method),
          url: String(event.data.url),
          headers: event.data.headers as Record<string, string> | undefined,
          body: event.data.requestBody,
        },
        providerResponse: event.data.responseBody
          ? {
              status: event.data.status as number | undefined,
              headers: event.data.responseHeaders as
                | Record<string, string>
                | undefined,
              body: event.data.responseBody,
            }
          : undefined,
        message: event.message,
      });
    }
    if (event.retries !== undefined && event.message.startsWith("Retrying")) {
      void options.recorder.recordTimeline({
        event: "retry",
        severity: "warn",
        message: event.message,
        platform: event.platform,
        correlationId: event.correlationId,
        timestamp: event.timestamp,
        latencyMs: event.durationMs,
      });
    }
  };
}

export function composeLoggers(...loggers: Array<Logger | undefined>): Logger {
  return (event) => {
    for (const logger of loggers) {
      logger?.(event);
    }
  };
}

export function formatDevtoolsConsoleLine(event: LogEvent): string {
  return formatLogEvent(event);
}
