# social-sdk documentation

Developer documentation for **social-sdk** — a TypeScript SDK for OAuth and multi-platform publishing. You bring your own platform credentials; the SDK talks to official provider APIs directly. There is no hosted proxy.

| | |
|---|---|
| **Runtime** | Node.js 20+, ESM |
| **Language** | TypeScript |
| **Package manager** | pnpm (monorepo) |
| **Providers** | mock, x, bluesky, instagram, facebook |

---

## Learning path

Follow this order if you are new:

1. [Introduction](./introduction.md) — what the SDK is and is not
2. [Installation](./installation.md) — packages, ESM, env vars
3. [Quickstart](./quickstart.md) — connect and publish with the mock provider
4. [Client](./client.md) — `createSocialSDK` config and API surface
5. [OAuth](./oauth.md) — connect, callback, storage, reconnect
6. [Publishing](./publishing.md) — create, delete, media, overrides
7. [CLI](./cli.md) — init, doctor, inspect, health

Then deepen with storage, capabilities, errors, CLI, and per-provider guides.

---

## Guides

| Guide | Description |
|-------|-------------|
| [Introduction](./introduction.md) | Mental model, scope, when to use |
| [Installation](./installation.md) | Packages, tree-shaking, credentials |
| [Quickstart](./quickstart.md) | End-to-end mock → real provider |
| [Client](./client.md) | `createSocialSDK` reference |
| [OAuth](./oauth.md) | Full auth lifecycle |
| [Publishing](./publishing.md) | Posts create/delete |
| [Storage](./storage.md) | Token and session adapters |
| [Capabilities](./capabilities.md) | Runtime platform limits |
| [Errors](./errors.md) | `SocialError` and codes |
| [CLI](./cli.md) | Scaffold, doctor, inspect, health |
| [Mock provider](./mock-provider.md) | Local testing and scenarios |
| [Architecture](./architecture.md) | Monorepo and provider contract |
| [Platform differences](./platform-differences.md) | Comparison matrix |
| [Troubleshooting](./troubleshooting.md) | Common issues |
| [Ask](./ask.md) | Community Ask board |

## Core deep dives (`docs/core/`)

Parent guides: [Client](./client.md) · [OAuth](./oauth.md) · [Publishing](./publishing.md) · [Storage](./storage.md) · [Errors](./errors.md)

| Page | Description |
|------|-------------|
| [Client config](./core/client-config.md) | Full `SocialSDKConfig` fields and examples |
| [Client API](./core/client-api.md) | Every method: `auth.*`, `posts.*`, capabilities, providers |
| [OAuth connect](./core/oauth-connect.md) | `connect()` options, PKCE, redirect |
| [OAuth callback](./core/oauth-callback.md) | `handleCallback`, state validation, `ConnectedAccount` |
| [OAuth tokens](./core/oauth-tokens.md) | refresh, validate, disconnect, reconnect, expiry |
| [OAuth multi-account](./core/oauth-multi-account.md) | list/get, `organizationId`, account types |
| [Publishing create](./core/publishing-create.md) | `posts.create` input/output, parallel, partial success |
| [Publishing media](./core/publishing-media.md) | `MediaItem`, uploads, IG/FB URLs, X chunked |
| [Publishing overrides](./core/publishing-overrides.md) | Per-platform overrides and `extra` |
| [Publishing idempotency](./core/publishing-idempotency.md) | `idempotencyKey`, `correlationId`, timeouts |
| [Publishing delete](./core/publishing-delete.md) | `posts.delete` |
| [Storage adapters](./core/storage-adapters.md) | Memory + filesystem adapters, interfaces |
| [Storage production](./core/storage-production.md) | Implementing Postgres/Redis `TokenStorage` |
| [Error codes](./core/errors-codes.md) | Every `ErrorCode` with meaning |
| [Error handling](./core/errors-handling.md) | Throw vs results, `isSocialError`, retries |

---

## Tooling deep dives (`docs/tooling/`)

Parent guide: [CLI](./cli.md)

| Page | Description |
|------|-------------|
| [CLI init](./tooling/cli-init.md) | `social-sdk init` flags and scaffolds |
| [CLI doctor & friends](./tooling/cli-doctor.md) | doctor, inspect, health, replay, capabilities, mock, providers |

---

## Providers

| Provider | Guide |
|----------|-------|
| [Overview](./providers/overview.md) | How providers plug in |
| [X](./providers/x.md) | OAuth 2.0 PKCE, tweets, media |
| [Bluesky](./providers/bluesky.md) | App password / session auth |
| [Instagram](./providers/instagram.md) | Meta Graph, business + media URLs |
| [Facebook](./providers/facebook.md) | Page posts and photos |

---

## What this SDK does

- Unified `auth.*` and `posts.*` APIs across providers
- Capability discovery before you build UI
- Structured errors (`SocialError`) with retry hints
- Pluggable token/session storage
- Local CLI (`devtools: true` + `social-sdk doctor`)
- Mock provider and failure scenarios for tests

## What this SDK does not do

- Host credentials or proxy traffic to platforms
- Provide production analytics or webhook product APIs (flags/mocks only today)
- Offer a multi-post threading API (capability flags exist; no thread helper yet)

For product inventory and gaps, see [FEATURES.md](../FEATURES.md) in the repo root.
