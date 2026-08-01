import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createSession,
  createSessionContext,
  refreshSession,
  sessionToTokenSet,
  DEFAULT_BLUESKY_SERVICE,
} from "../src/session.js";

const mockSession = {
  did: "did:plc:test123",
  handle: "user.bsky.social",
  accessJwt: "header.eyJleHAiOjIwMDAwMDAwMDB9.signature",
  refreshJwt: "refresh.header.signature",
};

function mockFetchResponse(data: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json" }),
    text: async () => JSON.stringify(data),
  });
}

describe("session", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetchResponse(mockSession));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("createSession posts identifier and password to createSession XRPC", async () => {
    const ctx = createSessionContext();
    const session = await createSession(ctx, {
      identifier: "user.bsky.social",
      password: "app-password",
    });

    expect(session).toEqual(mockSession);
    expect(fetch).toHaveBeenCalledWith(
      `${DEFAULT_BLUESKY_SERVICE}/xrpc/com.atproto.server.createSession`,
      expect.objectContaining({
        method: "POST",
      }),
    );

    const call = vi.mocked(fetch).mock.calls[0];
    const body = call?.[1]?.body as string;
    expect(JSON.parse(body)).toEqual({
      identifier: "user.bsky.social",
      password: "app-password",
    });
  });

  it("refreshSession sends bearer access JWT", async () => {
    const refreshed = {
      ...mockSession,
      accessJwt: "new.access.jwt",
      refreshJwt: "new.refresh.jwt",
    };
    vi.stubGlobal("fetch", mockFetchResponse(refreshed));

    const ctx = createSessionContext();
    const session = await refreshSession(ctx, mockSession.accessJwt);

    expect(session.accessJwt).toBe("new.access.jwt");
    expect(fetch).toHaveBeenCalledWith(
      `${DEFAULT_BLUESKY_SERVICE}/xrpc/com.atproto.server.refreshSession`,
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: `Bearer ${mockSession.accessJwt}`,
        }),
      }),
    );
  });

  it("sessionToTokenSet stores did, handle, and JWTs in metadata", () => {
    const tokens = sessionToTokenSet(mockSession);

    expect(tokens.accessToken).toBe(mockSession.accessJwt);
    expect(tokens.refreshToken).toBe(mockSession.refreshJwt);
    expect(tokens.tokenType).toBe("session");
    expect(tokens.metadata).toEqual({
      did: mockSession.did,
      handle: mockSession.handle,
      accessJwt: mockSession.accessJwt,
      refreshJwt: mockSession.refreshJwt,
    });
    expect(tokens.expiresAt).toBe(2000000000000);
  });

  it("uses custom service URL", async () => {
    const ctx = createSessionContext({ service: "https://custom.example" });
    await createSession(ctx, { identifier: "a", password: "b" });

    expect(fetch).toHaveBeenCalledWith(
      "https://custom.example/xrpc/com.atproto.server.createSession",
      expect.any(Object),
    );
  });
});
