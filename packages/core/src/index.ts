export { createSocialSDK, SocialSDK } from "./client.js";
export type { SocialSDK as SocialSDKInstance } from "./client.js";

export { createProviderRegistry } from "./registry.js";
export type { ProviderRegistry } from "./registry.js";

export { createAuthApi } from "./auth.js";
export type { AuthApi } from "./auth.js";

export { createPostsApi } from "./posts.js";
export type { PostsApi } from "./posts.js";

// Re-export commonly used types for convenience
export type {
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
} from "@social-sdk/types";

export {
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
} from "@social-sdk/utils";

export type {
  SdkEnvironment,
  ScenarioId,
  InspectedRequest,
  TimelineEvent,
  DevtoolsOptions,
  DevtoolsRecorder,
} from "@social-sdk/types";
