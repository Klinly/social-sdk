# social-sdk Next.js example

Minimal [Next.js App Router](https://nextjs.org/docs/app) example with OAuth and publish API routes using the **mock provider**.

Uses `workspace:*` dependencies from the monorepo. Outside the monorepo, pin published versions instead.

## Quick start

From the monorepo root:

```bash
pnpm install
pnpm --filter social-sdk-example-nextjs dev
```

Or from this directory:

```bash
cp .env.example .env.local
pnpm dev
```

App runs at `http://localhost:3000`.

## Routes

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/auth/[platform]` | Start OAuth (redirects to provider) |
| `GET` | `/api/auth/callback/[platform]` | OAuth callback |
| `POST` | `/api/publish` | Publish a post |

## Connect an account

```
http://localhost:3000/api/auth/mock
```

## Publish

```bash
curl -X POST http://localhost:3000/api/publish \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello from Next.js + social-sdk!"}'
```

## Project layout

```
app/api/auth/[platform]/route.ts          # connect
app/api/auth/callback/[platform]/route.ts # callback
app/api/publish/route.ts                  # publish
lib/social.ts                             # createSocialSDK instance
```

## Docs

- [Quickstart](../../docs/quickstart.md)
- [OAuth](../../docs/oauth.md)
- [CLI](../../docs/cli.md) — `npx social-sdk init --framework nextjs`
