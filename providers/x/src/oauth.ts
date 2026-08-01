import {
  buildAuthorizationUrl,
  createPkceSession,
  exchangeAuthorizationCode,
  refreshAccessToken,
  validateOAuthState,
} from "@social-sdk/oauth";
import type {
  ConnectedAccount,
  OAuthCallbackInput,
  OAuthCallbackResult,
  OAuthStartOptions,
  OAuthStartResult,
  RefreshTokenInput,
  RefreshTokenResult,
  ValidateTokenResult,
} from "@social-sdk/types";
import { isSocialError } from "@social-sdk/types";
import { createError, createId } from "@social-sdk/utils";
import { createXApiClient, fetchCurrentUser } from "./client.js";
import type { ResolvedXConfig } from "./config.js";

function buildAccountFromUser(
  user: Awaited<ReturnType<typeof fetchCurrentUser>>,
  tokens: ConnectedAccount["tokens"],
  organizationId?: string,
): ConnectedAccount {
  const now = Date.now();
  return {
    id: createId("acct"),
    platform: "x",
    accountType: "personal",
    displayName: user.name,
    username: user.username,
    avatarUrl: user.profile_image_url,
    externalId: user.id,
    organizationId,
    tokens,
    connectedAt: now,
    updatedAt: now,
  };
}

export function createXOAuth(config: ResolvedXConfig) {
  return {
    getDefaultScopes(_accountType?: string): string[] {
      return [...config.defaultScopes];
    },

    async start(options: OAuthStartOptions): Promise<OAuthStartResult> {
      const scopes = options.scopes ?? config.defaultScopes;
      const { session, codeChallenge } = createPkceSession({
        platform: "x",
        redirectUri: options.credentials.redirectUri,
        scopes,
        organizationId: options.organizationId,
        accountType: options.accountType,
      });

      const authorizationUrl = buildAuthorizationUrl({
        authorizeUrl: config.authorizeUrl,
        clientId: options.credentials.clientId,
        redirectUri: options.credentials.redirectUri,
        scopes,
        state: session.state,
        codeChallenge,
        codeChallengeMethod: "S256",
      });

      return {
        authorizationUrl,
        state: session.state,
        codeVerifier: session.codeVerifier,
        expiresAt: session.expiresAt,
      };
    },

    async callback(input: OAuthCallbackInput): Promise<OAuthCallbackResult> {
      validateOAuthState(input.expectedState, input.state);

      const { tokens, raw } = await exchangeAuthorizationCode({
        tokenUrl: config.tokenUrl,
        credentials: input.credentials,
        code: input.code,
        codeVerifier: input.codeVerifier,
        platform: "x",
        authMethod: "basic",
      });

      const user = await fetchCurrentUser(tokens.accessToken, config);

      return {
        account: buildAccountFromUser(user, tokens, input.organizationId),
        raw,
      };
    },

    async refresh(input: RefreshTokenInput): Promise<RefreshTokenResult> {
      const refreshToken = input.tokens.refreshToken;
      if (!refreshToken) {
        throw createError({
          platform: "x",
          operation: "oauth.refresh",
          code: "invalid_token",
          message: "No refresh token available for X account.",
          retryable: false,
        });
      }

      const { tokens, raw } = await refreshAccessToken({
        tokenUrl: config.tokenUrl,
        credentials: input.credentials,
        refreshToken,
        platform: "x",
        authMethod: "basic",
        scopes: input.credentials.scopes ?? config.defaultScopes,
      });

      return { tokens, raw };
    },

    async disconnect(_account: ConnectedAccount): Promise<void> {
      // X OAuth 2.0 has no token revocation endpoint in the public API.
    },

    async validate(account: ConnectedAccount): Promise<ValidateTokenResult> {
      try {
        const http = createXApiClient(account.tokens.accessToken, config);
        const res = await http.request("users/me");
        return {
          valid: true,
          tokens: account.tokens,
          raw: res.data,
        };
      } catch (error: unknown) {
        if (
          isSocialError(error) &&
          (error.code === "invalid_token" || error.status === 401)
        ) {
          return { valid: false, error, tokens: account.tokens };
        }
        throw error;
      }
    },
  };
}
