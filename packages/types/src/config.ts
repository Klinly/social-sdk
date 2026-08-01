import type { DevtoolsOptions, DevtoolsRecorder, SdkEnvironment } from "./devtools.js";
import type { Logger, LogLevel, RetryConfig } from "./logging.js";
import type { OAuthCredentials, OAuthSessionStore } from "./oauth.js";
import type { PlatformId } from "./platform.js";
import type { SocialProvider } from "./provider.js";
import type { TokenStorage } from "./storage.js";

export interface PlatformCredentials {
  [platform: string]: OAuthCredentials | undefined;
}

export interface SocialSDKConfig {
  /** Registered providers. */
  providers: SocialProvider[];
  /** Token storage adapter. Tokens are never stored automatically without this. */
  storage?: TokenStorage;
  /** Pending OAuth session store (state/PKCE). */
  sessionStore?: OAuthSessionStore;
  /** Per-platform OAuth app credentials. */
  credentials?: PlatformCredentials;
  /** Default organization scope for multi-tenant apps. */
  organizationId?: string;
  logger?: Logger;
  logLevel?: LogLevel;
  debug?: boolean;
  verbose?: boolean;
  retry?: Partial<RetryConfig>;
  defaultTimeoutMs?: number;
  /**
   * Enable local developer tooling (writes .social-sdk/logs.jsonl for local diagnostics).
   * Pass `true` for defaults, or a `DevtoolsOptions` object.
   */
  devtools?: boolean | DevtoolsOptions;
  /** Active environment label — sandbox | shadow | production. Does not change SDK API. */
  environment?: SdkEnvironment;
  /** Optional custom recorder (advanced). Usually set via `devtools: true`. */
  recorder?: DevtoolsRecorder;
}

export interface AuthConnectOptions {
  scopes?: string[];
  accountType?: import("./platform.js").AccountType;
  organizationId?: string;
  state?: string;
}

export interface AuthConnectResult {
  authorizationUrl: string;
  state: string;
  codeVerifier?: string;
  expiresAt: number;
}

export interface AuthHandleCallbackInput {
  platform: PlatformId;
  code: string;
  state: string;
}
