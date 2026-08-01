import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  buildAuthorizationUrl,
  createPkceSession,
  validateOAuthState,
  normalizeTokenResponse,
  isTokenExpired,
  assertScopes,
  exchangeAuthorizationCode,
} from "../src/index.js";
import { isSocialError } from "@social-sdk/types";

describe("oauth helpers", () => {
  it("builds authorization urls with pkce", () => {
    const url = buildAuthorizationUrl({
      authorizeUrl: "https://twitter.com/i/oauth2/authorize",
      clientId: "cid",
      redirectUri: "http://localhost/callback",
      scopes: ["tweet.read", "tweet.write"],
      state: "state123",
      codeChallenge: "challenge",
    });
    const parsed = new URL(url);
    expect(parsed.searchParams.get("client_id")).toBe("cid");
    expect(parsed.searchParams.get("code_challenge")).toBe("challenge");
    expect(parsed.searchParams.get("code_challenge_method")).toBe("S256");
    expect(parsed.searchParams.get("scope")).toContain("tweet.read");
  });

  it("creates pkce sessions", () => {
    const { session, codeChallenge } = createPkceSession({
      platform: "x",
      redirectUri: "http://localhost/callback",
      scopes: ["tweet.read"],
    });
    expect(session.state).toBeTruthy();
    expect(session.codeVerifier).toBeTruthy();
    expect(codeChallenge).toBeTruthy();
    expect(session.expiresAt).toBeGreaterThan(Date.now());
  });

  it("validates state", () => {
    expect(() => validateOAuthState("abc", "abc")).not.toThrow();
    expect(() => validateOAuthState("abc", "xyz")).toThrow();
  });

  it("normalizes token responses", () => {
    const tokens = normalizeTokenResponse({
      access_token: "a",
      refresh_token: "r",
      expires_in: 3600,
      scope: "a b",
    });
    expect(tokens.accessToken).toBe("a");
    expect(tokens.scopes).toEqual(["a", "b"]);
    expect(tokens.expiresAt).toBeGreaterThan(Date.now());
  });

  it("detects expiry", () => {
    expect(isTokenExpired({ accessToken: "a", tokenType: "bearer" })).toBe(false);
    expect(
      isTokenExpired({
        accessToken: "a",
        tokenType: "bearer",
        expiresAt: Date.now() - 1000,
      }),
    ).toBe(true);
  });

  it("asserts scopes", () => {
    expect(() => assertScopes(["a", "b"], ["a"], "x")).not.toThrow();
    try {
      assertScopes(["a"], ["a", "b"], "x");
      expect.unreachable();
    } catch (e) {
      expect(isSocialError(e)).toBe(true);
    }
  });
});

describe("exchangeAuthorizationCode", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            access_token: "access",
            refresh_token: "refresh",
            expires_in: 7200,
            token_type: "bearer",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("exchanges code for tokens", async () => {
    const result = await exchangeAuthorizationCode({
      tokenUrl: "https://api.twitter.com/2/oauth2/token",
      credentials: {
        clientId: "cid",
        clientSecret: "sec",
        redirectUri: "http://localhost/callback",
      },
      code: "authcode",
      codeVerifier: "verifier",
      platform: "x",
      authMethod: "basic",
    });
    expect(result.tokens.accessToken).toBe("access");
    expect(result.tokens.refreshToken).toBe("refresh");
  });
});
