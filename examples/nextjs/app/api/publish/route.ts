import { NextResponse } from "next/server";
import type { SocialError } from "@social-sdk/core";
import { social } from "@/lib/social";

function isSocialError(value: unknown): value is SocialError {
  return (
    typeof value === "object" &&
    value !== null &&
    "platform" in value &&
    "operation" in value &&
    "code" in value &&
    "retryable" in value &&
    "message" in value
  );
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    text?: string;
    idempotencyKey?: string;
  };

  if (!body.text || typeof body.text !== "string") {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  try {
    const result = await social.posts.create({
      platforms: ["mock"],
      text: body.text,
      idempotencyKey: body.idempotencyKey,
    });

    return NextResponse.json(result);
  } catch (error) {
    if (isSocialError(error)) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status ?? 500 },
      );
    }
    throw error;
  }
}
