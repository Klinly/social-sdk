import type { PlatformId } from "./platform.js";
import type { ConnectedAccount, TokenSet } from "./storage.js";
import type { AccountType } from "./platform.js";

export interface OAuthCredentials {
  clientId: string;
  clientSecret?: string;
  redirectUri: string;
  scopes?: string[];
}

export interface OAuthStartOptions {
  platform: PlatformId;
  credentials: OAuthCredentials;
  /** Additional scopes beyond defaults. */
  scopes?: string[];
  /** Opaque state returned to the callback (in addition to CSRF state). */
  state?: string;
  accountType?: AccountType;
  organizationId?: string;
}

export interface OAuthStartResult {
  authorizationUrl: string;
  /** CSRF/state token — store and validate on callback. */
  state: string;
  /** PKCE code verifier — store securely until callback. */
  codeVerifier?: string;
  expiresAt: number;
}

export interface OAuthCallbackInput {
  platform: PlatformId;
  credentials: OAuthCredentials;
  code: string;
  state: string;
  /** Must match the state from OAuthStartResult. */
  expectedState: string;
  codeVerifier?: string;
  organizationId?: string;
}

export interface OAuthCallbackResult {
  account: ConnectedAccount;
  raw?: unknown;
}

export interface RefreshTokenInput {
  platform: PlatformId;
  credentials: OAuthCredentials;
  tokens: TokenSet;
  accountId?: string;
}

export interface RefreshTokenResult {
  tokens: TokenSet;
  raw?: unknown;
}

export interface PendingOAuthSession {
  id: string;
  platform: PlatformId;
  state: string;
  codeVerifier?: string;
  redirectUri: string;
  scopes: string[];
  organizationId?: string;
  accountType?: AccountType;
  createdAt: number;
  expiresAt: number;
  metadata?: Record<string, string>;
}

export interface OAuthSessionStore {
  save(session: PendingOAuthSession): Promise<void>;
  get(state: string): Promise<PendingOAuthSession | null>;
  delete(state: string): Promise<void>;
}
