import { describe, expect, it } from "vitest";
import {
  createId,
  generateCodeVerifier,
  generateCodeChallenge,
  generateState,
  timingSafeEqual,
  createError,
  createMemoryTokenStorage,
  createMemoryIdempotencyStore,
  withRetry,
  assertValid,
  createPostInputSchema,
  maskToken,
  maskDeep,
  maskHeaders,
} from "../src/index.js";

describe("crypto", () => {
  it("creates unique ids", () => {
    expect(createId("corr")).toMatch(/^corr_[a-f0-9]+$/);
    expect(createId()).not.toEqual(createId());
  });

  it("generates pkce verifier and challenge", () => {
    const verifier = generateCodeVerifier();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    const challenge = generateCodeChallenge(verifier);
    expect(challenge).not.toEqual(verifier);
    expect(challenge).not.toMatch(/[+/=]/);
  });

  it("timingSafeEqual compares safely", () => {
    expect(timingSafeEqual("abc", "abc")).toBe(true);
    expect(timingSafeEqual("abc", "abd")).toBe(false);
    expect(timingSafeEqual("abc", "ab")).toBe(false);
  });

  it("masks tokens", () => {
    expect(maskToken("abcdefghijklmnopqrstuvwxyz")).toBe("[redacted…yz]");
    expect(maskToken("short")).toBe("[redacted]");
  });

  it("maskDeep redacts JWT-like and keyed secrets", () => {
    const jwt =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signaturepad";
    expect(maskDeep({ note: jwt }).note).toMatch(/^\[redacted/);
    expect(maskDeep({ access_token: "supersecrettokenvalue" }).access_token).toMatch(
      /^\[redacted/,
    );
    expect(maskDeep({ message: "hello world" }).message).toBe("hello world");
  });

  it("maskHeaders redacts authorization", () => {
    expect(maskHeaders({ Authorization: "Bearer abcdefghijklmnop" })?.Authorization).toMatch(
      /^\[redacted/,
    );
    expect(maskHeaders({ "Content-Type": "application/json" })?.["Content-Type"]).toBe(
      "application/json",
    );
  });
});

describe("errors", () => {
  it("creates structured errors", () => {
    const err = createError({
      platform: "x",
      operation: "publish",
      code: "rate_limited",
      message: "Too many requests",
    });
    expect(err.retryable).toBe(true);
    expect(err.platform).toBe("x");
  });
});

describe("storage", () => {
  it("saves and lists accounts", async () => {
    const storage = createMemoryTokenStorage();
    await storage.save({
      id: "acc_1",
      platform: "x",
      accountType: "personal",
      displayName: "Test",
      externalId: "123",
      tokens: {
        accessToken: "tok",
        tokenType: "bearer",
      },
      connectedAt: Date.now(),
      updatedAt: Date.now(),
    });
    expect(await storage.get("acc_1")).toMatchObject({ id: "acc_1" });
    expect(await storage.getByPlatform("x")).toHaveLength(1);
    await storage.delete("acc_1");
    expect(await storage.get("acc_1")).toBeNull();
  });
});

describe("idempotency", () => {
  it("returns cached results", async () => {
    const store = createMemoryIdempotencyStore<string>();
    await store.set("k1", "result");
    const hit = await store.get("k1");
    expect(hit?.result).toBe("result");
  });
});

describe("retry", () => {
  it("retries then succeeds", async () => {
    let attempts = 0;
    const value = await withRetry(
      async () => {
        attempts++;
        if (attempts < 3) throw new Error("fail");
        return "ok";
      },
      { config: { maxRetries: 3, baseDelayMs: 1, maxDelayMs: 5, jitter: false } },
    );
    expect(value).toBe("ok");
    expect(attempts).toBe(3);
  });
});

describe("validation", () => {
  it("validates create post input", () => {
    const data = assertValid(
      createPostInputSchema,
      { platforms: ["x"], text: "hi" },
      "CreatePostInput",
    );
    expect(data.platforms).toEqual(["x"]);
  });

  it("rejects empty platforms", () => {
    expect(() =>
      assertValid(createPostInputSchema, { platforms: [] }, "CreatePostInput"),
    ).toThrow(/Invalid CreatePostInput/);
  });
});

describe("state", () => {
  it("generates state tokens", () => {
    expect(generateState().length).toBeGreaterThan(20);
  });
});
