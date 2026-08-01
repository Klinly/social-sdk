import type { PlatformCapabilities } from "./capabilities.js";
import type { SocialError } from "./errors.js";
import type {
  OAuthCallbackInput,
  OAuthCallbackResult,
  OAuthCredentials,
  OAuthStartOptions,
  OAuthStartResult,
  RefreshTokenInput,
  RefreshTokenResult,
} from "./oauth.js";
import type { PlatformId } from "./platform.js";
import type {
  CreatePostInput,
  CreatePostResult,
  DeletePostInput,
  DeletePostResult,
  MediaItem,
} from "./posts.js";
import type { ConnectedAccount, TokenSet } from "./storage.js";

export interface UploadResult {
  mediaId: string;
  url?: string;
  raw?: unknown;
}

export interface ValidateTokenResult {
  valid: boolean;
  tokens?: TokenSet;
  error?: SocialError;
  raw?: unknown;
}

/**
 * Contract every provider must implement.
 * Core never knows provider internals — only this interface.
 */
export interface SocialProvider {
  readonly id: PlatformId;
  readonly name: string;

  oauth: {
    getDefaultScopes(accountType?: string): string[];
    start(options: OAuthStartOptions): Promise<OAuthStartResult>;
    callback(input: OAuthCallbackInput): Promise<OAuthCallbackResult>;
    refresh(input: RefreshTokenInput): Promise<RefreshTokenResult>;
    disconnect(account: ConnectedAccount, credentials?: OAuthCredentials): Promise<void>;
    validate(account: ConnectedAccount): Promise<ValidateTokenResult>;
  };

  publish(
    account: ConnectedAccount,
    input: Omit<CreatePostInput, "platforms">,
  ): Promise<CreatePostResult["results"][number]>;

  delete(account: ConnectedAccount, input: DeletePostInput): Promise<DeletePostResult>;

  upload(account: ConnectedAccount, media: MediaItem): Promise<UploadResult>;

  capabilities(account?: ConnectedAccount): Promise<PlatformCapabilities>;
}

export type ProviderFactory = (config?: Record<string, unknown>) => SocialProvider;
