import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createInstagramProvider } from "../src/provider.js";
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

describe("createInstagramProvider", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("exposes default scopes and capabilities", async () => {
    const provider = createInstagramProvider();
    expect(provider.id).toBe("instagram");
    expect(provider.oauth.getDefaultScopes()).toEqual([
      "instagram_basic",
      "instagram_content_publish",
      "pages_show_list",
      "pages_read_engagement",
    ]);

    const caps = await provider.capabilities();
    expect(caps.posts.maxCharacters).toBe(2200);
    expect(caps.posts.maxImages).toBe(10);
    expect(caps.posts.stories).toBe(false);
  });

  it("starts OAuth with Meta authorize URL", async () => {
    const provider = createInstagramProvider();
    const start = await provider.oauth.start({
      platform: "instagram",
      credentials,
    });

    expect(start.authorizationUrl).toContain("facebook.com/v21.0/dialog/oauth");
    expect(start.authorizationUrl).toContain("client_id=app-id");
    expect(start.authorizationUrl).toContain("instagram_basic");
    expect(start.state).toBeTruthy();
  });

  it("completes OAuth callback with long-lived token and igUserId metadata", async () => {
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
                id: "page-1",
                name: "My Page",
                access_token: "page-token",
                instagram_business_account: { id: "ig-123", username: "mybrand" },
              },
            ],
          }),
        () =>
          jsonResponse({
            id: "ig-123",
            username: "mybrand",
            name: "My Brand",
            profile_picture_url: "https://cdn.example/avatar.jpg",
          }),
      ]),
    );

    const provider = createInstagramProvider();
    const result = await provider.oauth.callback({
      platform: "instagram",
      credentials,
      code: "auth-code",
      state: "csrf-state",
      expectedState: "csrf-state",
    });

    expect(result.account.externalId).toBe("ig-123");
    expect(result.account.username).toBe("mybrand");
    expect(result.account.tokens.accessToken).toBe("page-token");
    expect(result.account.tokens.refreshToken).toBe("long-user-token");
    expect(result.account.tokens.metadata?.igUserId).toBe("ig-123");
    expect(result.account.tokens.metadata?.pageId).toBe("page-1");
    expect(result.raw).toBeTruthy();
  });

  it("publishes a single image via container + media_publish", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch([
        () => jsonResponse({ id: "container-1" }),
        () => jsonResponse({ id: "media-999" }),
      ]),
    );

    const provider = createInstagramProvider();
    const account: ConnectedAccount = {
      id: "acct-1",
      platform: "instagram",
      accountType: "business",
      displayName: "Brand",
      externalId: "ig-123",
      tokens: {
        accessToken: "page-token",
        tokenType: "bearer",
        metadata: { igUserId: "ig-123", pageId: "page-1" },
      },
      connectedAt: Date.now(),
      updatedAt: Date.now(),
    };

    const result = await provider.publish(account, {
      text: "Hello IG",
      media: [
        {
          data: "https://cdn.example/photo.jpg",
          mimeType: "image/jpeg",
        },
      ],
    });

    expect(result.success).toBe(true);
    expect(result.postId).toBe("media-999");
    expect(result.raw).toBeTruthy();

    const fetchMock = fetch as ReturnType<typeof vi.fn>;
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const firstCallUrl = String(fetchMock.mock.calls[0]?.[0]);
    expect(firstCallUrl).toContain("/ig-123/media");
    const secondCallUrl = String(fetchMock.mock.calls[1]?.[0]);
    expect(secondCallUrl).toContain("/ig-123/media_publish");
  });

  it("rejects non-URL media data", async () => {
    const provider = createInstagramProvider();
    const account: ConnectedAccount = {
      id: "acct-1",
      platform: "instagram",
      accountType: "business",
      displayName: "Brand",
      externalId: "ig-123",
      tokens: {
        accessToken: "page-token",
        tokenType: "bearer",
        metadata: { igUserId: "ig-123" },
      },
      connectedAt: Date.now(),
      updatedAt: Date.now(),
    };

    await expect(
      provider.publish(account, {
        media: [{ data: Buffer.from("bytes"), mimeType: "image/jpeg" }],
      }),
    ).rejects.toMatchObject({
      platform: "instagram",
      code: "validation_error",
    });
  });
});
