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
import { createError, generateCodeVerifier, generateState, sleep } from "@social-sdk/utils";
import { MOCK_PLATFORM_ID } from "./capabilities.js";
import { createSeededState } from "./prng.js";
import {
  applyScenarios,
  type ScenarioFlags,
  type ScenarioOperation,
} from "./scenarios.js";
import type { MockStore } from "./store.js";

const DEFAULT_SCOPES = ["read", "write", "publish"];
const OAUTH_TTL_MS = 10 * 60 * 1000;
const MOCK_AUTH_HOST = "http://127.0.0.1:0";

export interface MockOAuthDeps {
  store: MockStore;
  latencyMs?: number;
  getScenarioFlags?: () => Promise<ScenarioFlags>;
}

export function createMockOAuth(deps: MockOAuthDeps) {
  const { store, latencyMs = 0, getScenarioFlags } = deps;

  async function delay(): Promise<void> {
    if (latencyMs > 0) await sleep(latencyMs);
  }

  async function inject(operation: ScenarioOperation): Promise<void> {
    if (!getScenarioFlags) return;
    const flags = await getScenarioFlags();
    await applyScenarios({ flags, operation, platform: MOCK_PLATFORM_ID });
  }

  function getDefaultScopes(_accountType?: string): string[] {
    return [...DEFAULT_SCOPES];
  }

  async function start(options: OAuthStartOptions): Promise<OAuthStartResult> {
    await delay();
    await inject("oauth");

    const state = store.isDeterministic()
      ? createSeededState(store.random)
      : generateState();

    const codeVerifier = generateCodeVerifier();
    const expiresAt = Date.now() + OAUTH_TTL_MS;

    await store.saveOAuthSession({
      state,
      codeVerifier,
      clientId: options.credentials.clientId,
      redirectUri: options.credentials.redirectUri,
      scopes: options.scopes ?? options.credentials.scopes ?? getDefaultScopes(options.accountType),
      organizationId: options.organizationId,
      accountType: options.accountType,
      opaqueState: options.state,
      createdAt: Date.now(),
      expiresAt,
    });

    const url = new URL(`${MOCK_AUTH_HOST}/mock/oauth/authorize`);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("client_id", options.credentials.clientId);
    url.searchParams.set("redirect_uri", options.credentials.redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("scope", (options.scopes ?? DEFAULT_SCOPES).join(" "));
    if (options.state) {
      url.searchParams.set("opaque_state", options.state);
    }

    return {
      authorizationUrl: url.toString(),
      state,
      codeVerifier,
      expiresAt,
    };
  }

  async function callback(input: OAuthCallbackInput): Promise<OAuthCallbackResult> {
    await delay();
    await inject("oauth");

    validateOAuthState(input.expectedState, input.state);

    const session = await store.getOAuthSession(input.state);
    if (!session) {
      throw createError({
        platform: MOCK_PLATFORM_ID,
        operation: "oauth.callback",
        code: "oauth_error",
        message: "OAuth session not found or expired.",
        retryable: false,
      });
    }

    if (input.codeVerifier && session.codeVerifier && input.codeVerifier !== session.codeVerifier) {
      throw createError({
        platform: MOCK_PLATFORM_ID,
        operation: "oauth.callback",
        code: "oauth_error",
        message: "PKCE code verifier mismatch.",
        retryable: false,
      });
    }

    const userId = store.nextId("user");
    const accountId = store.nextId("acct");
    const now = Date.now();
    const username = `mock_user_${userId.slice(-8)}`;
    const displayName = `Mock User ${userId.slice(-4)}`;

    await store.saveUser({
      id: userId,
      username,
      displayName,
      avatarUrl: `${MOCK_AUTH_HOST}/mock/avatars/${userId}.png`,
      followerCount: 0,
      followingCount: 0,
      createdAt: now,
    });

    const account: ConnectedAccount = {
      id: accountId,
      platform: MOCK_PLATFORM_ID,
      accountType: session.accountType ?? "personal",
      displayName,
      username,
      avatarUrl: `${MOCK_AUTH_HOST}/mock/avatars/${userId}.png`,
      externalId: userId,
      organizationId: session.organizationId ?? input.organizationId,
      tokens: {
        accessToken: store.nextId("access"),
        refreshToken: store.nextId("refresh"),
        tokenType: "bearer",
        expiresAt: now + 3600_000,
        scopes: session.scopes,
        metadata: { mockUserId: userId },
      },
      connectedAt: now,
      updatedAt: now,
    };

    await store.saveAccount(account);
    await store.deleteOAuthSession(input.state);

    return { account, raw: { code: input.code, session } };
  }

  async function refresh(input: RefreshTokenInput): Promise<RefreshTokenResult> {
    await delay();
    await inject("refresh");

    const now = Date.now();
    const tokens = {
      ...input.tokens,
      accessToken: store.nextId("access"),
      refreshToken: input.tokens.refreshToken ?? store.nextId("refresh"),
      expiresAt: now + 3600_000,
    };

    if (input.accountId) {
      const existing = await store.getAccount(input.accountId);
      if (existing) {
        await store.saveAccount({ ...existing, tokens, updatedAt: now });
      }
    }

    return { tokens, raw: { refreshedAt: now } };
  }

  async function disconnect(account: ConnectedAccount, _credentials?: OAuthCredentials): Promise<void> {
    await delay();
    await store.deleteAccount(account.id);
  }

  async function validate(account: ConnectedAccount): Promise<ValidateTokenResult> {
    await delay();
    await inject("validate");

    if (!account.tokens.accessToken) {
      return {
        valid: false,
        error: createError({
          platform: MOCK_PLATFORM_ID,
          operation: "oauth.validate",
          code: "invalid_token",
          message: "Missing access token.",
          retryable: false,
        }),
      };
    }

    if (account.tokens.expiresAt && account.tokens.expiresAt < Date.now()) {
      return {
        valid: false,
        tokens: account.tokens,
        error: createError({
          platform: MOCK_PLATFORM_ID,
          operation: "oauth.validate",
          code: "token_expired",
          message: "Access token expired.",
          retryable: true,
        }),
      };
    }

    return { valid: true, tokens: account.tokens, raw: { validatedAt: Date.now() } };
  }

  return {
    getDefaultScopes,
    start,
    callback,
    refresh,
    disconnect,
    validate,
  };
}

export type MockOAuth = ReturnType<typeof createMockOAuth>;
