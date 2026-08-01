import { describe, expect, it } from "vitest";
import type { SocialProvider } from "../packages/types/src/index.js";
import { createXProvider } from "../providers/x/src/index.js";
import { createBlueskyProvider } from "../providers/bluesky/src/index.js";
import { createInstagramProvider } from "../providers/instagram/src/index.js";
import { createFacebookProvider } from "../providers/facebook/src/index.js";
import { createMockProvider } from "../packages/mock-provider/src/index.js";

const factories: Array<() => SocialProvider> = [
  () => createXProvider(),
  () => createBlueskyProvider(),
  () => createInstagramProvider(),
  () => createFacebookProvider(),
  () => createMockProvider({ seed: "contract" }),
];

describe("provider contract", () => {
  for (const factory of factories) {
    const provider = factory();

    it(`${provider.id} exposes SocialProvider surface`, async () => {
      expect(provider.id).toBeTruthy();
      expect(provider.name).toBeTruthy();
      expect(typeof provider.oauth.start).toBe("function");
      expect(typeof provider.oauth.callback).toBe("function");
      expect(typeof provider.oauth.refresh).toBe("function");
      expect(typeof provider.oauth.disconnect).toBe("function");
      expect(typeof provider.oauth.validate).toBe("function");
      expect(typeof provider.publish).toBe("function");
      expect(typeof provider.delete).toBe("function");
      expect(typeof provider.upload).toBe("function");
      expect(typeof provider.capabilities).toBe("function");

      const caps = await provider.capabilities();
      expect(caps.platform).toBe(provider.id);
      expect(typeof caps.posts.maxCharacters).toBe("number");
      expect(Array.isArray(caps.permissions)).toBe(true);
      expect(caps.posts.maxCharacters).toBeGreaterThan(0);
    });
  }
});
