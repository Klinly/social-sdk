# Introduction

social-sdk is a unified TypeScript SDK for connecting accounts and publishing content to social platforms. One client, one auth surface, and one publish API — with provider-specific quirks handled inside provider packages.

## What it is

- A **library you install** in your Node.js app (`Node 20+`, ESM)
- A thin orchestration layer over **official platform APIs**
- A consistent model for OAuth (or Bluesky app passwords), tokens, publish, delete, and capabilities
- Local **devtools** logging (`devtools: true`) plus CLI `doctor` / `inspect` / `health`

You create a client with `createSocialSDK`, register providers, pass credentials and storage, then call `social.auth.*` and `social.posts.*`.

## What it is not

| Not this | Reality |
|----------|---------|
| A hosted Social API | There is no multi-tenant cloud that holds your keys or posts for you |
| A proxy | Requests go from your process to X / Bluesky / Meta / etc. |
| A content CMS | No scheduling product, queues, or editorial UI in the SDK |
| A complete analytics/webhooks product | Capability flags and mock helpers exist; real provider product APIs are not exposed yet |

**Bring your own credentials (BYO).** You register apps in each platform’s developer portal, put client IDs/secrets in your env, and pass them into `credentials` on the SDK config.

## Mental model

```
Your app
   │
   ├─ createSocialSDK({ providers, storage, credentials, … })
   │
   ├─ social.auth.connect / handleCallback / refresh / …
   │        → TokenStorage + OAuthSessionStore
   │
   ├─ social.posts.create / delete
   │        → parallel per-platform publish
   │
   └─ social.capabilities(platform | account)
            → limits & feature flags for UI
```

Providers implement a shared `SocialProvider` contract (OAuth, publish, delete, upload, capabilities). The core client never talks to platform HTTP APIs itself — providers do.

### Environments vs features

The SDK accepts `environment: "sandbox" | "shadow" | "production"`. This is a **label** for logging, the recorder, and the CLI environment switcher. It does **not** swap providers or block real APIs by itself.

Use the [mock provider](./mock-provider.md) for local work without real credentials. Use `devtools: true` so [CLI](./cli.md) `inspect` can read `.social-sdk/logs.jsonl`.

## When to use social-sdk

Use it when you want to:

- Connect multiple platforms with one auth/publish shape
- Keep tokens and OAuth sessions in storage you control
- Fail per-platform on multi-publish without inventing your own result model
- Drive UI from `capabilities()` instead of hard-coded limits
- Debug integrations locally with `social-sdk doctor` / `inspect`

Prefer calling a single platform SDK or Graph API directly if you only need one network and already own the integration.

## Package layout (high level)

| Package | Role |
|---------|------|
| `social-sdk` | Meta package: re-exports + CLI binary |
| `@social-sdk/core` | `createSocialSDK`, auth, posts, registry |
| `@social-sdk/types` | Shared types and `SocialProvider` |
| `@social-sdk/oauth` | PKCE, token exchange helpers |
| `@social-sdk/utils` | Storage, HTTP, validation, errors, recorder |
| `@social-sdk/{x,bluesky,instagram,facebook}` | Real providers |
| `@social-sdk/mock-provider` | Local/test provider |
| `@social-sdk/cli` / ``@social-sdk/cli`` | CLI and local UI |

See [Architecture](./architecture.md) for the full graph.

## Next steps

1. [Installation](./installation.md)
2. [Quickstart](./quickstart.md)
3. [Client reference](./client.md)
