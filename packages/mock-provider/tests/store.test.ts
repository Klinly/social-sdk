import { describe, expect, it } from "vitest";
import { createSeededId, createSeededRandom, hashSeed } from "../src/prng.js";
import { createMockStore } from "../src/store.js";

describe("seeded PRNG", () => {
  it("hashSeed is stable for the same string", () => {
    expect(hashSeed("ci-run")).toBe(hashSeed("ci-run"));
    expect(hashSeed("ci-run")).not.toBe(hashSeed("other"));
  });

  it("createSeededRandom produces repeatable sequences", () => {
    const a = createSeededRandom(12345);
    const b = createSeededRandom(12345);
    const seqA = Array.from({ length: 5 }, () => a());
    const seqB = Array.from({ length: 5 }, () => b());
    expect(seqA).toEqual(seqB);
  });

  it("createSeededId is deterministic with seeded random", () => {
    const random = createSeededRandom("test-seed");
    expect(createSeededId(random, "post")).toBe(createSeededId(createSeededRandom("test-seed"), "post"));
  });
});

describe("createMockStore", () => {
  it("generates deterministic IDs when seed is provided", () => {
    const a = createMockStore({ seed: 999 });
    const b = createMockStore({ seed: 999 });
    expect(a.nextId("x")).toBe(b.nextId("x"));
    expect(a.isDeterministic()).toBe(true);
  });

  it("generates unique IDs without seed", () => {
    const store = createMockStore();
    const id1 = store.nextId("a");
    const id2 = store.nextId("a");
    expect(id1).not.toBe(id2);
    expect(store.isDeterministic()).toBe(false);
  });

  it("bumps analytics counters", async () => {
    const store = createMockStore({ seed: 1 });
    await store.setAnalytics({
      postId: "p1",
      impressions: 10,
      likes: 0,
      comments: 0,
      shares: 0,
      clicks: 0,
      recordedAt: Date.now(),
    });

    const updated = await store.bumpAnalytics("p1", "likes");
    expect(updated.likes).toBe(1);
  });
});
