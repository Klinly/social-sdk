<p align="center">
  <img src=".github/assets/banner.jpg" alt="social-sdk by Klinly — one SDK, every social platform" width="100%" />
</p>

<p align="center">
  <img src=".github/assets/mark.svg" alt="Klinly mark" width="56" height="56" />
</p>

<h1 align="center">social-sdk</h1>

<p align="center">
  <strong>One client. One OAuth flow. One publish API.</strong><br />
  Open-source TypeScript SDK for X, Bluesky, Instagram, Facebook &amp; more.<br />
  <em>Bring your own credentials. Official APIs only.</em>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/social-sdk"><img src="https://img.shields.io/npm/v/social-sdk.svg?style=for-the-badge&color=c8f542&labelColor=0b0e0c" alt="npm version" /></a>
  <a href="https://github.com/klinly/social-sdk/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/klinly/social-sdk/ci.yml?style=for-the-badge&label=CI&labelColor=0b0e0c" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-5eead4?style=for-the-badge&labelColor=0b0e0c" alt="MIT License" /></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/node/v/social-sdk?style=for-the-badge&color=5eead4&labelColor=0b0e0c" alt="Node.js" /></a>
</p>

<p align="center">
  <a href="./docs/README.md"><strong>Docs</strong></a> ·
  <a href="./docs/quickstart.md"><strong>Quickstart</strong></a> ·
  <a href="./FEATURES.md"><strong>Features</strong></a> ·
  <a href="./CONTRIBUTING.md"><strong>Contributing</strong></a> ·
  <a href="https://github.com/klinly"><strong>Klinly</strong></a>
</p>

---

## Why social-sdk?

Platform APIs all want something different — scopes, media rules, token shapes, error formats.  
**social-sdk** collapses that chaos into one TypeScript surface:

```ts
await social.auth.connect("x")
await social.auth.handleCallback({ platform, code, state })
await social.posts.create({ platforms: ["x", "bluesky"], text: "shipped." })
```

Same methods. Stable types. Structured `SocialError`s. Provider quirks stay in provider packages — not in your app.

> Built by **[Klinly](https://github.com/klinly)** — tools for builders who ship.

---

## Install

Works with every mainstream package manager (npm registry):

```bash
pnpm add social-sdk
# npm  install social-sdk
# yarn add social-sdk
# bun  add social-sdk
```

Tree-shake with packages only:

```bash
pnpm add @social-sdk/core @social-sdk/x @social-sdk/mock-provider
```

---

## Quick start

```ts
import {
  createSocialSDK,
  createMockProvider,
  createMemoryTokenStorage,
  createMemorySessionStore,
} from "social-sdk";

const social = createSocialSDK({
  providers: [createMockProvider()],
  storage: createMemoryTokenStorage(),
  sessionStore: createMemorySessionStore(),
  credentials: {
    mock: {
      clientId: "mock-client-id",
      clientSecret: "mock-client-secret",
      redirectUri: "http://localhost:3000/api/auth/callback/mock",
    },
  },
  devtools: true,
});

const { authorizationUrl, state } = await social.auth.connect("mock");
// redirect user → authorizationUrl, then:

const account = await social.auth.handleCallback({
  platform: "mock",
  code: "mock-code",
  state,
});

const result = await social.posts.create({
  platforms: ["mock"],
  text: "Hello from social-sdk!",
});

console.log(result.success, result.results[0]?.url);
```

Swap `createMockProvider()` for `createXProvider()`, `createBlueskyProvider()`, … and plug in durable storage when you go live.

---

## What you get

| | |
|---|---|
| **Unified API** | `auth.*` + `posts.*` identical across providers |
| **PKCE OAuth** | Secure connect with pluggable token & session storage |
| **Multi-publish** | One call → many platforms, per-platform overrides |
| **Capabilities** | Query limits / media / auth modes before you build UI |
| **SocialError** | Codes, retry hints, provider details — not string soup |
| **Mock + scenarios** | Local failure injection without real OAuth apps |
| **CLI** | `init` · `doctor` · `inspect` · `health` · `replay` |
| **Devtools logs** | `devtools: true` → `.social-sdk/logs.jsonl` |

---

## CLI

```bash
npx social-sdk init --framework nextjs --providers mock,x
npx social-sdk doctor
npx social-sdk inspect
```

---

## Providers

| Platform | Package | Guide |
|----------|---------|-------|
| Mock | `@social-sdk/mock-provider` | [docs](./docs/mock-provider.md) |
| X | `@social-sdk/x` | [docs](./docs/providers/x.md) |
| Bluesky | `@social-sdk/bluesky` | [docs](./docs/providers/bluesky.md) |
| Instagram | `@social-sdk/instagram` | [docs](./docs/providers/instagram.md) |
| Facebook | `@social-sdk/facebook` | [docs](./docs/providers/facebook.md) |

---

## Docs map

| Start here | Then go deeper |
|------------|----------------|
| [Introduction](./docs/introduction.md) | [Client](./docs/client.md) · [OAuth](./docs/oauth.md) · [Publishing](./docs/publishing.md) |
| [Quickstart](./docs/quickstart.md) | [Storage](./docs/storage.md) · [Errors](./docs/errors.md) · [CLI](./docs/cli.md) |
| [Docs index](./docs/README.md) | [FEATURES.md](./FEATURES.md) · [Architecture](./docs/architecture.md) |

Examples: [`examples/express`](./examples/express) · [`examples/nextjs`](./examples/nextjs)

---

## Monorepo

```text
social-sdk/
├── packages/     core · types · oauth · utils · mock · cli · social-sdk
├── providers/    x · bluesky · instagram · facebook
├── apps/www      docs site
├── examples/     express · nextjs
└── docs/         markdown source of truth
```

---

## Requirements

- **Node.js 20+**
- Your own OAuth app credentials per platform (except mock)

---

## Contributing

We welcome PRs. Read [CONTRIBUTING.md](./CONTRIBUTING.md) and the [Code of Conduct](./CODE_OF_CONDUCT.md).

---

<p align="center">
  <img src=".github/assets/logo.png" alt="Klinly" width="72" height="72" />
</p>

<p align="center">
  <sub>MIT © <a href="https://github.com/klinly">Klinly</a> — ship social without the glue code.</sub>
</p>
