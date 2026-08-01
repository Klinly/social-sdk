import { validateOAuthState } from "@social-sdk/oauth";
import type {
  ConnectedAccount,
  OAuthCallbackInput,
  OAuthCallbackResult,
  OAuthCredentials,
  OAuthStartOptions,
  OAuthStartResult,
  RefreshTokenInput,
  RefreshTokenResult,
  ValidateTokenResult,
} from "@social-sdk/types";
import { base64Url, createError, generateState } from "@social-sdk/utils";
import {
  createSession,
  createSessionContext,
  getAccessJwt,
  getAuthJwt,
  getRefreshJwt,
  getSession,
  refreshSession,
  sessionResponseToAccount,
  sessionToTokenSet,
  type BlueskySessionContext,
  type CreateSessionInput,
} from "./session.js";
import type { BlueskyProviderConfig } from "./session.js";

const OAUTH_SESSION_TTL_MS = 10 * 60 * 1000;

export interface BlueskyCredentialsPayload {
  identifier: string;
  appPassword: string;
}

export interface LoginWithAppPasswordOptions {
  identifier: string;
  appPassword: string;
  organizationId?: string;
}

export interface LoginWithAppPasswordResult {
  account: ConnectedAccount;
  raw: unknown;
}

export function encodeCredentialsCode(payload: BlueskyCredentialsPayload): string {
  return base64Url(JSON.stringify(payload));
}

export function decodeCredentialsCode(code: string): BlueskyCredentialsPayload {
  try {
    const normalized = code.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const json = Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json) as Partial<BlueskyCredentialsPayload>;

    if (!parsed.identifier || !parsed.appPassword) {
      throw new Error("Missing identifier or appPassword");
    }

    return {
      identifier: parsed.identifier,
      appPassword: parsed.appPassword,
    };
  } catch (error) {
    throw createError({
      platform: "bluesky",
      operation: "oauth.decode_credentials",
      code: "oauth_error",
      message: "Invalid Bluesky credentials code — expected base64url-encoded JSON with identifier and appPassword.",
      retryable: false,
      raw: error,
    });
  }
}

export function buildLoginAuthorizationUrl(
  redirectUri: string,
  state: string,
): string {
  const url = new URL(redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("platform", "bluesky");
  url.searchParams.set("flow", "app_password");
  return url.toString();
}

export function createBlueskyOAuth(config: BlueskyProviderConfig = {}) {
  const ctx = createSessionContext(config);

  return {
    getDefaultScopes(): string[] {
      return [];
    },

    async start(options: OAuthStartOptions): Promise<OAuthStartResult> {
      const state = options.state ?? generateState();
      const expiresAt = Date.now() + OAUTH_SESSION_TTL_MS;

      return {
        authorizationUrl: buildLoginAuthorizationUrl(options.credentials.redirectUri, state),
        state,
        expiresAt,
      };
    },

    async callback(input: OAuthCallbackInput): Promise<OAuthCallbackResult> {
      validateOAuthState(input.expectedState, input.state);

      const credentials = decodeCredentialsCode(input.code);
      const session = await createSession(ctx, {
        identifier: credentials.identifier,
        password: credentials.appPassword,
      });

      const account = sessionResponseToAccount(session, input.organizationId);

      return {
        account,
        raw: session,
      };
    },

    async refresh(input: RefreshTokenInput): Promise<RefreshTokenResult> {
      const authJwt =
        input.tokens.metadata?.refreshJwt ??
        input.tokens.refreshToken ??
        input.tokens.metadata?.accessJwt ??
        input.tokens.accessToken;
      const refreshed = await refreshSession(ctx, authJwt);

      return {
        tokens: sessionToTokenSet(refreshed),
        raw: refreshed,
      };
    },

    async disconnect(_account: ConnectedAccount, _credentials?: OAuthCredentials): Promise<void> {
      // AT Protocol has no server-side revoke for app passwords; local disconnect only.
    },

    async validate(account: ConnectedAccount): Promise<ValidateTokenResult> {
      try {
        const accessJwt = getAccessJwt(account);
        const session = await getSession(ctx, accessJwt);

        if (!session.active) {
          return {
            valid: false,
            error: createError({
              platform: "bluesky",
              operation: "oauth.validate",
              code: "invalid_token",
              message: "Bluesky session is inactive.",
              retryable: false,
            }),
          };
        }

        return {
          valid: true,
          tokens: {
            ...account.tokens,
            metadata: {
              ...account.tokens.metadata,
              did: session.did,
              handle: session.handle,
            },
          },
          raw: session,
        };
      } catch (error) {
        const refreshJwt = getRefreshJwt(account);
        if (!refreshJwt) {
          return {
            valid: false,
            error:
              error && typeof error === "object" && "code" in error
                ? (error as ValidateTokenResult["error"])
                : createError({
                    platform: "bluesky",
                    operation: "oauth.validate",
                    code: "invalid_token",
                    message: "Bluesky session validation failed.",
                    retryable: false,
                    raw: error,
                  }),
          };
        }

        try {
          const refreshed = await refreshSession(ctx, getAuthJwt(account));
          return {
            valid: true,
            tokens: sessionToTokenSet(refreshed),
            raw: refreshed,
          };
        } catch (refreshError) {
          return {
            valid: false,
            error:
              refreshError && typeof refreshError === "object" && "code" in refreshError
                ? (refreshError as ValidateTokenResult["error"])
                : createError({
                    platform: "bluesky",
                    operation: "oauth.validate",
                    code: "invalid_token",
                    message: "Bluesky session validation and refresh both failed.",
                    retryable: false,
                    raw: refreshError,
                  }),
          };
        }
      }
    },
  };
}

export async function loginWithAppPassword(
  config: BlueskyProviderConfig,
  options: LoginWithAppPasswordOptions,
): Promise<LoginWithAppPasswordResult> {
  const ctx = createSessionContext(config);
  const session = await createSession(ctx, {
    identifier: options.identifier,
    password: options.appPassword,
  });

  return {
    account: sessionResponseToAccount(session, options.organizationId),
    raw: session,
  };
}

export type BlueskyOAuth = ReturnType<typeof createBlueskyOAuth>;

export type { BlueskySessionContext, CreateSessionInput };
