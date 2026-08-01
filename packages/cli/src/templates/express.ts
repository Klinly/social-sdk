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

export function expressScaffold(ctx: ScaffoldContext): ScaffoldFile[] {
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
      content: `import { Router } from "express";
import type { PlatformId } from "@social-sdk/core";
import { social } from "../lib/social-sdk.js";

export const socialRouter = Router();

/** Start OAuth connect — redirects to the provider authorization URL. */
socialRouter.get("/connect/:platform", async (req, res, next) => {
  try {
    const platform = req.params.platform as PlatformId;
    const result = await social.auth.connect(platform);
    res.redirect(result.authorizationUrl);
  } catch (error) {
    next(error);
  }
});

/** OAuth callback — exchanges code for tokens and stores the account. */
socialRouter.get("/callback/:platform", async (req, res, next) => {
  try {
    const platform = req.params.platform as PlatformId;
    const code = req.query.code as string | undefined;
    const state = req.query.state as string | undefined;

    if (!code || !state) {
      res.status(400).json({ error: "Missing code or state query parameters" });
      return;
    }

    const account = await social.auth.handleCallback({ platform, code, state });
    // Never return raw tokens to HTTP clients.
    res.json({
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
  } catch (error) {
    next(error);
  }
});

/** Publish a post to a connected account. */
socialRouter.post("/publish", async (req, res, next) => {
  try {
    const { platform, text, accountId } = req.body ?? {};
    if (!platform || !text) {
      res.status(400).json({ error: "platform and text are required" });
      return;
    }

    const result = await social.posts.create({
      platform,
      accountId,
      content: { text },
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

/** Webhook receiver stub — add signature verification per provider. */
socialRouter.post("/webhooks/:platform", async (req, res) => {
  const platform = req.params.platform as PlatformId;
  console.log(\`[webhook:\${platform}] received\`);
  res.json({ received: true, platform });
});
`,
    },
    {
      path: "src/server.ts",
      content: `import express from "express";
import { socialRouter } from "./routes/social.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());
app.use("/api/social", socialRouter);

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(err);
    res.status(500).json({ error: err.message });
  },
);

app.listen(port, () => {
  console.log(\`social-sdk app listening on http://localhost:\${port}\`);
});
`,
    },
    { path: "tests/social.test.ts", content: basicTestFile(ctx) },
  ];
}
