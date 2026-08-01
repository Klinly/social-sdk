import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { access } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { runInit } from "../src/commands/init.js";

async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

describe("social-sdk init", () => {
  it("scaffolds express integration with expected files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "social-sdk-init-"));

    try {
      await runInit({
        framework: "express",
        dir,
        providers: "mock,x",
        skipInstall: true,
      });

      expect(await pathExists(join(dir, "package.json"))).toBe(true);
      expect(await pathExists(join(dir, ".env.example"))).toBe(true);
      expect(await pathExists(join(dir, "README.md"))).toBe(true);
      expect(await pathExists(join(dir, "db/schema.sql"))).toBe(true);
      expect(await pathExists(join(dir, "src/lib/social-sdk.ts"))).toBe(true);
      expect(await pathExists(join(dir, "src/lib/storage.ts"))).toBe(true);
      expect(await pathExists(join(dir, "src/routes/social.ts"))).toBe(true);
      expect(await pathExists(join(dir, "src/server.ts"))).toBe(true);
      expect(await pathExists(join(dir, "tests/social.test.ts"))).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("scaffolds nextjs integration with OAuth and webhook routes", async () => {
    const dir = await mkdtemp(join(tmpdir(), "social-sdk-init-"));

    try {
      await runInit({
        framework: "nextjs",
        dir,
        providers: "mock",
        skipInstall: true,
      });

      expect(await pathExists(join(dir, "lib/social-sdk.ts"))).toBe(true);
      expect(
        await pathExists(join(dir, "app/api/social/connect/[platform]/route.ts")),
      ).toBe(true);
      expect(
        await pathExists(join(dir, "app/api/social/callback/[platform]/route.ts")),
      ).toBe(true);
      expect(await pathExists(join(dir, "app/api/social/publish/route.ts"))).toBe(true);
      expect(
        await pathExists(join(dir, "app/api/social/webhooks/[platform]/route.ts")),
      ).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("scaffolds hono and fastify integrations", async () => {
    for (const framework of ["hono", "fastify"] as const) {
      const dir = await mkdtemp(join(tmpdir(), "social-sdk-init-"));

      try {
        await runInit({
          framework,
          dir,
          providers: "mock,x",
          skipInstall: true,
        });

        expect(await pathExists(join(dir, "src/lib/social-sdk.ts"))).toBe(true);
        expect(await pathExists(join(dir, "src/routes/social.ts"))).toBe(true);
        expect(await pathExists(join(dir, "tests/social.test.ts"))).toBe(true);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    }
  });
});
