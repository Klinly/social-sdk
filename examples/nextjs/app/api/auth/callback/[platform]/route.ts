import { NextResponse } from "next/server";
import type { PlatformId } from "@social-sdk/core";
import { social } from "@/lib/social";

export async function GET(
  request: Request,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform } = await context.params;
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  if (!code || !state) {
    return NextResponse.json(
      { error: "Missing code or state query parameters" },
      { status: 400 },
    );
  }

  try {
    const account = await social.auth.handleCallback({
      platform: platform as PlatformId,
      code,
      state,
    });

    return NextResponse.json({
      connected: true,
      account: {
        id: account.id,
        platform: account.platform,
        displayName: account.displayName,
        username: account.username,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "OAuth callback failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
