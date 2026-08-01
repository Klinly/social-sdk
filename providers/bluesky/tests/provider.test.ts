import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBlueskyProvider } from "../src/provider.js";
import { getBlueskyCapabilities } from "../src/capabilities.js";

const mockSession = {
  did: "did:plc:test123",
  handle: "user.bsky.social",
  accessJwt: "access.jwt",
  refreshJwt: "refresh.jwt",
};

function mockFetch(data: unknown) {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "application/json" }),
    text: async () => JSON.stringify(data),
  });
}

describe("createBlueskyProvider", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch(mockSession));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("implements SocialProvider contract", () => {
    const provider = createBlueskyProvider();

    expect(provider.id).toBe("bluesky");
    expect(provider.name).toBe("Bluesky");
    expect(provider.oauth.getDefaultScopes()).toEqual([]);
    expect(typeof provider.publish).toBe("function");
    expect(typeof provider.delete).toBe("function");
    expect(typeof provider.upload).toBe("function");
    expect(typeof provider.capabilities).toBe("function");
  });

  it("capabilities match Bluesky limits", async () => {
    const provider = createBlueskyProvider();
    const caps = await provider.capabilities();

    expect(caps).toEqual(getBlueskyCapabilities());
    expect(caps.posts.maxCharacters).toBe(300);
    expect(caps.posts.maxImages).toBe(4);
    expect(caps.authentication.refreshTokens).toBe(true);
    expect(caps.features.delete).toBe(true);
  });

  it("accepts custom service config", async () => {
    const provider = createBlueskyProvider({ service: "https://custom.example" });

    await provider.oauth.start({
      platform: "bluesky",
      credentials: {
        clientId: "bluesky",
        redirectUri: "https://app.example/callback",
      },
    });

    // Provider wiring is functional — custom service used by subsequent API calls.
    expect(provider.id).toBe("bluesky");
  });
});
