import type { ScaffoldContext } from "./shared.js";
import {
  basicTestFile,
  envExample,
  readme,
  schemaSql,
  scaffoldPackageJson,
  scaffoldTsConfig,
  socialSdkLibFile,
  storageLibFile,
  vitestConfig,
} from "./shared.js";
import type { ScaffoldFile } from "../utils/fs.js";

export function honoScaffold(ctx: ScaffoldContext): ScaffoldFile[] {
  return [
    { path: "package.json", content: scaffoldPackageJson(ctx) },
    { path: "tsconfig.json", content: scaffoldTsConfig(ctx) },
    { path: "vitest.config.ts", content: vitestConfig() },
    { path: ".env.example", content: envExample(ctx) },
    { path: "README.md", content: readme(ctx) },
    { path: "db/schema.sql", content: schemaSql() },
    { path: "src/lib/social-sdk.ts", content: socialSdkLibFile(ctx) },
    { path: "src/lib/storage.ts", content: storageLibFile() },
    {
      path: "src/routes/social.ts",
      content: `import { Hono } from "hono";
import type { PlatformId } from "@social-sdk/core";
import { social } from "../lib/social-sdk.js";

export const socialRoutes = new Hono();

/** Start OAuth connect — redirects to the provider authorization URL. */
socialRoutes.get("/connect/:platform", async (c) => {
  const platform = c.req.param("platform") as PlatformId;
  const result = await social.auth.connect(platform);
  return c.redirect(result.authorizationUrl);
});

/** OAuth callback — exchanges code for tokens and stores the account. */
socialRoutes.get("/callback/:platform", async (c) => {
  const platform = c.req.param("platform") as PlatformId;
  const code = c.req.query("code");
  const state = c.req.query("state");

  if (!code || !state) {
    return c.json({ error: "Missing code or state query parameters" }, 400);
  }

  const account = await social.auth.handleCallback({ platform, code, state });
  // Never return raw tokens to HTTP clients.
  return c.json({
    connected: true,
    account: {
      id: account.id,
      platform: account.platform,
      displayName: account.displayName,
      username: account.username,
      accountType: account.accountType,
      organizationId: account.organizationId,
    },
  });
});

/** Publish a post to a connected account. */
socialRoutes.post("/publish", async (c) => {
  const body = await c.req.json<{ platform?: PlatformId; text?: string; accountId?: string }>();
  if (!body.platform || !body.text) {
    return c.json({ error: "platform and text are required" }, 400);
  }

  const result = await social.posts.create({
    platform: body.platform,
    accountId: body.accountId,
    content: { text: body.text },
  });
  return c.json(result);
});

/** Webhook receiver stub — add signature verification per provider. */
socialRoutes.post("/webhooks/:platform", async (c) => {
  const platform = c.req.param("platform") as PlatformId;
  await c.req.json().catch(() => ({}));
  console.log(\`[webhook:\${platform}] received\`);
  return c.json({ received: true, platform });
});
`,
    },
    {
      path: "src/index.ts",
      content: `import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { socialRoutes } from "./routes/social.js";

const app = new Hono();

app.get("/health", (c) => c.json({ ok: true }));
app.route("/api/social", socialRoutes);

const port = Number(process.env.PORT ?? 3000);

serve({ fetch: app.fetch, port }, () => {
  console.log(\`social-sdk app listening on http://localhost:\${port}\`);
});
`,
    },
    { path: "tests/social.test.ts", content: basicTestFile(ctx) },
  ];
}
