<!-- Klinly social-sdk — landing-style README -->

<p align="center">
  <img src=".github/assets/banner.jpg" alt="social-sdk — The SDK for social APIs" width="100%" />
</p>

<br />

<p align="center">
  <img src=".github/assets/mark.svg" width="48" height="48" alt="Klinly" />
</p>

<h1 align="center">The SDK for social APIs</h1>

<p align="center">
  <strong>One TypeScript client</strong> for OAuth + publishing across<br />
  X · Bluesky · Instagram · Facebook · and more.
</p>

<p align="center">
  Bring your own credentials. Official APIs only. No hosted proxy.
</p>

<p align="center">
  <a href="./docs/quickstart.md"><img src="https://img.shields.io/badge/Get_started-c8f542?style=for-the-badge&labelColor=0b0e0c&color=c8f542" alt="Get started" /></a>
  &nbsp;
  <a href="./docs/README.md"><img src="https://img.shields.io/badge/Read_the_docs-0b0e0c?style=for-the-badge&labelColor=0b0e0c&color=2a2f2c&logoColor=white" alt="Docs" /></a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/social-sdk"><img src="https://img.shields.io/npm/v/social-sdk?style=flat-square&color=c8f542&labelColor=0b0e0c" alt="npm" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-5eead4?style=flat-square&labelColor=0b0e0c" alt="MIT" /></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/node/v/social-sdk?style=flat-square&color=5eead4&labelColor=0b0e0c" alt="node" /></a>
  <a href="https://github.com/klinly/social-sdk/actions"><img src="https://img.shields.io/github/actions/workflow/status/klinly/social-sdk/ci.yml?style=flat-square&label=CI&labelColor=0b0e0c" alt="CI" /></a>
</p>

---

## Install

One package. Every network.

```bash
pnpm add social-sdk
```

```bash
npm  install social-sdk
yarn add social-sdk
bun  add social-sdk
```

Or go à la carte:

```bash
pnpm add @social-sdk/core @social-sdk/x @social-sdk/mock-provider
```

---

## Ship once. Reach everywhere.

```ts
import { createSocialSDK, createXProvider, createBlueskyProvider } from "social-sdk";

const social = createSocialSDK({
  providers: [createXProvider(), createBlueskyProvider()],
  storage,
  credentials: {
    x: { clientId, clientSecret, redirectUri },
    bluesky: { identifier, appPassword },
  },
});

await social.auth.connect("x");

const result = await social.posts.create({
  platforms: ["x", "bluesky"],
  text: "Ship once. Reach everywhere.",
  idempotencyKey: "launch-1",
});
```

Same methods on every provider. Quirks stay inside provider packages — not your app.

---

## How it works

| Step | | |
|:----:|---|---|
| **01** | **Connect** | Start OAuth with PKCE. Handle the callback. Persist tokens your way. |
| **02** | **Inspect** | Read `capabilities()` so payloads match each platform’s real limits. |
| **03** | **Publish** | One call, many networks — partial success by design. |

```ts
const { authorizationUrl } = await social.auth.connect("instagram");

const account = await social.auth.handleCallback({
  platform: "instagram",
  code,
  state,
});

const caps = await social.capabilities("x");
caps.posts.maxCharacters; // 280
```

---

## Why teams pick it

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>01 · Unified OAuth</h3>
      <p>PKCE, state validation, refresh, reconnect — one flow across every network.</p>
    </td>
    <td width="50%" valign="top">
      <h3>02 · Partial success</h3>
      <p>Publish to many platforms. One failure never collapses the whole request.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>03 · BYO credentials</h3>
      <p>Official APIs only. No hosted proxy. Tokens live in storage you control.</p>
    </td>
    <td width="50%" valign="top">
      <h3>04 · Capability map</h3>
      <p>Query limits, media rules, and auth modes before you build UI or agents.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>05 · Idempotent publish</h3>
      <p>Correlation IDs, retries with backoff, keys that keep double-posts out.</p>
    </td>
    <td width="50%" valign="top">
      <h3>06 · Mock provider</h3>
      <p>Deterministic local provider for CI — same SDK path as production.</p>
    </td>
  </tr>
</table>

---

## Without vs with

| Without social-sdk | With social-sdk |
|--------------------|-----------------|
| Four OAuth implementations | One `connect` + `handleCallback` |
| Custom retry / rate-limit glue | Retries + idempotency included |
| Guessing platform limits | `capabilities()` as source of truth |
| Fragile multi-post fanout | Partial success by design |
| Stringly-typed errors | Structured `SocialError` codes |

---

## Providers

| | Package | Docs |
|---|---|---|
| **Mock** | `@social-sdk/mock-provider` | [guide](./docs/mock-provider.md) |
| **X** | `@social-sdk/x` | [guide](./docs/providers/x.md) |
| **Bluesky** | `@social-sdk/bluesky` | [guide](./docs/providers/bluesky.md) |
| **Instagram** | `@social-sdk/instagram` | [guide](./docs/providers/instagram.md) |
| **Facebook** | `@social-sdk/facebook` | [guide](./docs/providers/facebook.md) |

---

## CLI

Scaffold, diagnose, inspect — without leaving the terminal.

```bash
npx social-sdk init --framework nextjs --providers mock,x
npx social-sdk doctor
npx social-sdk inspect
```

Enable local request logs:

```ts
createSocialSDK({ /* … */ devtools: true }) // → .social-sdk/logs.jsonl
```

---

## Quick start (mock)

Zero OAuth apps. Same API as production.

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
});

const { authorizationUrl, state } = await social.auth.connect("mock");

const account = await social.auth.handleCallback({
  platform: "mock",
  code: "mock-code",
  state,
});

await social.posts.create({
  platforms: ["mock"],
  text: "Hello from social-sdk!",
});
```

Full walkthrough → **[Quickstart](./docs/quickstart.md)**

---

## Docs

| Start | Deep dives |
|-------|------------|
| [Introduction](./docs/introduction.md) | [Client](./docs/client.md) · [OAuth](./docs/oauth.md) · [Publishing](./docs/publishing.md) |
| [Quickstart](./docs/quickstart.md) | [Storage](./docs/storage.md) · [Errors](./docs/errors.md) · [CLI](./docs/cli.md) |
| [Docs index](./docs/README.md) | [FEATURES](./FEATURES.md) · [Architecture](./docs/architecture.md) |

Examples: [Express](./examples/express) · [Next.js](./examples/nextjs)

---

## Built by Klinly

<p align="center">
  <img src=".github/assets/logo.png" width="64" height="64" alt="Klinly" />
</p>

<p align="center">
  <b>Klinly</b> builds open tools for people who ship.<br />
  <a href="https://github.com/klinly">github.com/klinly</a>
</p>

<p align="center">
  <sub>MIT License · Node.js 20+ · <a href="./CONTRIBUTING.md">Contributing</a> · <a href="./CODE_OF_CONDUCT.md">Code of Conduct</a></sub>
</p>
