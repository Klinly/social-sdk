import type { AccountType, PlatformId, TokenType } from "./platform.js";

export interface TokenSet {
  accessToken: string;
  refreshToken?: string;
  tokenType: TokenType;
  /** Unix timestamp (ms) when the access token expires. */
  expiresAt?: number;
  scopes?: string[];
  /** Provider-specific extras (e.g. Bluesky DID, Facebook page ID). */
  metadata?: Record<string, string>;
}

export interface ConnectedAccount {
  id: string;
  platform: PlatformId;
  accountType: AccountType;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  /** External platform user/page ID. */
  externalId: string;
  organizationId?: string;
  tokens: TokenSet;
  connectedAt: number;
  updatedAt: number;
}

export interface TokenStorage {
  save(account: ConnectedAccount): Promise<void>;
  get(accountId: string): Promise<ConnectedAccount | null>;
  getByPlatform(platform: PlatformId): Promise<ConnectedAccount[]>;
  list(organizationId?: string): Promise<ConnectedAccount[]>;
  update(accountId: string, patch: Partial<ConnectedAccount>): Promise<ConnectedAccount>;
  delete(accountId: string): Promise<void>;
}
