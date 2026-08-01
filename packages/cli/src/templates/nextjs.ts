import type { ScaffoldContext } from "./shared.js";
import {
  basicTestFile,
  envExample,
  oauthCallbackHandler,
  oauthConnectHandler,
  publishHandler,
  readme,
  schemaSql,
  scaffoldPackageJson,
  scaffoldTsConfig,
  socialSdkLibFile,
  storageLibFile,
  vitestConfig,
  webhookHandler,
} from "./shared.js";
import type { ScaffoldFile } from "../utils/fs.js";

export function nextjsScaffold(ctx: ScaffoldContext): ScaffoldFile[] {
  const connect = oauthConnectHandler().replace(
    '../social-sdk.js',
    '@/lib/social-sdk.js',
  );
  const callback = oauthCallbackHandler().replace(
    '../social-sdk.js',
    '@/lib/social-sdk.js',
  );
  const publish = publishHandler().replace('../social-sdk.js', '@/lib/social-sdk.js');
  const webhook = webhookHandler();

  return [
    { path: "package.json", content: scaffoldPackageJson(ctx) },
    { path: "tsconfig.json", content: scaffoldTsConfig(ctx) },
    { path: "vitest.config.ts", content: vitestConfig() },
    { path: ".env.example", content: envExample(ctx) },
    { path: "README.md", content: readme(ctx) },
    { path: "db/schema.sql", content: schemaSql() },
    { path: "lib/social-sdk.ts", content: socialSdkLibFile(ctx) },
    { path: "lib/storage.ts", content: storageLibFile() },
    {
      path: "lib/handlers/connect.ts",
      content: connect.replace(
        'from "../social-sdk.js"',
        'from "@/lib/social-sdk.js"',
      ),
    },
    {
      path: "lib/handlers/callback.ts",
      content: callback.replace(
        'from "../social-sdk.js"',
        'from "@/lib/social-sdk.js"',
      ),
    },
    {
      path: "lib/handlers/publish.ts",
      content: publish.replace(
        'from "../social-sdk.js"',
        'from "@/lib/social-sdk.js"',
      ),
    },
    { path: "lib/handlers/webhook.ts", content: webhook },
    {
      path: "app/api/social/connect/[platform]/route.ts",
      content: `import { NextResponse } from "next/server";
import type { PlatformId } from "@social-sdk/core";
import { handleConnect } from "@/lib/handlers/connect";

export async function GET(
  _request: Request,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform } = await context.params;
  const result = await handleConnect(platform as PlatformId);
  return NextResponse.redirect(result.authorizationUrl);
}
`,
    },
    {
      path: "app/api/social/callback/[platform]/route.ts",
      content: `import { NextResponse } from "next/server";
import type { PlatformId } from "@social-sdk/core";
import { handleCallback } from "@/lib/handlers/callback";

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

  const account = await handleCallback(platform as PlatformId, code, state);
  return NextResponse.json({ connected: true, account });
}
`,
    },
    {
      path: "app/api/social/publish/route.ts",
      content: `import { NextResponse } from "next/server";
import { handlePublish } from "@/lib/handlers/publish";

export async function POST(request: Request) {
  const body = await request.json();
  if (!body?.platform || !body?.text) {
    return NextResponse.json(
      { error: "platform and text are required" },
      { status: 400 },
    );
  }

  const result = await handlePublish(body);
  return NextResponse.json(result);
}
`,
    },
    {
      path: "app/api/social/webhooks/[platform]/route.ts",
      content: `import { NextResponse } from "next/server";
import type { PlatformId } from "@social-sdk/core";
import { handleWebhook } from "@/lib/handlers/webhook";

export async function POST(
  request: Request,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform } = await context.params;
  const body = await request.json().catch(() => ({}));
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });

  const result = await handleWebhook({
    platform: platform as PlatformId,
    body,
    headers,
  });

  return NextResponse.json(result);
}
`,
    },
    { path: "tests/social.test.ts", content: basicTestFile(ctx) },
    {
      path: "next.config.ts",
      content: `import type { NextConfig } from "next";

const nextConfig: NextConfig = {};

export default nextConfig;
`,
    },
  ];
}
