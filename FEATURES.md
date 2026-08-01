# social-sdk — Feature Catalog

Complete inventory of features shipped so far in **social-sdk** (“The Stripe of Social APIs”) — a unified, open-source TypeScript SDK for OAuth and multi-platform publishing. Bring your own credentials; the SDK talks to official platform APIs only (no hosted proxy).

| | |
|---|---|
| **Version** | `0.1.0` (V1 developer experience) |
| **License** | MIT |
| **Runtime** | Node.js 20+, ESM |
| **Monorepo** | pnpm workspaces |
| **Stack** | TypeScript 5.7, Zod, Vitest, tsup (CJS + ESM), Next.js 15 (marketing site) |

> **Focus:** unified OAuth + publishing with mock provider, filesystem `devtools` logging, and CLI diagnostics (`doctor`, `inspect`, `health`). See [docs/cli.md](./docs/cli.md).

---

## Table of contents

1. [Core client](#1-core-client)
2. [Authentication](#2-authentication)
3. [Publishing](#3-publishing)
4. [Capability discovery](#4-capability-discovery)
5. [Providers](#5-providers)
6. [Errors & resilience](#6-errors--resilience)
7. [Storage & sessions](#7-storage--sessions)
8. [Mock provider](#8-mock-provider)
9. [CLI](#9-cli)
10. [Examples & scaffolds](#10-examples--scaffolds)
11. [Marketing site & docs](#11-marketing-site--docs)
12. [Packages](#12-packages)
13. [Environment variables](#13-environment-variables)
14. [Capability matrix](#14-capability-matrix)
15. [Not yet implemented](#15-not-yet-implemented)
16. [Related docs](#16-related-docs)

---

## 1. Core client

`createSocialSDK(config)` (also exported as `SocialSDK`) is the single entry point.

```typescript
const social = createSocialSDK({
  providers: [...],
  storage,           // TokenStorage
  sessionStore,      // OAuthSessionStore
  credentials,       // per-platform client id/secret/redirect
  organizationId,    // optional multi-tenant default
  logger / logLevel / debug / verbose,
  retry,
  defaultTimeoutMs,
});
```

### Surface

| API | What it does |
|-----|----------------|
| `social.auth.*` | Connect, callback, refresh, disconnect, validate, list, get, reconnect |
| `social.posts.create` | Publish to one or many platforms in parallel |
| `social.posts.delete` | Delete a post for a platform/account |
| `social.capabilities(accountOrPlatform)` | Runtime limits and feature flags |
| `social.providers` | Registry: `ids()`, `get()`, `has()` |
| `social.provider(platform)` | Escape hatch to the raw `SocialProvider` |

Provider quirks stay inside provider packages; apps use stable types and structured errors.

---

## 2. Authentication

Unified OAuth lifecycle across providers that support browser OAuth, plus Bluesky’s app-password / session flow.

### Auth methods

| Method | Description |
|--------|-------------|
| `auth.connect(platform, options?)` | Start OAuth (scopes, account type, org, custom state); returns `authorizationUrl` + `state` |
| `auth.handleCallback({ platform, code, state })` | Validate session/state, exchange code, persist `ConnectedAccount` |
| `auth.validate(accountId)` | Soft-refresh when expired if a refresh token exists |
| `auth.refresh(accountId)` | Explicit token refresh |
| `auth.reconnect(accountId)` | New connect using the same account type / org |
| `auth.disconnect(accountId)` | Provider cleanup + remove from storage |
| `auth.list(organizationId?)` | List connected accounts (org-scoped) |
| `auth.get(accountId)` | Fetch one connected account |

### Flow (standard OAuth)

1. App calls `connect` → SDK builds authorize URL (PKCE where supported) and stores a pending session (`state` + `codeVerifier`).
2. User authorizes at the provider.
3. Provider redirects with `code` + `state`.
4. App calls `handleCallback` → tokens exchanged → `ConnectedAccount` saved.

### Bluesky auth

- **App-password redirect flow:** `connect` sends the user to the app redirect with `flow=app_password`; callback expects a base64url JSON payload `{ identifier, appPassword }` as `code`, then creates an AT Proto session.
- **Direct login:** `loginWithAppPassword({ identifier, appPassword })` for trusted servers (no browser OAuth).
- Session JWTs stored as tokens; refresh via AT Proto refresh.

### Multi-tenancy

- Optional `organizationId` on SDK config and on `connect`.
- `list(organizationId)` filters accounts by org.

---

## 3. Publishing

One API for every connected provider.

### `posts.create`

```typescript
await social.posts.create({
  platforms: ["x", "bluesky"],
  text: "Hello world",
  media: [...],          // optional shared media
  link: "https://...",   // optional
  overrides: {
    x: { text: "Shorter for X" },
    bluesky: { extra: { /* provider-specific */ } },
  },
  idempotencyKey: "order-123",
  timeoutMs: 30_000,
});
```

| Capability | Details |
|------------|---------|
| **Multi-platform** | Parallel publish via `Promise.all` |
| **Shared payload** | Shared `text` / `media` / `link` |
| **Per-platform overrides** | `text`, `media`, `link`, `extra` |
| **Partial success** | One platform failing does not abort others; overall `success` is all-or-nothing |
| **Idempotency** | `idempotencyKey` (memory store by default; key namespaced per platform) |
| **Correlation IDs** | Tracing across the publish attempt |
| **Validation** | Zod schema (`CreatePostInput`) before publish |
| **Pre-publish auth** | Soft `validate` / refresh before sending |
| **Timeouts** | Per-request `timeoutMs` |

### `posts.delete`

Deletes a post for a platform. Account resolution: first account for that platform, or an explicit `accountId` when provided.

---

## 4. Capability discovery

Query what a platform or connected account supports before building UI.

```typescript
const caps = await social.capabilities("instagram");
// or: await social.capabilities(account);
```

### Snapshot includes

- **Posts:** text, images, video, stories, threads, polls, link preview, alt text, max characters/images/bytes/video duration, MIME types
- **Auth:** personal / business / pages / organizations, PKCE, refresh tokens
- **Features:** delete, edit, comments, analytics, webhooks, scheduling
- **Account types** supported by the provider

Use this for dynamic composers, media pickers, and platform selectors. See [capabilities.md](./docs/capabilities.md).

---

## 5. Providers

### Implemented

| Platform | Package | Auth | Publish highlights |
|----------|---------|------|--------------------|
| **Mock** | `@social-sdk/mock-provider` | Fake OAuth (any code) + PKCE | Text, images, video, links, alt text; delete; in-memory extras |
| **X (Twitter)** | `@social-sdk/x` | OAuth 2.0 **PKCE**; personal; refresh via `offline.access` | Text (280); up to 4 images or video; alt text; chunked upload; delete |
| **Bluesky** | `@social-sdk/bluesky` | App password / session JWT | Text (300); up to 4 images (~1 MB); alt text; link embeds; delete; no video |
| **Instagram** | `@social-sdk/instagram` | Meta Graph; **business** + pages | Caption ≤2200; **public HTTPS media URLs only**; single or carousel (≤10); video ≤900s; no text-only |
| **Facebook Pages** | `@social-sdk/facebook` | Meta Graph; **page** tokens | Text and/or link; photos via **public URL** (≤10); delete; no video in this version |

### Provider contract (`SocialProvider`)

Every provider implements:

- OAuth: `getDefaultScopes`, `start`, `callback`, `refresh`, `disconnect`, `validate`
- Content: `publish`, `delete`, `upload`
- Meta: `capabilities`

### Reserved platform IDs (typed, not implemented)

`threads`, `pinterest`, `linkedin`, `tiktok`, `youtube`, `discord`, `reddit`, `mastodon` — reserved in types and marketing; no provider packages yet.

### Per-provider detail

#### Mock

- Caps: 5000 chars, 10 images, 50 MB, 600s video
- Feature flags: delete ✓, comments ✓, analytics ✓, webhooks ✓; edit / scheduling ✗
- Extras: comments, analytics, webhooks helpers, seedable PRNG, latency simulation, forced failures
- Convenience: `createMockSocialSDK()`

#### X

- Default scopes: `tweet.read`, `tweet.write`, `users.read`, `offline.access`
- Media: local path, URL, or Buffer; simple upload ≤5 MB; chunked for larger/video; processing poll
- Video: yes (~140s); MIME: mp4, quicktime
- Threads capability flagged; no multi-post thread helper in `posts.create` yet
- Configurable API / upload / authorize / token URLs

#### Bluesky

- Default service: `https://bsky.social`
- Helpers: `createSession`, `refreshSession`, `sessionToTokenSet`, `DEFAULT_BLUESKY_SERVICE`
- Threads / comments capability flags present; no first-class thread API in core publish

#### Instagram

- Scopes: `instagram_basic`, `instagram_content_publish`, `pages_show_list`, `pages_read_engagement`
- `requirePublicMediaUrl` helper; `graphVersion` (e.g. `v21.0`)
- Stories / threads / polls / alt text / link preview: not supported

#### Facebook

- Scopes: `pages_manage_posts`, `pages_read_engagement`, `pages_show_list`, `public_profile`
- Page selection via `defaultPageId` / `selectFacebookPage`
- Multi-photo: unpublished photos then attached
- Cap: 63,206 characters; alt text ✗

---

## 6. Errors & resilience

### `SocialError`

Structured errors with codes, retry hints, correlation IDs, and optional raw provider payloads.

| Code | Typical meaning |
|------|-----------------|
| `missing_permission` | Missing scope / capability |
| `invalid_token` / `token_expired` | Auth failure |
| `rate_limited` | Provider rate limit (`retryAfterMs`) |
| `validation_error` | Bad input (Zod / SDK checks) |
| `media_upload_failed` | Upload pipeline failure |
| `publish_failed` | Publish rejected |
| `not_found` | Missing account / post |
| `network_error` / `timeout` | Transport issues |
| `oauth_error` | Auth flow failure |
| `unsupported_capability` | Feature not available |
| `duplicate_request` | Idempotency hit |
| `provider_error` | Generic provider failure |
| `configuration_error` | Missing credentials / misconfig |
| `cancelled` / `unknown` | Cancellation / fallback |

Fields include `retryable`, `retryAfterMs`, `correlationId`, `raw`, and more. See [errors.md](./docs/errors.md).

### HTTP client utilities

- Retries with backoff
- Configurable timeouts
- Token masking in logs
- Status → error code mapping

---

## 7. Storage & sessions

### Built-in adapters

| Kind | Adapters |
|------|----------|
| **Tokens** | `createMemoryTokenStorage`, `createFilesystemTokenStorage` (`.social-sdk/tokens`) |
| **Sessions** | `createMemorySessionStore`, `createFilesystemSessionStore` (`.social-sdk/sessions`) |
| **Idempotency** | `createMemoryIdempotencyStore` |

Interfaces (`TokenStorage`, `OAuthSessionStore`) are designed for Postgres, Redis, or custom ORM implementations in production.

### OAuth helpers (`@social-sdk/oauth`)

- `buildAuthorizationUrl`, `createPkceSession`
- `exchangeAuthorizationCode`, `refreshAccessToken`
- Timing-safe state validation, scope assertion
- `normalizeTokenResponse`, `isTokenExpired`

### Utils (`@social-sdk/utils`)

- Crypto: IDs, PKCE verifier/challenge, state, base64url, token masking
- HTTP client, logger, Zod schemas (`mediaItemSchema`, `createPostInputSchema`, `assertValid`)
- Error factory

---

## 8. Mock provider

Full `SocialProvider` for local development and tests — no real OAuth apps required.

| Feature | Support |
|---------|---------|
| Fake OAuth | Any code works; PKCE; all account types |
| Publish / delete | Text, images, video, link preview, alt text |
| Test controls | Seeded PRNG, latency simulation, forced/conditional failures |
| Extras | Posts, comments, webhooks, analytics, users helpers |
| Wiring | `createMockSocialSDK()` convenience factory |

Docs: [mock-provider.md](./docs/mock-provider.md).

---

## 9. CLI

Binary: `npx social-sdk` (`@social-sdk/cli`).

| Command | Purpose |
|---------|---------|
| `init` | Scaffold Next.js / Express / Hono / Fastify |
| `doctor` | OAuth / token / scope diagnostics |
| `inspect [id]` | List or inspect captured requests |
| `providers` | Provider capability highlights |
| `replay <id>` | Curl prep from local logs |
| `mock` | Mock provider tips |
| `capabilities [platform]` | Capability matrix |
| `health` | Production readiness score |

Enable capture with `devtools: true` (writes `.social-sdk/logs.jsonl`). CLI commands read `.social-sdk/*` on disk.

Docs: [cli.md](./docs/cli.md).

---

## 10. Examples & scaffolds

### Runnable examples

| Example | Routes |
|---------|--------|
| [`examples/express`](./examples/express/) | `GET /health`, `GET /api/auth/:platform`, `GET /api/auth/callback/:platform`, `POST /api/publish` |
| [`examples/nextjs`](./examples/nextjs/) | `/`, `GET /api/auth/[platform]`, `GET /api/auth/callback/[platform]`, `POST /api/publish` |

Both use the mock provider for a minimal connect + publish path.

### CLI-generated app routes

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/social/connect/:platform` | Start connect |
| GET | `/api/social/callback/:platform` | OAuth callback |
| POST | `/api/social/publish` | Publish |
| POST | `/api/social/webhooks/:platform` | Webhook stub |

---

## 11. Marketing site & docs

### Site (`apps/www` — `@social-sdk/www`)

- **Landing (`/`):** hero with code tabs (publish / OAuth / capabilities), feature tiles, provider strip, install command, CTAs
- **Docs (`/docs/[slug]`):** introduction, installation, quickstart, OAuth, publishing, capabilities, errors, mock provider, CLI, providers overview + X / Bluesky / Instagram / Facebook
- Stack: Next.js App Router, React 19, Tailwind 4, Geist

### Markdown docs (`docs/`)

Guides for quickstart, installation, OAuth, publishing, capabilities, errors, architecture, CLI, platform differences, troubleshooting, and per-provider references.

---

## 12. Packages

| Package | Role |
|---------|------|
| `social-sdk` | Meta-package: re-exports + CLI binary |
| `@social-sdk/core` | Client: auth, posts, capabilities, registry |
| `@social-sdk/types` | Shared types (`PlatformId`, `SocialProvider`, errors, …) |
| `@social-sdk/oauth` | PKCE, authorize URL, token exchange/refresh |
| `@social-sdk/utils` | Storage, HTTP, retry, logger, Zod, crypto |
| `@social-sdk/mock-provider` | Dev/test provider |
| `@social-sdk/cli` | `init`, `doctor`, `inspect`, … |
| `@social-sdk/x` | X / Twitter provider |
| `@social-sdk/bluesky` | Bluesky provider |
| `@social-sdk/instagram` | Instagram provider |
| `@social-sdk/facebook` | Facebook Pages provider |
| `@social-sdk/www` | Marketing + docs site (app, not published as SDK) |

**Dependency sketch:** `types` ← `utils` ← `oauth` ← `core` ← consumers; providers depend on `types` / `utils` / `oauth` (not `core`).

---

## 13. Environment variables

| Variable | Used by |
|----------|---------|
| `X_CLIENT_ID`, `X_CLIENT_SECRET`, `X_REDIRECT_URI` | X |
| `BLUESKY_CLIENT_ID`, `BLUESKY_CLIENT_SECRET`, `BLUESKY_REDIRECT_URI`, `BLUESKY_APP_PASSWORD` | Bluesky |
| `INSTAGRAM_CLIENT_ID`, `INSTAGRAM_CLIENT_SECRET`, `INSTAGRAM_REDIRECT_URI` | Instagram |
| `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`, `FACEBOOK_REDIRECT_URI`, `FACEBOOK_PAGE_ID` | Facebook |
| `MOCK_CLIENT_ID`, `MOCK_CLIENT_SECRET`, `MOCK_REDIRECT_URI` | Mock (examples) |
| `PORT` | Express example (default `3000`) |

`social-sdk init` generates a matching `.env.example` for the selected providers.

---

## 14. Capability matrix

Implemented behavior across providers:

| | Mock | X | Bluesky | Instagram | Facebook |
|---|:---:|:---:|:---:|:---:|:---:|
| OAuth connect / callback | ✓ | ✓ PKCE | App password / session | ✓ Meta | ✓ Meta |
| Token refresh | ✓ | ✓ | ✓ | ✓ | ✓ |
| Text publish | ✓ | ✓ | ✓ | ✗ alone | ✓ |
| Images | ✓ | ✓ (≤4) | ✓ (≤4) | ✓ URL (≤10) | ✓ URL (≤10) |
| Video | ✓ | ✓ | ✗ | ✓ URL | ✗ |
| Delete | ✓ | ✓ | ✓ | ✓ | ✓ |
| Alt text | ✓ | ✓ | ✓ | ✗ | ✗ |
| Link preview / embeds | ✓ | ✓ | ✓ | ✗ | ✓ (link posts) |
| Multi-platform create | via core | via core | via core | via core | via core |
| Overrides / idempotency | via core | via core | via core | via core | via core |

---

## 15. Not yet implemented

Honest gaps so this catalog stays accurate:

| Area | Status |
|------|--------|
| Future platforms (Threads, Pinterest, LinkedIn, TikTok, YouTube, Discord, Reddit, Mastodon) | IDs reserved; no packages |
| Multi-post threading | Capability flag on X/Bluesky/mock; no thread API in `posts.create` |
| Polls, stories, edit, scheduling | Mostly flagged false; no core APIs |
| Analytics / webhooks (real providers) | Flags on IG/FB/mock; no first-class SDK product APIs (mock helpers + CLI stubs only) |
| Persistent idempotency | Memory store only out of the box |
| Multi-account publish selection | Defaults to **first** account per platform unless the app chooses |
| Job queue / retries | Local JSON inspection (`inspect` / logs), not a production job system |
| Bluesky full OAuth client | App-password oriented today |
| Facebook / Instagram local file upload | Public HTTPS URLs required |

---

## 16. Related docs

| Guide | Description |
|-------|-------------|
| [Docs index](./docs/README.md) | Full documentation map |
| [Introduction](./docs/introduction.md) | Mental model |
| [Client](./docs/client.md) | `createSocialSDK` reference |
| [OAuth](./docs/oauth.md) | PKCE, storage, multi-account |
| [Publishing](./docs/publishing.md) | Media, overrides, idempotency |
| [Storage](./docs/storage.md) | Token and session adapters |
| [CLI](./docs/cli.md) | All CLI commands |
| [Architecture](./docs/architecture.md) | Monorepo and provider contract |
| [Contributing](./CONTRIBUTING.md) | How to contribute |
| [Code of Conduct](./CODE_OF_CONDUCT.md) | Community standards (Contributor Covenant 2.1) |

---

*Generated from the current codebase feature set (v0.1.0). Update this file when shipping new providers or core APIs.*
