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

export function fastifyScaffold(ctx: ScaffoldContext): ScaffoldFile[] {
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
      content: `import type { FastifyInstance } from "fastify";
import type { PlatformId } from "@social-sdk/core";
import { social } from "../lib/social-sdk.js";

export async function registerSocialRoutes(app: FastifyInstance) {
  /** Start OAuth connect — redirects to the provider authorization URL. */
  app.get<{ Params: { platform: string } }>(
    "/api/social/connect/:platform",
    async (request, reply) => {
      const platform = request.params.platform as PlatformId;
      const result = await social.auth.connect(platform);
      return reply.redirect(result.authorizationUrl);
    },
  );

  /** OAuth callback — exchanges code for tokens and stores the account. */
  app.get<{
    Params: { platform: string };
    Querystring: { code?: string; state?: string };
  }>("/api/social/callback/:platform", async (request, reply) => {
    const platform = request.params.platform as PlatformId;
    const { code, state } = request.query;

    if (!code || !state) {
      return reply.status(400).send({ error: "Missing code or state query parameters" });
    }

    const account = await social.auth.handleCallback({ platform, code, state });
    // Never return raw tokens to HTTP clients.
    return {
      connected: true,
      account: {
        id: account.id,
        platform: account.platform,
        displayName: account.displayName,
        username: account.username,
        accountType: account.accountType,
        organizationId: account.organizationId,
      },
    };
  });

  /** Publish a post to a connected account. */
  app.post<{
    Body: { platform?: PlatformId; text?: string; accountId?: string };
  }>("/api/social/publish", async (request, reply) => {
    const { platform, text, accountId } = request.body ?? {};
    if (!platform || !text) {
      return reply.status(400).send({ error: "platform and text are required" });
    }

    const result = await social.posts.create({
      platform,
      accountId,
      content: { text },
    });
    return result;
  });

  /** Webhook receiver stub — add signature verification per provider. */
  app.post<{ Params: { platform: string }; Body: unknown }>(
    "/api/social/webhooks/:platform",
    async (request) => {
      const platform = request.params.platform as PlatformId;
      console.log(\`[webhook:\${platform}] received\`);
      return { received: true, platform };
    },
  );
}
`,
    },
    {
      path: "src/server.ts",
      content: `import Fastify from "fastify";
import { registerSocialRoutes } from "./routes/social.js";

const app = Fastify({ logger: true });
const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";

app.get("/health", async () => ({ ok: true }));
await registerSocialRoutes(app);

try {
  await app.listen({ port, host });
  console.log(\`social-sdk app listening on http://\${host}:\${port}\`);
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
`,
    },
    { path: "tests/social.test.ts", content: basicTestFile(ctx) },
  ];
}
