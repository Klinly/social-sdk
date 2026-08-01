import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  createMockProvider,
  createMockSocialSDK,
  MOCK_PLATFORM_ID,
} from "../src/index.js";

const credentials = {
  clientId: "test-client",
  clientSecret: "test-secret",
  redirectUri: "http://127.0.0.1:0/callback",
};

describe("createMockProvider", () => {
  it("implements SocialProvider with mock platform id", () => {
    const provider = createMockProvider();
    expect(provider.id).toBe(MOCK_PLATFORM_ID);
    expect(provider.name).toBe("Mock Provider");
  });

  it("returns localhost OAuth URL with state on start", async () => {
    const provider = createMockProvider({ seed: 42 });
    const start = await provider.oauth.start({
      platform: MOCK_PLATFORM_ID,
      credentials,
    });

    expect(start.authorizationUrl).toMatch(/^http:\/\/127\.0\.0\.1:0\/mock\/oauth\/authorize/);
    expect(start.authorizationUrl).toContain(`state=${start.state}`);
    expect(start.state).toBeTruthy();
    expect(start.codeVerifier).toBeTruthy();
    expect(start.expiresAt).toBeGreaterThan(Date.now());
  });

  it("creates ConnectedAccount on callback when state matches", async () => {
    const provider = createMockProvider({ seed: 99 });
    const start = await provider.oauth.start({
      platform: MOCK_PLATFORM_ID,
      credentials,
    });

    const result = await provider.oauth.callback({
      platform: MOCK_PLATFORM_ID,
      credentials,
      code: "mock-auth-code",
      state: start.state,
      expectedState: start.state,
      codeVerifier: start.codeVerifier,
    });

    expect(result.account.platform).toBe(MOCK_PLATFORM_ID);
    expect(result.account.tokens.accessToken).toMatch(/^access_/);
    expect(result.account.externalId).toMatch(/^user_/);
    expect(await provider.getUsers()).toHaveLength(1);
  });

  it("rejects callback when state mismatches", async () => {
    const provider = createMockProvider();
    const start = await provider.oauth.start({
      platform: MOCK_PLATFORM_ID,
      credentials,
    });

    await expect(
      provider.oauth.callback({
        platform: MOCK_PLATFORM_ID,
        credentials,
        code: "code",
        state: start.state,
        expectedState: "wrong-state",
        codeVerifier: start.codeVerifier,
      }),
    ).rejects.toMatchObject({ code: "oauth_error" });
  });

  it("publishes posts to in-memory store", async () => {
    const provider = createMockProvider({ seed: 1 });
    const account = await connectAccount(provider);

    const result = await provider.publish(account, {
      text: "Hello mock world",
    });

    expect(result.success).toBe(true);
    expect(result.postId).toMatch(/^post_/);
    expect(result.url).toContain(result.postId!);

    const posts = await provider.getPosts();
    expect(posts).toHaveLength(1);
    expect(posts[0]?.text).toBe("Hello mock world");
  });

  it("honors idempotency keys on publish", async () => {
    const provider = createMockProvider({ seed: 7 });
    const account = await connectAccount(provider);

    const input = { text: "Once", idempotencyKey: "idem-1" };
    const first = await provider.publish(account, input);
    const second = await provider.publish(account, input);

    expect(first.postId).toBe(second.postId);
    expect(await provider.getPosts()).toHaveLength(1);
  });

  it("supports failPublish option", async () => {
    const provider = createMockProvider({
      failPublish: (input) => input.text?.includes("fail") ?? false,
    });
    const account = await connectAccount(provider);

    const ok = await provider.publish(account, { text: "works" });
    const bad = await provider.publish(account, { text: "please fail" });

    expect(ok.success).toBe(true);
    expect(bad.success).toBe(false);
    expect(bad.error?.code).toBe("publish_failed");
  });

  it("deletes owned posts", async () => {
    const provider = createMockProvider({ seed: 3 });
    const account = await connectAccount(provider);
    const published = await provider.publish(account, { text: "delete me" });

    const deleted = await provider.delete(account, {
      platform: MOCK_PLATFORM_ID,
      postId: published.postId!,
    });

    expect(deleted.success).toBe(true);
    expect(await provider.getPosts()).toHaveLength(0);
  });

  it("uploads media and stores records", async () => {
    const provider = createMockProvider({ seed: 5 });
    const account = await connectAccount(provider);

    const uploaded = await provider.upload(account, {
      data: "fake-image-bytes",
      mimeType: "image/png",
      filename: "test.png",
    });

    expect(uploaded.mediaId).toMatch(/^media_/);
    expect(uploaded.url).toContain(uploaded.mediaId);
  });

  it("returns platform capabilities", async () => {
    const provider = createMockProvider();
    const caps = await provider.capabilities();
    expect(caps.platform).toBe(MOCK_PLATFORM_ID);
    expect(caps.features.webhooks).toBe(true);
    expect(caps.features.analytics).toBe(true);
  });

  it("produces deterministic IDs when seed is set", async () => {
    const a = createMockProvider({ seed: "ci-run-1" });
    const b = createMockProvider({ seed: "ci-run-1" });

    const startA = await a.oauth.start({ platform: MOCK_PLATFORM_ID, credentials });
    const startB = await b.oauth.start({ platform: MOCK_PLATFORM_ID, credentials });

    expect(startA.state).toBe(startB.state);
    expect(startA.codeVerifier).not.toBe(startB.codeVerifier); // codeVerifier uses crypto

    const accountA = (
      await a.oauth.callback({
        platform: MOCK_PLATFORM_ID,
        credentials,
        code: "c",
        state: startA.state,
        expectedState: startA.state,
      })
    ).account;

    const accountB = (
      await b.oauth.callback({
        platform: MOCK_PLATFORM_ID,
        credentials,
        code: "c",
        state: startB.state,
        expectedState: startB.state,
      })
    ).account;

    expect(accountA.id).toBe(accountB.id);
    expect(accountA.externalId).toBe(accountB.externalId);
  });

  it("tracks webhooks via emitWebhook", async () => {
    const provider = createMockProvider({ seed: 11 });
    const webhook = await provider.emitWebhook("post.created", { postId: "p1" });

    expect(webhook.event).toBe("post.created");
    const all = await provider.getWebhooks();
    expect(all).toHaveLength(1);
    expect(all[0]?.payload).toEqual({ postId: "p1" });
  });

  it("tracks analytics on publish and comments", async () => {
    const provider = createMockProvider({ seed: 13 });
    const account = await connectAccount(provider);
    const published = await provider.publish(account, { text: "metrics" });

    const analytics = await provider.getAnalytics(published.postId!);
    expect(analytics).toHaveLength(1);
    expect(analytics[0]?.impressions).toBeGreaterThan(0);

    await provider.addComment(published.postId!, "Nice post");
    const updated = await provider.getAnalytics(published.postId!);
    expect(updated[0]?.comments).toBe(1);
  });

  it("resets all stored data", async () => {
    const provider = createMockProvider({ seed: 17 });
    const account = await connectAccount(provider);
    await provider.publish(account, { text: "temp" });
    await provider.emitWebhook("test");

    await provider.reset();

    expect(await provider.getPosts()).toHaveLength(0);
    expect(await provider.getWebhooks()).toHaveLength(0);
    expect(await provider.getUsers()).toHaveLength(0);
  });

  it("refreshes tokens", async () => {
    const provider = createMockProvider({ seed: 19 });
    const account = await connectAccount(provider);
    const before = account.tokens.accessToken;

    const refreshed = await provider.oauth.refresh({
      platform: MOCK_PLATFORM_ID,
      credentials,
      tokens: account.tokens,
      accountId: account.id,
    });

    expect(refreshed.tokens.accessToken).not.toBe(before);
    expect(refreshed.tokens.refreshToken).toBeTruthy();
  });

  it("validates non-expired tokens", async () => {
    const provider = createMockProvider({ seed: 23 });
    const account = await connectAccount(provider);
    const result = await provider.oauth.validate(account);
    expect(result.valid).toBe(true);
  });

  it("disconnect removes account from store", async () => {
    const provider = createMockProvider({ seed: 29 });
    const account = await connectAccount(provider);
    await provider.oauth.disconnect(account, credentials);
    expect(await provider.getUsers()).toHaveLength(1);
    expect(await provider.store.getAccount(account.id)).toBeNull();
  });
});

describe("filesystem persistence", () => {
  let directory: string;

  afterEach(async () => {
    if (directory) {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("persists posts across provider instances", async () => {
    directory = await mkdtemp(join(tmpdir(), "mock-provider-"));
    const seed = "persist-test";

    const first = createMockProvider({ seed, directory });
    const account = await connectAccount(first);
    await first.publish(account, { text: "persisted" });

    const second = createMockProvider({ seed, directory });
    const posts = await second.getPosts();
    expect(posts).toHaveLength(1);
    expect(posts[0]?.text).toBe("persisted");
  });
});

describe("createMockSocialSDK", () => {
  it("wires core SDK with mock provider end-to-end", async () => {
    const { sdk, provider } = await createMockSocialSDK({ seed: "e2e" });

    const connect = await sdk.auth.connect(MOCK_PLATFORM_ID);
    expect(connect.authorizationUrl).toContain("127.0.0.1");

    const account = await sdk.auth.handleCallback({
      platform: MOCK_PLATFORM_ID,
      code: "mock-code",
      state: connect.state,
    });

    expect(account.platform).toBe(MOCK_PLATFORM_ID);

    const result = await sdk.posts.create({
      platforms: [MOCK_PLATFORM_ID],
      text: "via core SDK",
    });

    expect(result.success).toBe(true);
    expect(result.results[0]?.postId).toBeTruthy();

    const posts = await provider.getPosts();
    expect(posts).toHaveLength(1);
    expect(posts[0]?.text).toBe("via core SDK");
  });

  it("exposes capabilities through SDK", async () => {
    const { sdk } = await createMockSocialSDK({ seed: "caps" });
    const caps = await sdk.capabilities(MOCK_PLATFORM_ID);
    expect(caps.platform).toBe(MOCK_PLATFORM_ID);
  });
});

async function connectAccount(
  provider: ReturnType<typeof createMockProvider>,
) {
  const start = await provider.oauth.start({
    platform: MOCK_PLATFORM_ID,
    credentials,
  });

  const { account } = await provider.oauth.callback({
    platform: MOCK_PLATFORM_ID,
    credentials,
    code: "mock-code",
    state: start.state,
    expectedState: start.state,
    codeVerifier: start.codeVerifier,
  });

  return account;
}
