import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createXProvider } from "../src/index.js";

const mockFetch = vi.fn();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("createXProvider oauth", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns default OAuth scopes", () => {
    const provider = createXProvider();
    expect(provider.oauth.getDefaultScopes()).toEqual([
      "tweet.read",
      "tweet.write",
      "users.read",
      "offline.access",
    ]);
  });

  it("starts OAuth with PKCE authorization URL", async () => {
    const provider = createXProvider();
    const result = await provider.oauth.start({
      platform: "x",
      credentials: {
        clientId: "client-id",
        clientSecret: "client-secret",
        redirectUri: "https://app.example/callback",
      },
    });

    expect(result.codeVerifier).toBeDefined();
    expect(result.state).toBeDefined();
    expect(result.authorizationUrl).toContain("https://twitter.com/i/oauth2/authorize");
    expect(result.authorizationUrl).toContain("code_challenge=");
    expect(result.authorizationUrl).toContain("code_challenge_method=S256");
    expect(result.authorizationUrl).toContain("scope=tweet.read");
  });

  it("exchanges authorization code and fetches user profile", async () => {
    mockFetch
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: "access-token",
          refresh_token: "refresh-token",
          expires_in: 7200,
          scope: "tweet.read tweet.write users.read offline.access",
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: {
            id: "123",
            name: "Test User",
            username: "testuser",
            profile_image_url: "https://pbs.twimg.com/profile.jpg",
          },
        }),
      );

    const provider = createXProvider();
    const start = await provider.oauth.start({
      platform: "x",
      credentials: {
        clientId: "client-id",
        clientSecret: "client-secret",
        redirectUri: "https://app.example/callback",
      },
    });

    const callback = await provider.oauth.callback({
      platform: "x",
      credentials: {
        clientId: "client-id",
        clientSecret: "client-secret",
        redirectUri: "https://app.example/callback",
      },
      code: "auth-code",
      state: start.state,
      expectedState: start.state,
      codeVerifier: start.codeVerifier,
    });

    expect(callback.account.platform).toBe("x");
    expect(callback.account.externalId).toBe("123");
    expect(callback.account.username).toBe("testuser");
    expect(callback.account.tokens.accessToken).toBe("access-token");
    expect(callback.account.tokens.refreshToken).toBe("refresh-token");

    const [tokenUrl, tokenInit] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(tokenUrl).toBe("https://api.twitter.com/2/oauth2/token");
    expect(tokenInit.headers).toMatchObject({
      Authorization: expect.stringMatching(/^Basic /),
    });
  });

  it("refreshes access token with basic auth", async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse({
        access_token: "new-access",
        refresh_token: "new-refresh",
        expires_in: 7200,
      }),
    );

    const provider = createXProvider();
    const result = await provider.oauth.refresh({
      platform: "x",
      credentials: {
        clientId: "client-id",
        clientSecret: "client-secret",
        redirectUri: "https://app.example/callback",
      },
      tokens: {
        accessToken: "old-access",
        refreshToken: "old-refresh",
        tokenType: "bearer",
      },
    });

    expect(result.tokens.accessToken).toBe("new-access");
    expect(result.tokens.refreshToken).toBe("new-refresh");

    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(init.headers).toMatchObject({
      Authorization: expect.stringMatching(/^Basic /),
    });
  });
});
