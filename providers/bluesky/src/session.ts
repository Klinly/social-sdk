import type { ConnectedAccount, Logger, TokenSet } from "@social-sdk/types";
import { createError, createHttpClient, createId, type HttpClient } from "@social-sdk/utils";

export interface BlueskyProviderConfig {
  service?: string;
  logger?: Logger;
  timeoutMs?: number;
}

export const DEFAULT_BLUESKY_SERVICE = "https://bsky.social";

export interface CreateSessionInput {
  identifier: string;
  password: string;
}

export interface CreateSessionResponse {
  did: string;
  handle: string;
  email?: string;
  accessJwt: string;
  refreshJwt: string;
  active?: boolean;
}

export interface RefreshSessionResponse {
  accessJwt: string;
  refreshJwt: string;
  handle: string;
  did: string;
  active?: boolean;
}

export interface BlueskySessionContext {
  service: string;
  http: HttpClient;
}

export function createSessionContext(config: BlueskyProviderConfig = {}): BlueskySessionContext {
  const service = normalizeServiceUrl(config.service ?? DEFAULT_BLUESKY_SERVICE);
  const http = createHttpClient({
    baseUrl: service,
    platform: "bluesky",
    timeoutMs: config.timeoutMs,
    logger: config.logger,
  });
  return { service, http };
}

export function normalizeServiceUrl(service: string): string {
  return service.replace(/\/+$/, "");
}

export function xrpcPath(method: string): string {
  return `/xrpc/${method}`;
}

function decodeJwtExpiry(jwt: string): number | undefined {
  try {
    const parts = jwt.split(".");
    if (parts.length < 2) return undefined;
    const payload = parts[1]!;
    const padded = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = Buffer.from(padded, "base64").toString("utf8");
    const data = JSON.parse(json) as { exp?: number };
    if (typeof data.exp === "number") {
      return data.exp * 1000;
    }
  } catch {
    // Ignore malformed JWT payloads — callers fall back to no expiry.
  }
  return undefined;
}

export function sessionToTokenSet(session: CreateSessionResponse | RefreshSessionResponse): TokenSet {
  return {
    accessToken: session.accessJwt,
    refreshToken: session.refreshJwt,
    tokenType: "session",
    expiresAt: decodeJwtExpiry(session.accessJwt),
    metadata: {
      did: session.did,
      handle: session.handle,
      accessJwt: session.accessJwt,
      refreshJwt: session.refreshJwt,
    },
  };
}

export function sessionResponseToAccount(
  session: CreateSessionResponse,
  organizationId?: string,
): ConnectedAccount {
  const now = Date.now();
  const tokens = sessionToTokenSet(session);

  return {
    id: createId("acct"),
    platform: "bluesky",
    accountType: "personal",
    displayName: session.handle,
    username: session.handle,
    externalId: session.did,
    organizationId,
    tokens,
    connectedAt: now,
    updatedAt: now,
  };
}

export async function createSession(
  ctx: BlueskySessionContext,
  input: CreateSessionInput,
): Promise<CreateSessionResponse> {
  const res = await ctx.http.request<CreateSessionResponse>(
    xrpcPath("com.atproto.server.createSession"),
    {
      method: "POST",
      body: {
        identifier: input.identifier,
        password: input.password,
      },
    },
  );

  if (!res.data.accessJwt || !res.data.refreshJwt || !res.data.did || !res.data.handle) {
    throw createError({
      platform: "bluesky",
      operation: "session.create",
      code: "oauth_error",
      message: "Bluesky createSession returned an incomplete session payload.",
      retryable: false,
      raw: res.data,
    });
  }

  return res.data;
}

export async function refreshSession(
  ctx: BlueskySessionContext,
  accessJwt: string,
): Promise<RefreshSessionResponse> {
  const res = await ctx.http.request<RefreshSessionResponse>(
    xrpcPath("com.atproto.server.refreshSession"),
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessJwt}`,
      },
    },
  );

  if (!res.data.accessJwt || !res.data.refreshJwt || !res.data.did || !res.data.handle) {
    throw createError({
      platform: "bluesky",
      operation: "session.refresh",
      code: "oauth_error",
      message: "Bluesky refreshSession returned an incomplete session payload.",
      retryable: false,
      raw: res.data,
    });
  }

  return res.data;
}

export async function getSession(
  ctx: BlueskySessionContext,
  accessJwt: string,
): Promise<{ active: boolean; handle: string; did: string }> {
  const res = await ctx.http.request<{ active: boolean; handle: string; did: string }>(
    xrpcPath("com.atproto.server.getSession"),
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessJwt}`,
      },
    },
  );
  return res.data;
}

export function getAccessJwt(account: ConnectedAccount): string {
  return account.tokens.metadata?.accessJwt ?? account.tokens.accessToken;
}

export function getRefreshJwt(account: ConnectedAccount): string | undefined {
  return account.tokens.metadata?.refreshJwt ?? account.tokens.refreshToken;
}

export function getAuthJwt(account: ConnectedAccount): string {
  return getRefreshJwt(account) ?? getAccessJwt(account);
}

export function getDid(account: ConnectedAccount): string {
  return account.tokens.metadata?.did ?? account.externalId;
}
