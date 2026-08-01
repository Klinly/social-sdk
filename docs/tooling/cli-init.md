# `social-sdk init`

Scaffold an app with OAuth + publish routes. Parent: [CLI](../cli.md).

```bash
npx social-sdk init [flags]
```

Requires **Node.js 20+**. You bring your own platform credentials via `.env` after scaffolding.

---

## Flags

| Flag | Description | Default |
|------|-------------|---------|
| `--framework` | `nextjs`, `express`, `hono`, `fastify` | interactive prompt |
| `--dir` | Output directory | `.` |
| `--providers` | Comma-separated IDs | `mock,x` |
| `--typescript` | TypeScript project | `true` |
| `--no-typescript` | JavaScript project | — |
| `--skip-install` | Skip package install | `false` |

Supported provider IDs: `mock`, `x`, `bluesky`, `instagram`, `facebook`. Unknown IDs are warned and skipped.

```bash
npx social-sdk init --framework nextjs --providers mock,x,bluesky
npx social-sdk init --framework express --dir ./my-app --skip-install
```

---

## What gets scaffolded

Typical routes:

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/social/connect/:platform` | Start `auth.connect` |
| GET | `/api/social/callback/:platform` | OAuth callback |
| POST | `/api/social/publish` | `posts.create` |
| POST | `/api/social/webhooks/:platform` | **Webhook stub** only |

Also: SDK wiring (`createSocialSDK`), filesystem or example storage, `.env.example` for selected providers, README with next steps.

Webhook handlers are stubs — verify signatures and dispatch yourself — [webhooks](../guides/webhooks.md).

---

## After init

1. Copy `.env.example` → `.env`
2. Set BYO credentials (`X_CLIENT_ID`, …)
3. Run the app’s `dev` script
4. Open a connect URL for `mock` or a real provider
5. Optionally `npx social-sdk doctor` with `devtools: true` in the generated client

---

## Related

- [cli-doctor](./cli-doctor.md)
- [Quickstart](../quickstart.md)
- [Installation](../installation.md)
- [oauth-connect](../core/oauth-connect.md)
