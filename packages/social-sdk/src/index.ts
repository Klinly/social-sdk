/**
 * social-sdk — convenience entry that re-exports core + all first-party providers.
 *
 * ```ts
 * import { createSocialSDK, createXProvider, createMockProvider } from "social-sdk";
 * ```
 *
 * For tree-shaking / smaller installs, import from individual packages instead:
 * `@social-sdk/core`, `@social-sdk/x`, etc.
 */

export {
  createSocialSDK,
  SocialSDK,
  createProviderRegistry,
  createAuthApi,
  createPostsApi,
  createMemoryTokenStorage,
  createFilesystemTokenStorage,
  createMemorySessionStore,
  createFilesystemSessionStore,
  createMemoryIdempotencyStore,
  createLogger,
  createDevtoolsRecorder,
  createDevtoolsLogger,
  composeLoggers,
  createError,
  maskToken,
} from "@social-sdk/core";

export type {
  SocialSDKInstance,
  AuthApi,
  PostsApi,
  ProviderRegistry,
  SocialSDKConfig,
  SocialProvider,
  PlatformId,
  ConnectedAccount,
  CreatePostInput,
  CreatePostResult,
  PlatformCapabilities,
  SocialError,
  TokenStorage,
  OAuthSessionStore,
  TokenSet,
  MediaItem,
  SdkEnvironment,
  ScenarioId,
  InspectedRequest,
  TimelineEvent,
  DevtoolsOptions,
  DevtoolsRecorder,
} from "@social-sdk/core";

export { createXProvider } from "@social-sdk/x";
export { createBlueskyProvider, loginWithAppPassword } from "@social-sdk/bluesky";
export { createInstagramProvider } from "@social-sdk/instagram";
export { createFacebookProvider } from "@social-sdk/facebook";
export {
  createMockProvider,
  createMockSocialSDK,
  loadScenarios,
  saveScenarios,
} from "@social-sdk/mock-provider";
