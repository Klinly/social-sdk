import { NextResponse } from "next/server";
import {
  checkAskRateLimit,
  createQuestion,
  listQuestions,
} from "@/lib/ask";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientKey(request: Request): string {
  // Prefer platform-set client IPs (harder to spoof than raw X-Forwarded-For).
  const vercel = request.headers.get("x-vercel-forwarded-for");
  if (vercel) return vercel.split(",")[0]?.trim() || "unknown";

  const cf = request.headers.get("cf-connecting-ip");
  if (cf) return cf.trim() || "unknown";

  // Trust X-Forwarded-For only behind a known proxy / Vercel.
  if (process.env.VERCEL || process.env.TRUST_PROXY === "1") {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  }

  return request.headers.get("x-real-ip") || "unknown";
}

/** Block cross-site POST spam when Origin/Referer is present and mismatched. */
function isSameOrigin(request: Request): boolean {
  const url = new URL(request.url);
  const expected = url.origin;

  const origin = request.headers.get("origin");
  if (origin) {
    return origin === expected;
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin === expected;
    } catch {
      return false;
    }
  }

  // No Origin/Referer (non-browser clients) — allow; rate limit still applies.
  return true;
}

export async function GET() {
  return NextResponse.json({ questions: listQuestions() });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 },
    );
  }

  if (!checkAskRateLimit(clientKey(request))) {
    return NextResponse.json(
      { error: "Too many questions. Try again in a minute." },
      { status: 429 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!payload || typeof payload !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const result = createQuestion({
    name: typeof body.name === "string" ? body.name : undefined,
    title: typeof body.title === "string" ? body.title : undefined,
    body: typeof body.body === "string" ? body.body : undefined,
    provider: typeof body.provider === "string" ? body.provider : undefined,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status ?? 400 },
    );
  }

  return NextResponse.json({ question: result.question }, { status: 201 });
}
