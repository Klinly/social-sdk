import {
  buildAuthorizationUrl,
  exchangeAuthorizationCode,
  normalizeTokenResponse,
  validateOAuthState,
} from "@social-sdk/oauth";
import type {
  ConnectedAccount,
  OAuthCallbackInput,
  OAuthCallbackResult,
  OAuthCredentials,
  OAuthStartOptions,
  OAuthStartResult,
  RefreshTokenInput,
  RefreshTokenResult,
  TokenSet,
} from "@social-sdk/types";
import { createError, createHttpClient, createId, generateState } from "@social-sdk/utils";
import type { HttpClient } from "@social-sdk/utils";

export const GRAPH_VERSION = "v21.0";
export const META_AUTHORIZE_URL = `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`;
export const META_TOKEN_URL = `https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`;
export const GRAPH_BASE_URL = `https://graph.facebook.com/${GRAPH_VERSION}`;

export function resolveGraphBaseUrl(graphVersion?: string): string {
  return `https://graph.facebook.com/${graphVersion ?? GRAPH_VERSION}`;
}

export const DEFAULT_SCOPES = [
  "pages_manage_posts",
  "pages_read_engagement",
  "pages_show_list",
  "public_profile",
] as const;

export interface FacebookProviderConfig {
  graphVersion?: string;
  authorizeUrl?: string;
  tokenUrl?: string;
  graphBaseUrl?: string;
  /** Default Facebook Page ID when multiple pages are returned. */
  defaultPageId?: string;
}

interface MetaTokenResponse {
  access_token: string;
  token_type?: string;
  expires_in?: number;
  [key: string]: unknown;
}

export interface FacebookPage {
  id: string;
  name: string;
  access_token: string;
  picture?: {
    data?: {
      url?: string;
    };
  };
}

interface FacebookPagesResponse {
  data: FacebookPage[];
}

interface FacebookUser {
  id: string;
  name?: string;
}

export function getDefaultScopes(_accountType?: string): string[] {
  return [...DEFAULT_SCOPES];
}

function resolveUrls(config?: FacebookProviderConfig) {
  const version = config?.graphVersion ?? GRAPH_VERSION;
  return {
    authorizeUrl:
      config?.authorizeUrl ?? `https://www.facebook.com/${version}/dialog/oauth`,
    tokenUrl:
      config?.tokenUrl ?? `https://graph.facebook.com/${version}/oauth/access_token`,
    graphBaseUrl:
      config?.graphBaseUrl ?? `https://graph.facebook.com/${version}`,
  };
}

function createGraphClient(config?: FacebookProviderConfig): HttpClient {
  const { graphBaseUrl } = resolveUrls(config);
  return createHttpClient({
    baseUrl: graphBaseUrl,
    platform: "facebook",
  });
}

async function exchangeLongLivedToken(
  http: HttpClient,
  tokenUrl: string,
  credentials: OAuthCredentials,
  shortLivedToken: string,
): Promise<{ tokens: TokenSet; raw: MetaTokenResponse }> {
  const res = await http.request<MetaTokenResponse>(tokenUrl, {
    method: "GET",
    query: {
      grant_type: "fb_exchange_token",
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret ?? "",
      fb_exchange_token: shortLivedToken,
    },
    retry: { maxRetries: 1 },
  });

  return {
    tokens: normalizeTokenResponse(res.data),
    raw: res.data,
  };
}

async function fetchUserPages(
  http: HttpClient,
  userAccessToken: string,
): Promise<FacebookPage[]> {
  const res = await http.request<FacebookPagesResponse>("/me/accounts", {
    query: {
      fields: "id,name,access_token,picture",
      access_token: userAccessToken,
    },
  });

  return res.data.data ?? [];
}

export function selectFacebookPage(
  pages: FacebookPage[],
  pageId?: string,
): FacebookPage {
  if (!pages.length) {
    throw createError({
      platform: "facebook",
      operation: "oauth.callback",
      code: "oauth_error",
      message:
        "No Facebook Pages were found for this account. Create a Page or grant pages_show_list permission.",
      retryable: false,
    });
  }

  if (pageId) {
    const match = pages.find((page) => page.id === pageId);
    if (!match) {
      throw createError({
        platform: "facebook",
        operation: "oauth.callback",
        code: "oauth_error",
        message: `Facebook Page "${pageId}" was not found for this account.`,
        retryable: false,
        details: { pageId, availablePageIds: pages.map((p) => p.id) },
      });
    }
    return match;
  }

  return pages[0]!;
}

async function fetchFacebookUser(
  http: HttpClient,
  userAccessToken: string,
): Promise<FacebookUser> {
  const res = await http.request<FacebookUser>("/me", {
    query: {
      fields: "id,name",
      access_token: userAccessToken,
    },
  });
  return res.data;
}

function buildConnectedAccount(options: {
  page: FacebookPage;
  user: FacebookUser;
  userTokens: TokenSet;
  scopes: string[];
  organizationId?: string;
}): ConnectedAccount {
  const now = Date.now();

  return {
    id: createId("acct"),
    platform: "facebook",
    accountType: "page",
    displayName: options.page.name,
    username: options.page.name,
    avatarUrl: options.page.picture?.data?.url,
    externalId: options.page.id,
    organizationId: options.organizationId,
    tokens: {
      accessToken: options.page.access_token,
      refreshToken: options.userTokens.accessToken,
      tokenType: "bearer",
      expiresAt: options.userTokens.expiresAt,
      scopes: options.scopes,
      metadata: {
        pageId: options.page.id,
        pageName: options.page.name,
        userId: options.user.id,
      },
    },
    connectedAt: now,
    updatedAt: now,
  };
}

export function createFacebookOAuth(config?: FacebookProviderConfig) {
  const urls = resolveUrls(config);

  return {
    getDefaultScopes,

    async start(options: OAuthStartOptions): Promise<OAuthStartResult> {
      const scopes =
        options.scopes ??
        options.credentials.scopes ??
        getDefaultScopes(options.accountType);
      const state = generateState();
      const expiresAt = Date.now() + 10 * 60 * 1000;

      const authorizationUrl = buildAuthorizationUrl({
        authorizeUrl: urls.authorizeUrl,
        clientId: options.credentials.clientId,
        redirectUri: options.credentials.redirectUri,
        scopes,
        state,
      });

      return { authorizationUrl, state, expiresAt };
    },

    async callback(input: OAuthCallbackInput): Promise<OAuthCallbackResult> {
      validateOAuthState(input.expectedState, input.state);

      const http = createGraphClient(config);
      const scopes = input.credentials.scopes ?? getDefaultScopes();

      const shortLived = await exchangeAuthorizationCode({
        tokenUrl: urls.tokenUrl,
        credentials: input.credentials,
        code: input.code,
        platform: "facebook",
      });

      const longLived = await exchangeLongLivedToken(
        http,
        urls.tokenUrl,
        input.credentials,
        shortLived.tokens.accessToken,
      );

      const [pages, user] = await Promise.all([
        fetchUserPages(http, longLived.tokens.accessToken),
        fetchFacebookUser(http, longLived.tokens.accessToken),
      ]);

      const page = selectFacebookPage(pages, config?.defaultPageId);

      const account = buildConnectedAccount({
        page,
        user,
        userTokens: longLived.tokens,
        scopes,
        organizationId: input.organizationId,
      });

      return {
        account,
        raw: {
          shortLived: shortLived.raw,
          longLived: longLived.raw,
          pages,
          user,
          selectedPage: page,
        },
      };
    },

    async refresh(input: RefreshTokenInput): Promise<RefreshTokenResult> {
      const userToken =
        input.tokens.refreshToken ?? input.tokens.accessToken;

      if (!userToken) {
        throw createError({
          platform: "facebook",
          operation: "oauth.refresh",
          code: "invalid_token",
          message: "No user access token available to refresh Facebook Page credentials.",
          retryable: false,
        });
      }

      const http = createGraphClient(config);
      const refreshedUser = await exchangeLongLivedToken(
        http,
        urls.tokenUrl,
        input.credentials,
        userToken,
      );

      const pages = await fetchUserPages(http, refreshedUser.tokens.accessToken);
      const pageId = input.tokens.metadata?.pageId ?? config?.defaultPageId;
      const page = selectFacebookPage(pages, pageId);

      const tokens: TokenSet = {
        accessToken: page.access_token,
        refreshToken: refreshedUser.tokens.accessToken,
        tokenType: "bearer",
        expiresAt: refreshedUser.tokens.expiresAt,
        scopes: input.tokens.scopes ?? getDefaultScopes(),
        metadata: {
          pageId: page.id,
          pageName: page.name,
          userId: input.tokens.metadata?.userId ?? "",
        },
      };

      return {
        tokens,
        raw: {
          refreshedUser: refreshedUser.raw,
          page,
        },
      };
    },

    async disconnect(_account: ConnectedAccount): Promise<void> {
      // Meta has no token revocation endpoint for user tokens in Graph API v21.
    },

    async validate(account: ConnectedAccount) {
      const pageId = account.tokens.metadata?.pageId ?? account.externalId;
      if (!pageId) {
        return {
          valid: false,
          error: createError({
            platform: "facebook",
            operation: "oauth.validate",
            code: "configuration_error",
            message: "Missing pageId in token metadata.",
            retryable: false,
          }),
        };
      }

      try {
        const http = createGraphClient(config);
        const res = await http.request<{ id: string }>(`/${pageId}`, {
          query: {
            fields: "id",
            access_token: account.tokens.accessToken,
          },
        });
        return { valid: true, raw: res.data };
      } catch (error) {
        return {
          valid: false,
          error: error as import("@social-sdk/types").SocialError,
          raw: error,
        };
      }
    },
  };
}
