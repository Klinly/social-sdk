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
  "instagram_basic",
  "instagram_content_publish",
  "pages_show_list",
  "pages_read_engagement",
] as const;

export interface InstagramProviderConfig {
  graphVersion?: string;
  authorizeUrl?: string;
  tokenUrl?: string;
  graphBaseUrl?: string;
}

interface MetaTokenResponse {
  access_token: string;
  token_type?: string;
  expires_in?: number;
  [key: string]: unknown;
}

interface FacebookPage {
  id: string;
  name: string;
  access_token: string;
  instagram_business_account?: {
    id: string;
    username?: string;
  };
}

interface FacebookPagesResponse {
  data: FacebookPage[];
}

interface InstagramProfile {
  id: string;
  username?: string;
  name?: string;
  profile_picture_url?: string;
}

export function getDefaultScopes(_accountType?: string): string[] {
  return [...DEFAULT_SCOPES];
}

function resolveUrls(config?: InstagramProviderConfig) {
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

function createGraphClient(config?: InstagramProviderConfig): HttpClient {
  const { graphBaseUrl } = resolveUrls(config);
  return createHttpClient({
    baseUrl: graphBaseUrl,
    platform: "instagram",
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

async function fetchPagesWithInstagram(
  http: HttpClient,
  userAccessToken: string,
): Promise<FacebookPage[]> {
  const res = await http.request<FacebookPagesResponse>("/me/accounts", {
    query: {
      fields: "id,name,access_token,instagram_business_account{id,username}",
      access_token: userAccessToken,
    },
  });

  return (res.data.data ?? []).filter((page) => page.instagram_business_account?.id);
}

function selectPage(
  pages: FacebookPage[],
  pageId?: string,
): FacebookPage {
  if (!pages.length) {
    throw createError({
      platform: "instagram",
      operation: "oauth.callback",
      code: "oauth_error",
      message:
        "No Facebook Page with a linked Instagram Business/Creator account was found. Connect an Instagram professional account to a Facebook Page in Meta Business Suite.",
      retryable: false,
    });
  }

  if (pageId) {
    const match = pages.find((page) => page.id === pageId);
    if (!match) {
      throw createError({
        platform: "instagram",
        operation: "oauth.callback",
        code: "oauth_error",
        message: `Facebook Page "${pageId}" was not found or has no linked Instagram account.`,
        retryable: false,
        details: { pageId, availablePageIds: pages.map((p) => p.id) },
      });
    }
    return match;
  }

  return pages[0]!;
}

async function fetchInstagramProfile(
  http: HttpClient,
  igUserId: string,
  pageAccessToken: string,
): Promise<InstagramProfile> {
  const res = await http.request<InstagramProfile>(`/${igUserId}`, {
    query: {
      fields: "id,username,name,profile_picture_url",
      access_token: pageAccessToken,
    },
  });
  return res.data;
}

function buildConnectedAccount(options: {
  page: FacebookPage;
  userTokens: TokenSet;
  profile: InstagramProfile;
  scopes: string[];
  organizationId?: string;
}): ConnectedAccount {
  const igUserId = options.page.instagram_business_account!.id;
  const now = Date.now();

  return {
    id: createId("acct"),
    platform: "instagram",
    accountType: "business",
    displayName: options.profile.name ?? options.profile.username ?? options.page.name,
    username: options.profile.username,
    avatarUrl: options.profile.profile_picture_url,
    externalId: igUserId,
    organizationId: options.organizationId,
    tokens: {
      accessToken: options.page.access_token,
      refreshToken: options.userTokens.accessToken,
      tokenType: "bearer",
      expiresAt: options.userTokens.expiresAt,
      scopes: options.scopes,
      metadata: {
        igUserId,
        pageId: options.page.id,
        pageName: options.page.name,
      },
    },
    connectedAt: now,
    updatedAt: now,
  };
}

export function createInstagramOAuth(config?: InstagramProviderConfig) {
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
      const scopes =
        input.credentials.scopes ?? getDefaultScopes();

      const shortLived = await exchangeAuthorizationCode({
        tokenUrl: urls.tokenUrl,
        credentials: input.credentials,
        code: input.code,
        platform: "instagram",
      });

      const longLived = await exchangeLongLivedToken(
        http,
        urls.tokenUrl,
        input.credentials,
        shortLived.tokens.accessToken,
      );

      const pages = await fetchPagesWithInstagram(http, longLived.tokens.accessToken);
      const page = selectPage(pages);

      const igUserId = page.instagram_business_account!.id;
      const profile = await fetchInstagramProfile(
        http,
        igUserId,
        page.access_token,
      );

      const account = buildConnectedAccount({
        page,
        userTokens: longLived.tokens,
        profile,
        scopes,
        organizationId: input.organizationId,
      });

      return {
        account,
        raw: {
          shortLived: shortLived.raw,
          longLived: longLived.raw,
          page,
          profile,
        },
      };
    },

    async refresh(input: RefreshTokenInput): Promise<RefreshTokenResult> {
      const userToken =
        input.tokens.refreshToken ?? input.tokens.accessToken;

      if (!userToken) {
        throw createError({
          platform: "instagram",
          operation: "oauth.refresh",
          code: "invalid_token",
          message: "No user access token available to refresh Instagram credentials.",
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

      const pages = await fetchPagesWithInstagram(http, refreshedUser.tokens.accessToken);
      const pageId = input.tokens.metadata?.pageId;
      const page = selectPage(pages, pageId);

      const igUserId = input.tokens.metadata?.igUserId ?? page.instagram_business_account!.id;
      const profile = await fetchInstagramProfile(http, igUserId, page.access_token);

      const tokens: TokenSet = {
        accessToken: page.access_token,
        refreshToken: refreshedUser.tokens.accessToken,
        tokenType: "bearer",
        expiresAt: refreshedUser.tokens.expiresAt,
        scopes: input.tokens.scopes ?? getDefaultScopes(),
        metadata: {
          igUserId,
          pageId: page.id,
          pageName: page.name,
        },
      };

      return {
        tokens,
        raw: {
          refreshedUser: refreshedUser.raw,
          page,
          profile,
        },
      };
    },

    async disconnect(_account: ConnectedAccount): Promise<void> {
      // Meta has no token revocation endpoint for user tokens in Graph API v21.
    },

    async validate(account: ConnectedAccount) {
      const igUserId = account.tokens.metadata?.igUserId;
      if (!igUserId) {
        return {
          valid: false,
          error: createError({
            platform: "instagram",
            operation: "oauth.validate",
            code: "configuration_error",
            message: "Missing igUserId in token metadata.",
            retryable: false,
          }),
        };
      }

      try {
        const http = createGraphClient(config);
        const res = await http.request<{ id: string }>(`/${igUserId}`, {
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
