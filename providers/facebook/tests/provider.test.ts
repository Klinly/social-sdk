import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFacebookProvider } from "../src/provider.js";
import type { ConnectedAccount } from "@social-sdk/types";

const credentials = {
  clientId: "app-id",
  clientSecret: "app-secret",
  redirectUri: "https://app.example/callback",
};

function mockFetch(handlers: Array<(url: string, init?: RequestInit) => Response | Promise<Response>>) {
  let callIndex = 0;
  return vi.fn(async (input: string | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    const handler = handlers[callIndex] ?? handlers[handlers.length - 1];
    callIndex += 1;
    return handler!(url, init);
  });
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("createFacebookProvider", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("exposes default scopes and page capabilities", async () => {
    const provider = createFacebookProvider();
    expect(provider.id).toBe("facebook");
    expect(provider.oauth.getDefaultScopes()).toEqual([
      "pages_manage_posts",
      "pages_read_engagement",
      "pages_show_list",
      "public_profile",
    ]);

    const caps = await provider.capabilities();
    expect(caps.posts.maxCharacters).toBe(63206);
    expect(caps.authentication.pages).toBe(true);
  });

  it("starts OAuth with Meta authorize URL", async () => {
    const provider = createFacebookProvider();
    const start = await provider.oauth.start({
      platform: "facebook",
      credentials,
    });

    expect(start.authorizationUrl).toContain("facebook.com/v21.0/dialog/oauth");
    expect(start.authorizationUrl).toContain("pages_manage_posts");
  });

  it("completes OAuth callback and stores pageId metadata", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch([
        () =>
          jsonResponse({
            access_token: "short-token",
            expires_in: 3600,
          }),
        () =>
          jsonResponse({
            access_token: "long-user-token",
            expires_in: 5184000,
          }),
        () =>
          jsonResponse({
            data: [
              {
                id: "page-42",
                name: "My Page",
                access_token: "page-token",
              },
            ],
          }),
        () =>
          jsonResponse({
            id: "user-1",
            name: "Page Admin",
          }),
      ]),
    );

    const provider = createFacebookProvider();
    const result = await provider.oauth.callback({
      platform: "facebook",
      credentials,
      code: "auth-code",
      state: "csrf-state",
      expectedState: "csrf-state",
    });

    expect(result.account.externalId).toBe("page-42");
    expect(result.account.tokens.accessToken).toBe("page-token");
    expect(result.account.tokens.metadata?.pageId).toBe("page-42");
    expect(result.raw).toBeTruthy();
  });

  it("publishes text to page feed", async () => {
    vi.stubGlobal("fetch", mockFetch([() => jsonResponse({ id: "page-42_123" })]));

    const provider = createFacebookProvider();
    const account: ConnectedAccount = {
      id: "acct-1",
      platform: "facebook",
      accountType: "page",
      displayName: "My Page",
      externalId: "page-42",
      tokens: {
        accessToken: "page-token",
        tokenType: "bearer",
        metadata: { pageId: "page-42" },
      },
      connectedAt: Date.now(),
      updatedAt: Date.now(),
    };

    const result = await provider.publish(account, {
      text: "Hello Facebook",
    });

    expect(result.success).toBe(true);
    expect(result.postId).toBe("page-42_123");
    expect(result.raw).toBeTruthy();

    const fetchMock = fetch as ReturnType<typeof vi.fn>;
    const callUrl = String(fetchMock.mock.calls[0]?.[0]);
    expect(callUrl).toContain("/page-42/feed");
  });

  it("publishes a photo via page photos endpoint", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch([() => jsonResponse({ id: "photo-1", post_id: "page-42_456" })]),
    );

    const provider = createFacebookProvider();
    const account: ConnectedAccount = {
      id: "acct-1",
      platform: "facebook",
      accountType: "page",
      displayName: "My Page",
      externalId: "page-42",
      tokens: {
        accessToken: "page-token",
        tokenType: "bearer",
        metadata: { pageId: "page-42" },
      },
      connectedAt: Date.now(),
      updatedAt: Date.now(),
    };

    const result = await provider.publish(account, {
      text: "Photo caption",
      media: [{ data: "https://cdn.example/photo.jpg", mimeType: "image/jpeg" }],
    });

    expect(result.success).toBe(true);
    expect(result.postId).toBe("page-42_456");

    const fetchMock = fetch as ReturnType<typeof vi.fn>;
    const callUrl = String(fetchMock.mock.calls[0]?.[0]);
    expect(callUrl).toContain("/page-42/photos");
  });

  it("surfaces Graph API errors as SocialError", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch([
        () =>
          jsonResponse(
            {
              error: {
                message: "Invalid OAuth access token.",
                type: "OAuthException",
                code: 190,
              },
            },
            400,
          ),
      ]),
    );

    const provider = createFacebookProvider();
    const account: ConnectedAccount = {
      id: "acct-1",
      platform: "facebook",
      accountType: "page",
      displayName: "My Page",
      externalId: "page-42",
      tokens: {
        accessToken: "bad-token",
        tokenType: "bearer",
        metadata: { pageId: "page-42" },
      },
      connectedAt: Date.now(),
      updatedAt: Date.now(),
    };

    await expect(provider.publish(account, { text: "fail" })).rejects.toMatchObject({
      platform: "facebook",
      code: "unknown",
      status: 400,
    });
  });
});
