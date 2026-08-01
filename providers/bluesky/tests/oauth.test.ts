import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildLoginAuthorizationUrl,
  createBlueskyOAuth,
  decodeCredentialsCode,
  encodeCredentialsCode,
  loginWithAppPassword,
} from "../src/oauth.js";

const mockSession = {
  did: "did:plc:test123",
  handle: "user.bsky.social",
  accessJwt: "access.jwt.token",
  refreshJwt: "refresh.jwt.token",
};

function mockFetch(data: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json" }),
    text: async () => JSON.stringify(data),
  });
}

describe("oauth", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch(mockSession));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const credentials = {
    clientId: "bluesky",
    redirectUri: "https://app.example/callback",
  };

  it("encode/decode credentials code round-trips", () => {
    const code = encodeCredentialsCode({
      identifier: "user.bsky.social",
      appPassword: "xxxx-xxxx-xxxx-xxxx",
    });

    expect(decodeCredentialsCode(code)).toEqual({
      identifier: "user.bsky.social",
      appPassword: "xxxx-xxxx-xxxx-xxxx",
    });
  });

  it("oauth.start returns login-style authorization URL", async () => {
    const oauth = createBlueskyOAuth();
    const result = await oauth.start({
      platform: "bluesky",
      credentials,
    });

    const url = new URL(result.authorizationUrl);
    expect(url.origin + url.pathname).toBe(credentials.redirectUri);
    expect(url.searchParams.get("platform")).toBe("bluesky");
    expect(url.searchParams.get("flow")).toBe("app_password");
    expect(url.searchParams.get("state")).toBe(result.state);
    expect(result.expiresAt).toBeGreaterThan(Date.now());
  });

  it("buildLoginAuthorizationUrl matches start URL shape", () => {
    const url = buildLoginAuthorizationUrl(credentials.redirectUri, "state-123");
    expect(url).toContain("platform=bluesky");
    expect(url).toContain("flow=app_password");
    expect(url).toContain("state=state-123");
  });

  it("oauth.callback exchanges base64url credentials for session", async () => {
    const oauth = createBlueskyOAuth();
    const state = "csrf-state";
    const code = encodeCredentialsCode({
      identifier: "user.bsky.social",
      appPassword: "app-pass",
    });

    const result = await oauth.callback({
      platform: "bluesky",
      credentials,
      code,
      state,
      expectedState: state,
    });

    expect(result.account.platform).toBe("bluesky");
    expect(result.account.externalId).toBe(mockSession.did);
    expect(result.account.username).toBe(mockSession.handle);
    expect(result.account.tokens.metadata?.did).toBe(mockSession.did);
    expect(result.account.tokens.metadata?.accessJwt).toBe(mockSession.accessJwt);
    expect(result.account.tokens.metadata?.refreshJwt).toBe(mockSession.refreshJwt);
  });

  it("oauth.callback rejects state mismatch", async () => {
    const oauth = createBlueskyOAuth();
    const code = encodeCredentialsCode({
      identifier: "user.bsky.social",
      appPassword: "app-pass",
    });

    await expect(
      oauth.callback({
        platform: "bluesky",
        credentials,
        code,
        state: "received",
        expectedState: "expected",
      }),
    ).rejects.toMatchObject({
      code: "oauth_error",
      message: expect.stringContaining("state mismatch"),
    });
  });

  it("oauth.refresh calls refreshSession", async () => {
    const refreshed = {
      ...mockSession,
      accessJwt: "new-access",
      refreshJwt: "new-refresh",
    };
    vi.stubGlobal("fetch", mockFetch(refreshed));

    const oauth = createBlueskyOAuth();
    const result = await oauth.refresh({
      platform: "bluesky",
      credentials,
      tokens: {
        accessToken: mockSession.accessJwt,
        refreshToken: mockSession.refreshJwt,
        tokenType: "session",
        metadata: {
          did: mockSession.did,
          handle: mockSession.handle,
          accessJwt: mockSession.accessJwt,
          refreshJwt: mockSession.refreshJwt,
        },
      },
    });

    expect(result.tokens.accessToken).toBe("new-access");
    expect(result.tokens.metadata?.refreshJwt).toBe("new-refresh");
  });

  it("loginWithAppPassword returns connected account", async () => {
    const result = await loginWithAppPassword(
      {},
      {
        identifier: "user.bsky.social",
        appPassword: "app-pass",
        organizationId: "org-1",
      },
    );

    expect(result.account.organizationId).toBe("org-1");
    expect(result.account.displayName).toBe(mockSession.handle);
    expect(result.raw).toEqual(mockSession);
  });

  it("oauth.validate returns valid for active session", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch({ active: true, handle: mockSession.handle, did: mockSession.did }),
    );

    const oauth = createBlueskyOAuth();
    const result = await oauth.validate({
      id: "acct_1",
      platform: "bluesky",
      accountType: "personal",
      displayName: mockSession.handle,
      externalId: mockSession.did,
      tokens: {
        accessToken: mockSession.accessJwt,
        tokenType: "session",
        metadata: { accessJwt: mockSession.accessJwt },
      },
      connectedAt: Date.now(),
      updatedAt: Date.now(),
    });

    expect(result.valid).toBe(true);
  });
});
