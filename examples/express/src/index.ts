import express from "express";
import type { PlatformId } from "@social-sdk/core";
import { social } from "./social.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

/** Start OAuth — redirects to the provider authorization URL. */
app.get("/api/auth/:platform", async (req, res, next) => {
  try {
    const platform = req.params.platform as PlatformId;
    const { authorizationUrl } = await social.auth.connect(platform);
    res.redirect(authorizationUrl);
  } catch (error) {
    next(error);
  }
});

/** OAuth callback — exchanges code for tokens. */
app.get("/api/auth/callback/:platform", async (req, res, next) => {
  try {
    const platform = req.params.platform as PlatformId;
    const code = req.query.code as string | undefined;
    const state = req.query.state as string | undefined;

    if (!code || !state) {
      res.status(400).json({ error: "Missing code or state query parameters" });
      return;
    }

    const account = await social.auth.handleCallback({ platform, code, state });
    res.json({
      connected: true,
      account: {
        id: account.id,
        platform: account.platform,
        displayName: account.displayName,
        username: account.username,
      },
    });
  } catch (error) {
    next(error);
  }
});

/** Publish to connected mock account. */
app.post("/api/publish", async (req, res, next) => {
  try {
    const { text, idempotencyKey } = req.body ?? {};

    if (!text || typeof text !== "string") {
      res.status(400).json({ error: "text is required" });
      return;
    }

    const result = await social.posts.create({
      platforms: ["mock"],
      text,
      idempotencyKey,
    });

    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(err);
    const message = err instanceof Error ? err.message : "Internal server error";
    res.status(500).json({ error: message });
  },
);

app.listen(port, () => {
  console.log(`social-sdk Express example listening on http://localhost:${port}`);
  console.log(`Connect: http://localhost:${port}/api/auth/mock`);
});
