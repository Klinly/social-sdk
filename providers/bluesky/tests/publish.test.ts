import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBlueskyPublish } from "../src/publish.js";
import type { ConnectedAccount } from "@social-sdk/types";

const account: ConnectedAccount = {
  id: "acct_1",
  platform: "bluesky",
  accountType: "personal",
  displayName: "user.bsky.social",
  username: "user.bsky.social",
  externalId: "did:plc:test123",
  tokens: {
    accessToken: "access.jwt",
    refreshToken: "refresh.jwt",
    tokenType: "session",
    metadata: {
      did: "did:plc:test123",
      handle: "user.bsky.social",
      accessJwt: "access.jwt",
      refreshJwt: "refresh.jwt",
    },
  },
  connectedAt: Date.now(),
  updatedAt: Date.now(),
};

const blobResponse = {
  blob: {
    $type: "blob",
    ref: { $link: "bafytest" },
    mimeType: "image/png",
    size: 100,
  },
};

const createRecordResponse = {
  uri: "at://did:plc:test123/app.bsky.feed.post/rkey123",
  cid: "bafycid",
};

function createMockFetch(handlers: Record<string, () => unknown>) {
  return vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const key = `${method} ${url}`;

    for (const [pattern, handler] of Object.entries(handlers)) {
      if (key.includes(pattern) || url.includes(pattern)) {
        const data = handler();
        return {
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          text: async () => JSON.stringify(data),
        };
      }
    }

    return {
      ok: false,
      status: 404,
      headers: new Headers({ "content-type": "application/json" }),
      text: async () => JSON.stringify({ error: "Not Found" }),
    };
  });
}

describe("publish", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      createMockFetch({
        "com.atproto.repo.uploadBlob": () => blobResponse,
        "com.atproto.repo.createRecord": () => createRecordResponse,
        "com.atproto.repo.deleteRecord": () => ({}),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("publish creates a text post", async () => {
    const api = createBlueskyPublish();
    const result = await api.publish(account, { text: "Hello Bluesky!" });

    expect(result.success).toBe(true);
    expect(result.postId).toBe(createRecordResponse.uri);
    expect(result.url).toBe(
      "https://bsky.app/profile/user.bsky.social/post/rkey123",
    );

    const createCall = vi
      .mocked(fetch)
      .mock.calls.find((c) => String(c[0]).includes("createRecord"));
    expect(createCall).toBeDefined();
    const body = JSON.parse(createCall![1]!.body as string);
    expect(body.repo).toBe("did:plc:test123");
    expect(body.collection).toBe("app.bsky.feed.post");
    expect(body.record.text).toBe("Hello Bluesky!");
    expect(body.record.$type).toBe("app.bsky.feed.post");
  });

  it("publish uploads images and embeds them", async () => {
    const api = createBlueskyPublish();
    const imageBytes = new Uint8Array([137, 80, 78, 71]);

    const result = await api.publish(account, {
      text: "With image",
      media: [{ data: imageBytes, mimeType: "image/png", altText: "test alt" }],
    });

    expect(result.success).toBe(true);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining("uploadBlob"),
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "image/png",
          Authorization: "Bearer access.jwt",
        }),
      }),
    );

    const createCall = vi
      .mocked(fetch)
      .mock.calls.find((c) => String(c[0]).includes("createRecord"));
    const body = JSON.parse(createCall![1]!.body as string);
    expect(body.record.embed.$type).toBe("app.bsky.embed.images");
    expect(body.record.embed.images[0].alt).toBe("test alt");
  });

  it("publish rejects text over 300 characters", async () => {
    const api = createBlueskyPublish();
    const result = await api.publish(account, { text: "x".repeat(301) });

    expect(result.success).toBe(false);
    expect(result.error?.code).toBe("validation_error");
  });

  it("publish rejects more than 4 images", async () => {
    const api = createBlueskyPublish();
    const media = Array.from({ length: 5 }, () => ({
      data: new Uint8Array([1]),
      mimeType: "image/png",
    }));

    const result = await api.publish(account, { text: "too many", media });

    expect(result.success).toBe(false);
    expect(result.error?.code).toBe("validation_error");
  });

  it("upload returns blob ref as mediaId", async () => {
    const api = createBlueskyPublish();
    const result = await api.upload(account, {
      data: new Uint8Array([1, 2, 3]),
      mimeType: "image/jpeg",
    });

    expect(result.mediaId).toBe("bafytest");
  });

  it("delete removes post by rkey", async () => {
    const api = createBlueskyPublish();
    const result = await api.delete(account, {
      platform: "bluesky",
      postId: createRecordResponse.uri,
    });

    expect(result.success).toBe(true);

    const deleteCall = vi
      .mocked(fetch)
      .mock.calls.find((c) => String(c[0]).includes("deleteRecord"));
    const body = JSON.parse(deleteCall![1]!.body as string);
    expect(body.rkey).toBe("rkey123");
    expect(body.collection).toBe("app.bsky.feed.post");
  });
});
