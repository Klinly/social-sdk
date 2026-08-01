import { isTokenExpired } from "@social-sdk/oauth";
import type {
  AuthConnectOptions,
  AuthConnectResult,
  AuthHandleCallbackInput,
  ConnectedAccount,
  DevtoolsRecorder,
  Logger,
  OAuthCredentials,
  OAuthSessionStore,
  PlatformCredentials,
  PlatformId,
  SdkEnvironment,
  TokenStorage,
} from "@social-sdk/types";
import {
  createError,
  createId,
  createMemorySessionStore,
  log,
} from "@social-sdk/utils";
import type { ProviderRegistry } from "./registry.js";

export interface AuthApi {
  connect(platform: PlatformId, options?: AuthConnectOptions): Promise<AuthConnectResult>;
  handleCallback(input: AuthHandleCallbackInput): Promise<ConnectedAccount>;
  refresh(accountId: string): Promise<ConnectedAccount>;
  disconnect(accountId: string): Promise<void>;
  validate(accountId: string): Promise<{ valid: boolean; account?: ConnectedAccount }>;
  list(organizationId?: string): Promise<ConnectedAccount[]>;
  get(accountId: string): Promise<ConnectedAccount | null>;
  reconnect(accountId: string, options?: AuthConnectOptions): Promise<AuthConnectResult>;
}

export function createAuthApi(deps: {
  registry: ProviderRegistry;
  storage?: TokenStorage;
  sessionStore?: OAuthSessionStore;
  credentials?: PlatformCredentials;
  organizationId?: string;
  logger?: Logger;
  recorder?: DevtoolsRecorder;
  environment?: SdkEnvironment;
}): AuthApi {
  const sessionStore = deps.sessionStore ?? createMemorySessionStore();

  function requireStorage(): TokenStorage {
    if (!deps.storage) {
      throw createError({
        platform: "unknown",
        operation: "auth",
        code: "configuration_error",
        message:
          "TokenStorage is required for this operation. Pass storage when creating SocialSDK.",
        retryable: false,
      });
    }
    return deps.storage;
  }

  function requireCredentials(platform: PlatformId): OAuthCredentials {
    const creds = deps.credentials?.[platform];
    if (!creds) {
      throw createError({
        platform,
        operation: "auth",
        code: "configuration_error",
        message: `Missing OAuth credentials for platform "${platform}".`,
        retryable: false,
      });
    }
    return creds;
  }

  return {
    async connect(platform, options = {}) {
      const provider = deps.registry.get(platform);
      const credentials = requireCredentials(platform);
      const organizationId = options.organizationId ?? deps.organizationId;

      const start = await provider.oauth.start({
        platform,
        credentials: {
          ...credentials,
          scopes: options.scopes ?? credentials.scopes ?? provider.oauth.getDefaultScopes(options.accountType),
        },
        scopes: options.scopes,
        state: options.state,
        accountType: options.accountType,
        organizationId,
      });

      await sessionStore.save({
        id: createId("oauth"),
        platform,
        state: start.state,
        codeVerifier: start.codeVerifier,
        redirectUri: credentials.redirectUri,
        scopes:
          options.scopes ??
          credentials.scopes ??
          provider.oauth.getDefaultScopes(options.accountType),
        organizationId,
        accountType: options.accountType,
        createdAt: Date.now(),
        expiresAt: start.expiresAt,
      });

      log(deps.logger, "info", `OAuth connect started for ${platform}`, {
        platform,
        operation: "auth.connect",
      });

      void deps.recorder?.recordTimeline({
        event: "oauth_started",
        severity: "info",
        message: `OAuth started · ${platform}`,
        platform,
        environment: deps.environment,
        data: {
          authorizationUrl: start.authorizationUrl,
          scopes:
            options.scopes ??
            credentials.scopes ??
            provider.oauth.getDefaultScopes(options.accountType),
          redirectUri: credentials.redirectUri,
          accountType: options.accountType,
          organizationId,
          pkce: Boolean(start.codeVerifier),
        },
      });

      void deps.recorder?.recordRequest({
        sdkFunction: "social.auth.connect",
        platform,
        environment: deps.environment,
        status: "ok",
        severity: "info",
        sdkPayload: { platform, scopes: options.scopes, accountType: options.accountType },
        normalizedResponse: {
          authorizationUrl: start.authorizationUrl,
          state: start.state,
          expiresAt: start.expiresAt,
        },
        message: `social.auth.connect(${platform})`,
      });

      return {
        authorizationUrl: start.authorizationUrl,
        state: start.state,
        codeVerifier: start.codeVerifier,
        expiresAt: start.expiresAt,
      };
    },

    async handleCallback(input) {
      const session = await sessionStore.get(input.state);
      if (!session) {
        throw createError({
          platform: input.platform,
          operation: "auth.handleCallback",
          code: "oauth_error",
          message: "OAuth session not found or expired. Restart the connect flow.",
          retryable: false,
        });
      }

      if (session.platform !== input.platform) {
        throw createError({
          platform: input.platform,
          operation: "auth.handleCallback",
          code: "oauth_error",
          message: `Platform mismatch: session is for ${session.platform}, got ${input.platform}`,
          retryable: false,
        });
      }

      const provider = deps.registry.get(input.platform);
      const credentials = requireCredentials(input.platform);

      const result = await provider.oauth.callback({
        platform: input.platform,
        credentials,
        code: input.code,
        state: input.state,
        expectedState: session.state,
        codeVerifier: session.codeVerifier,
        organizationId: session.organizationId,
      });

      const account: ConnectedAccount = {
        ...result.account,
        organizationId: session.organizationId ?? result.account.organizationId,
        accountType: session.accountType ?? result.account.accountType,
      };

      const storage = deps.storage;
      if (storage) {
        await storage.save(account);
      }

      await sessionStore.delete(input.state);

      log(deps.logger, "info", `Connected ${input.platform} account ${account.id}`, {
        platform: input.platform,
        operation: "auth.handleCallback",
      });

      void deps.recorder?.recordTimeline({
        event: "oauth_completed",
        severity: "success",
        message: `OAuth completed · ${account.displayName ?? account.id}`,
        platform: input.platform,
        environment: deps.environment,
        data: {
          accountId: account.id,
          username: account.username,
          scopes: account.tokens.scopes,
          expiresAt: account.tokens.expiresAt,
        },
      });

      void deps.recorder?.recordRequest({
        sdkFunction: "social.auth.handleCallback",
        platform: input.platform,
        environment: deps.environment,
        status: "ok",
        severity: "success",
        sdkPayload: { platform: input.platform, state: input.state },
        normalizedResponse: {
          accountId: account.id,
          displayName: account.displayName,
          username: account.username,
        },
        message: `social.auth.handleCallback(${input.platform})`,
      });

      return account;
    },

    async refresh(accountId) {
      const storage = requireStorage();
      const account = await storage.get(accountId);
      if (!account) {
        throw createError({
          platform: "unknown",
          operation: "auth.refresh",
          code: "not_found",
          message: `Account not found: ${accountId}`,
          retryable: false,
        });
      }

      const provider = deps.registry.get(account.platform);
      const credentials = requireCredentials(account.platform);
      const refreshed = await provider.oauth.refresh({
        platform: account.platform,
        credentials,
        tokens: account.tokens,
        accountId: account.id,
      });

      const updated = await storage.update(accountId, {
        tokens: refreshed.tokens,
      });

      log(deps.logger, "info", `Refreshed tokens for ${accountId}`, {
        platform: account.platform,
        operation: "auth.refresh",
      });

      void deps.recorder?.recordTimeline({
        event: "token_refreshed",
        severity: "success",
        message: `Token refreshed · ${account.platform}`,
        platform: account.platform,
        environment: deps.environment,
        data: { accountId, expiresAt: updated.tokens.expiresAt },
      });

      return updated;
    },

    async disconnect(accountId) {
      const storage = requireStorage();
      const account = await storage.get(accountId);
      if (!account) return;

      const provider = deps.registry.get(account.platform);
      const credentials = deps.credentials?.[account.platform];
      await provider.oauth.disconnect(account, credentials);
      await storage.delete(accountId);

      log(deps.logger, "info", `Disconnected account ${accountId}`, {
        platform: account.platform,
        operation: "auth.disconnect",
      });
    },

    async validate(accountId) {
      const storage = requireStorage();
      const account = await storage.get(accountId);
      if (!account) return { valid: false };

      if (isTokenExpired(account.tokens) && account.tokens.refreshToken) {
        try {
          const refreshed = await this.refresh(accountId);
          return { valid: true, account: refreshed };
        } catch {
          return { valid: false, account };
        }
      }

      const provider = deps.registry.get(account.platform);
      const result = await provider.oauth.validate(account);
      return { valid: result.valid, account };
    },

    async list(organizationId) {
      const storage = requireStorage();
      return storage.list(organizationId ?? deps.organizationId);
    },

    async get(accountId) {
      const storage = requireStorage();
      return storage.get(accountId);
    },

    async reconnect(accountId, options = {}) {
      const storage = requireStorage();
      const account = await storage.get(accountId);
      if (!account) {
        throw createError({
          platform: "unknown",
          operation: "auth.reconnect",
          code: "not_found",
          message: `Account not found: ${accountId}`,
          retryable: false,
        });
      }
      return this.connect(account.platform, {
        accountType: account.accountType,
        organizationId: account.organizationId,
        ...options,
      });
    },
  };
}
