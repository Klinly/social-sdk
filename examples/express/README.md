# social-sdk Express example

Minimal Express server demonstrating OAuth connect/callback and publish with the **mock provider**. No external API keys required.

This example lives in the social-sdk monorepo and uses `workspace:*` dependencies. When copying outside the monorepo, replace those with published npm versions (e.g. `"@social-sdk/core": "^0.1.0"`).

## Quick start

From the monorepo root:

```bash
pnpm install
pnpm --filter social-sdk-example-express dev
```

Or from this directory (after `pnpm install` at repo root):

```bash
cp .env.example .env
pnpm dev
```

Server runs at `http://localhost:3000`.

## Routes

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `GET` | `/api/auth/:platform` | Start OAuth (redirects to provider) |
| `GET` | `/api/auth/callback/:platform` | OAuth callback |
| `POST` | `/api/publish` | Publish a post |

## Connect an account

Open in your browser:

```
http://localhost:3000/api/auth/mock
```

Complete the mock OAuth redirect. The callback returns JSON with the connected account.

## Publish

```bash
curl -X POST http://localhost:3000/api/publish \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello from Express + social-sdk!"}'
```

## Environment

See `.env.example`. Defaults work for local mock development.

## Docs

- [Quickstart](../../docs/quickstart.md)
- [OAuth](../../docs/oauth.md)
- [Mock provider](../../docs/mock-provider.md)
