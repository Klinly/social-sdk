export { createMockProvider } from "./provider.js";
export type { MockProvider, MockProviderOptions } from "./provider.js";

export {
  createMockStore,
  type MockPost,
  type MockComment,
  type MockWebhook,
  type MockAnalytics,
  type MockAnalyticsPoint,
  type MockUser,
  type MockMediaRecord,
  type MockNotification,
  type MockMention,
  type MockMessage,
  type MockLike,
  type MockShare,
  type MockBookmark,
  type ScenarioProfile,
  type AccountPersona,
  type EngagementLevel,
  type CommentStyle,
  type MockStore,
  type MockStoreOptions,
  type MockStoreSnapshot,
} from "./store.js";

export { createMockCapabilities, MOCK_PLATFORM_ID } from "./capabilities.js";
export { createSeededRandom, createSeededId, hashSeed } from "./prng.js";

export {
  loadScenarios,
  saveScenarios,
  normalizeScenarios,
  resolveScenarioFlags,
  applyScenarios,
  mergeRuntimeScenarios,
  scenarioToError,
  isScenarioEnabled,
  ALL_SCENARIO_IDS,
  type ScenarioFlags,
  type ScenariosConfig,
  type ScenariosInput,
  type ScenarioOperation,
  type ApplyScenariosOptions,
} from "./scenarios.js";

export type { PublishInput } from "./publish.js";

import type {
  OAuthSessionStore,
  OAuthCredentials,
  PlatformCredentials,
  SocialSDKConfig,
  TokenStorage,
} from "@social-sdk/types";
import type { MockProviderOptions } from "./provider.js";
import { createMockProvider } from "./provider.js";

export interface CreateMockSocialSDKOptions extends MockProviderOptions {
  storage?: TokenStorage;
  sessionStore?: OAuthSessionStore;
  credentials?: PlatformCredentials;
  organizationId?: string;
  logLevel?: SocialSDKConfig["logLevel"];
  debug?: boolean;
  verbose?: boolean;
  defaultTimeoutMs?: number;
  /** Enable filesystem request logging (writes .social-sdk/logs.jsonl). */
  devtools?: SocialSDKConfig["devtools"];
  environment?: SocialSDKConfig["environment"];
}

export interface MockSocialSDKResult {
  sdk: import("@social-sdk/core").SocialSDK;
  provider: import("./provider.js").MockProvider;
}

const DEFAULT_MOCK_CREDENTIALS: OAuthCredentials = {
  clientId: "mock-client-id",
  clientSecret: "mock-client-secret",
  redirectUri: "http://127.0.0.1:0/callback",
  scopes: ["read", "write", "publish"],
};

/**
 * Wires `createSocialSDK` with a mock provider and in-memory storage.
 * Uses dynamic import for `@social-sdk/core` so bundlers can tree-shake when unused.
 */
export async function createMockSocialSDK(
  options: CreateMockSocialSDKOptions = {},
): Promise<MockSocialSDKResult> {
  const { createSocialSDK } = await import("@social-sdk/core");
  const { createMemoryTokenStorage, createMemorySessionStore } = await import(
    "@social-sdk/utils"
  );

  const {
    seed,
    directory,
    latencyMs,
    failPublish,
    scenarios,
    cwd,
    storage,
    sessionStore,
    credentials,
    organizationId,
    logLevel,
    debug,
    verbose,
    defaultTimeoutMs,
    devtools,
    environment,
  } = options;

  const provider = createMockProvider({
    seed,
    directory,
    latencyMs,
    failPublish,
    scenarios,
    cwd,
  });

  const sdk = createSocialSDK({
    providers: [provider],
    storage: storage ?? createMemoryTokenStorage(),
    sessionStore: sessionStore ?? createMemorySessionStore(),
    credentials: {
      mock: DEFAULT_MOCK_CREDENTIALS,
      ...credentials,
    },
    organizationId,
    logLevel,
    debug,
    verbose,
    defaultTimeoutMs,
    devtools,
    environment,
  });

  return { sdk, provider };
}
