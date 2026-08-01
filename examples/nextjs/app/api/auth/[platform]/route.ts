import { NextResponse } from "next/server";
import type { PlatformId } from "@social-sdk/core";
import { social } from "@/lib/social";

export async function GET(
  _request: Request,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform } = await context.params;
  const result = await social.auth.connect(platform as PlatformId);
  return NextResponse.redirect(result.authorizationUrl);
}
