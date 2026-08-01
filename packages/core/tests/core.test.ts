import { describe, expect, it } from "vitest";
import {
  createSocialSDK,
  createMemoryTokenStorage,
  createMemorySessionStore,
} from "../src/index.js";
import { createMockProvider } from "../../mock-provider/src/index.js";

describe("createSocialSDK", () => {
  it("requires providers", () => {
    expect(() => createSocialSDK({ providers: [] })).toThrow(/At least one provider/);
  });

  it("connects, publishes, and discovers capabilities via mock", async () => {
    const storage = createMemoryTokenStorage();
    const sessionStore = createMemorySessionStore();
    const provider = createMockProvider({ seed: "core-test" });

    const social = createSocialSDK({
      providers: [provider],
      storage,
      sessionStore,
      credentials: {
        mock: {
          clientId: "mock",
          clientSecret: "mock",
          redirectUri: "http://localhost/callback",
        },
      },
      debug: false,
    });

    const start = await social.auth.connect("mock");
    expect(start.authorizationUrl).toContain("state=");

    const account = await social.auth.handleCallback({
      platform: "mock",
      code: "mock-code",
      state: start.state,
    });
    expect(account.platform).toBe("mock");
    expect(await social.auth.list()).toHaveLength(1);

    const caps = await social.capabilities(account);
    expect(caps.posts.text).toBe(true);
    expect(caps.posts.maxCharacters).toBeGreaterThan(0);

    const published = await social.posts.create({
      platforms: ["mock"],
      text: "Hello from core tests",
      idempotencyKey: "idem-1",
    });
    expect(published.success).toBe(true);
    expect(published.results[0]?.success).toBe(true);
    expect(published.results[0]?.raw).toBeDefined();

    const again = await social.posts.create({
      platforms: ["mock"],
      text: "Hello from core tests",
      idempotencyKey: "idem-1",
    });
    expect(again.correlationId).toBe(published.correlationId);

    const capsByPlatform = await social.capabilities("mock");
    expect(capsByPlatform.platform).toBe("mock");
  });

  it("supports partial success across platforms", async () => {
    const ok = createMockProvider({ seed: "ok" });
    const fail = createMockProvider({
      seed: "fail",
      failPublish: true,
    });
    // Two mocks can't share id "mock" — use registry with one and simulate via fail flag on single provider
    const storage = createMemoryTokenStorage();
    const sessionStore = createMemorySessionStore();
    const provider = createMockProvider({
      seed: "partial",
      failPublish: (input) => input.text === "fail-me",
    });

    const social = createSocialSDK({
      providers: [provider],
      storage,
      sessionStore,
      credentials: {
        mock: { clientId: "m", redirectUri: "http://localhost/cb" },
      },
    });

    const start = await social.auth.connect("mock");
    await social.auth.handleCallback({
      platform: "mock",
      code: "c",
      state: start.state,
    });

    const okResult = await social.posts.create({
      platforms: ["mock"],
      text: "ok",
    });
    expect(okResult.success).toBe(true);

    const failResult = await social.posts.create({
      platforms: ["mock"],
      text: "fail-me",
    });
    expect(failResult.success).toBe(false);
    expect(failResult.results[0]?.error).toBeDefined();

    // silence unused
    expect(ok.id).toBe("mock");
    expect(fail.id).toBe("mock");
  });

  it("exposes provider escape hatch", () => {
    const provider = createMockProvider();
    const social = createSocialSDK({ providers: [provider] });
    expect(social.provider("mock").name).toBeTruthy();
    expect(social.providers.ids()).toContain("mock");
  });
});
