import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { ConnectedAccount } from "@social-sdk/types";
import { createXProvider } from "../src/index.js";

const mockFetch = vi.fn();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const testAccount: ConnectedAccount = {
  id: "acct_test",
  platform: "x",
  accountType: "personal",
  displayName: "Test User",
  username: "testuser",
  externalId: "123",
  tokens: {
    accessToken: "access-token",
    tokenType: "bearer",
  },
  connectedAt: Date.now(),
  updatedAt: Date.now(),
};

describe("createXProvider publish", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("publishes a text-only tweet", async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse({
        data: { id: "999", text: "Hello X!" },
      }),
    );

    const provider = createXProvider();
    const result = await provider.publish(testAccount, {
      text: "Hello X!",
    });

    expect(result.success).toBe(true);
    expect(result.postId).toBe("999");
    expect(result.url).toBe("https://x.com/testuser/status/999");

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/2/tweets");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ text: "Hello X!" });
  });

  it("uploads image media and attaches to tweet", async () => {
    mockFetch
      .mockResolvedValueOnce(
        jsonResponse({
          media_id: 555,
          media_id_string: "555",
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          data: { id: "888", text: "With image" },
        }),
      );

    const provider = createXProvider();
    const imageBytes = new Uint8Array([0xff, 0xd8, 0xff, 0x00]);

    const result = await provider.publish(testAccount, {
      text: "With image",
      media: [
        {
          data: imageBytes,
          mimeType: "image/jpeg",
          filename: "photo.jpg",
        },
      ],
    });

    expect(result.success).toBe(true);
    expect(result.postId).toBe("888");

    const uploadCall = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(uploadCall[0]).toContain("upload.twitter.com/1.1/media/upload.json");

    const tweetCall = mockFetch.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(tweetCall[1].body as string)).toEqual({
      text: "With image",
      media: { media_ids: ["555"] },
    });
  });

  it("deletes a tweet", async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse({
        data: { deleted: true },
      }),
    );

    const provider = createXProvider();
    const result = await provider.delete(testAccount, {
      platform: "x",
      postId: "999",
    });

    expect(result.success).toBe(true);
    expect(result.postId).toBe("999");

    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/2/tweets/999");
    expect(init.method).toBe("DELETE");
  });

  it("returns structured error on publish failure", async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse({ errors: [{ message: "Forbidden" }] }, 403),
    );

    const provider = createXProvider();
    const result = await provider.publish(testAccount, { text: "fail" });

    expect(result.success).toBe(false);
    expect(result.error?.code).toBe("missing_permission");
    expect(result.error?.platform).toBe("x");
  });
});

describe("createXProvider capabilities", () => {
  it("reports X platform limits", async () => {
    const provider = createXProvider();
    const caps = await provider.capabilities();

    expect(caps.platform).toBe("x");
    expect(caps.posts.maxCharacters).toBe(280);
    expect(caps.posts.maxImages).toBe(4);
    expect(caps.posts.images).toBe(true);
    expect(caps.posts.video).toBe(true);
    expect(caps.features.delete).toBe(true);
    expect(caps.authentication.pkce).toBe(true);
  });
});
