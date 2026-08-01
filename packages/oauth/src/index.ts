import {
  generateCodeChallenge,
  generateCodeVerifier,
  generateState,
  createId,
  timingSafeEqual,
  createError,
  createHttpClient,
} from "@social-sdk/utils";
import type {
  OAuthCredentials,
  PendingOAuthSession,
  PlatformId,
  TokenSet,
} from "@social-sdk/types";

export interface BuildAuthorizationUrlOptions {
  authorizeUrl: string;
  clientId: string;
  redirectUri: string;
  scopes: string[];
  state: string;
  codeChallenge?: string;
  codeChallengeMethod?: "S256" | "plain";
  extraParams?: Record<string, string>;
}

export function buildAuthorizationUrl(options: BuildAuthorizationUrlOptions): string {
  const url = new URL(options.authorizeUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", options.clientId);
  url.searchParams.set("redirect_uri", options.redirectUri);
  url.searchParams.set("scope", options.scopes.join(" "));
  url.searchParams.set("state", options.state);
  if (options.codeChallenge) {
    url.searchParams.set("code_challenge", options.codeChallenge);
    url.searchParams.set(
      "code_challenge_method",
      options.codeChallengeMethod ?? "S256",
    );
  }
  if (options.extraParams) {
    for (const [k, v] of Object.entries(options.extraParams)) {
      url.searchParams.set(k, v);
    }
  }
  return url.toString();
}

export interface CreatePkceSessionOptions {
  platform: PlatformId;
  redirectUri: string;
  scopes: string[];
  organizationId?: string;
  accountType?: PendingOAuthSession["accountType"];
  ttlMs?: number;
  usePkce?: boolean;
  metadata?: Record<string, string>;
}

export function createPkceSession(
  options: CreatePkceSessionOptions,
): {
  session: PendingOAuthSession;
  codeChallenge?: string;
} {
  const state = generateState();
  const usePkce = options.usePkce !== false;
  const codeVerifier = usePkce ? generateCodeVerifier() : undefined;
  const codeChallenge = codeVerifier ? generateCodeChallenge(codeVerifier) : undefined;
  const now = Date.now();
  const ttlMs = options.ttlMs ?? 10 * 60 * 1000;

  return {
    session: {
      id: createId("oauth"),
      platform: options.platform,
      state,
      codeVerifier,
      redirectUri: options.redirectUri,
      scopes: options.scopes,
      organizationId: options.organizationId,
      accountType: options.accountType,
      createdAt: now,
      expiresAt: now + ttlMs,
      metadata: options.metadata,
    },
    codeChallenge,
  };
}

export function validateOAuthState(expected: string, received: string): void {
  if (!timingSafeEqual(expected, received)) {
    throw createError({
      platform: "unknown",
      operation: "oauth.validate_state",
      code: "oauth_error",
      message: "OAuth state mismatch — possible CSRF attack.",
      retryable: false,
    });
  }
}

export interface ExchangeCodeOptions {
  tokenUrl: string;
  credentials: OAuthCredentials;
  code: string;
  codeVerifier?: string;
  extraBody?: Record<string, string>;
  platform: PlatformId;
  authMethod?: "body" | "basic";
}

export interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  token_type?: string;
  expires_in?: number;
  scope?: string;
  [key: string]: unknown;
}

export async function exchangeAuthorizationCode(
  options: ExchangeCodeOptions,
): Promise<{ tokens: TokenSet; raw: TokenResponse }> {
  const http = createHttpClient({ platform: options.platform });
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: options.code,
    redirect_uri: options.credentials.redirectUri,
    ...(options.codeVerifier ? { code_verifier: options.codeVerifier } : {}),
    ...options.extraBody,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
  };

  if (options.authMethod === "basic" && options.credentials.clientSecret) {
    const basic = Buffer.from(
      `${options.credentials.clientId}:${options.credentials.clientSecret}`,
    ).toString("base64");
    headers.Authorization = `Basic ${basic}`;
  } else {
    body.set("client_id", options.credentials.clientId);
    if (options.credentials.clientSecret) {
      body.set("client_secret", options.credentials.clientSecret);
    }
  }

  const res = await http.request<TokenResponse>(options.tokenUrl, {
    method: "POST",
    headers,
    body,
    retry: { maxRetries: 1 },
  });

  return {
    tokens: normalizeTokenResponse(res.data),
    raw: res.data,
  };
}

export interface RefreshOptions {
  tokenUrl: string;
  credentials: OAuthCredentials;
  refreshToken: string;
  platform: PlatformId;
  scopes?: string[];
  authMethod?: "body" | "basic";
  extraBody?: Record<string, string>;
}

export async function refreshAccessToken(
  options: RefreshOptions,
): Promise<{ tokens: TokenSet; raw: TokenResponse }> {
  const http = createHttpClient({ platform: options.platform });
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: options.refreshToken,
    ...(options.scopes ? { scope: options.scopes.join(" ") } : {}),
    ...options.extraBody,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
  };

  if (options.authMethod === "basic" && options.credentials.clientSecret) {
    const basic = Buffer.from(
      `${options.credentials.clientId}:${options.credentials.clientSecret}`,
    ).toString("base64");
    headers.Authorization = `Basic ${basic}`;
  } else {
    body.set("client_id", options.credentials.clientId);
    if (options.credentials.clientSecret) {
      body.set("client_secret", options.credentials.clientSecret);
    }
  }

  const res = await http.request<TokenResponse>(options.tokenUrl, {
    method: "POST",
    headers,
    body,
    retry: { maxRetries: 1 },
  });

  const tokens = normalizeTokenResponse(res.data);
  if (!tokens.refreshToken) {
    tokens.refreshToken = options.refreshToken;
  }

  return { tokens, raw: res.data };
}

export function normalizeTokenResponse(data: TokenResponse): TokenSet {
  const expiresAt =
    typeof data.expires_in === "number"
      ? Date.now() + data.expires_in * 1000
      : undefined;

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    tokenType: "bearer",
    expiresAt,
    scopes: data.scope ? data.scope.split(/\s+/).filter(Boolean) : undefined,
  };
}

export function isTokenExpired(tokens: TokenSet, skewMs = 60_000): boolean {
  if (!tokens.expiresAt) return false;
  return Date.now() >= tokens.expiresAt - skewMs;
}

export function assertScopes(
  granted: string[] | undefined,
  required: string[],
  platform: PlatformId,
): void {
  if (!required.length) return;
  const set = new Set((granted ?? []).map((s) => s.toLowerCase()));
  const missing = required.filter((s) => !set.has(s.toLowerCase()));
  if (missing.length) {
    throw createError({
      platform,
      operation: "oauth.validate_scopes",
      code: "missing_permission",
      message: `Missing required scopes: ${missing.join(", ")}`,
      retryable: false,
      details: { missing, granted },
    });
  }
}
