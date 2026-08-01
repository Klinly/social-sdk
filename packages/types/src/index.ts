export type { PlatformId, AccountType, TokenType } from "./platform.js";

export type {
  TokenSet,
  ConnectedAccount,
  TokenStorage,
} from "./storage.js";

export type { ErrorCode, SocialError } from "./errors.js";
export { isSocialError } from "./errors.js";

export type {
  MediaItem,
  LinkMetadata,
  PlatformPostOverride,
  CreatePostInput,
  PublishResultItem,
  CreatePostResult,
  DeletePostInput,
  DeletePostResult,
} from "./posts.js";

export type {
  PostCapabilities,
  AuthCapabilities,
  PlatformCapabilities,
} from "./capabilities.js";

export type {
  OAuthCredentials,
  OAuthStartOptions,
  OAuthStartResult,
  OAuthCallbackInput,
  OAuthCallbackResult,
  RefreshTokenInput,
  RefreshTokenResult,
  PendingOAuthSession,
  OAuthSessionStore,
} from "./oauth.js";

export type {
  LogLevel,
  LogEvent,
  Logger,
  RetryConfig,
  HttpRequestOptions,
  HttpResponse,
} from "./logging.js";

export type {
  UploadResult,
  ValidateTokenResult,
  SocialProvider,
  ProviderFactory,
} from "./provider.js";

export type {
  PlatformCredentials,
  SocialSDKConfig,
  AuthConnectOptions,
  AuthConnectResult,
  AuthHandleCallbackInput,
} from "./config.js";

export type {
  SdkEnvironment,
  ScenarioId,
  TimelineSeverity,
  TimelineEventType,
  InspectedRequest,
  TimelineEvent,
  DevtoolsOptions,
  DevtoolsRecorder,
} from "./devtools.js";
