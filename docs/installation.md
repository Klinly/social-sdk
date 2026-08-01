# Installation

## Requirements

- **Node.js 20+**
- **ESM** (packages ship `"type": "module"` with dual CJS/ESM builds via tsup)
- TypeScript recommended (types included)

## Install the meta package

The simplest path is the meta package, which re-exports the core client, providers, mock helper, and ships the CLI:

```bash
pnpm add social-sdk
# or: npm install social-sdk / yarn add social-sdk
```

```ts
import {
  createSocialSDK,
  createMockProvider,
  createXProvider,
  createMemoryTokenStorage,
  createMemorySessionStore,
} from "social-sdk";
```

## Install packages individually (tree-shaking)

For smaller installs or stricter dependency graphs, install only what you use:

```bash
pnpm add @social-sdk/core @social-sdk/types @social-sdk/utils
pnpm add @social-sdk/x @social-sdk/bluesky   # as needed
pnpm add @social-sdk/mock-provider           # local/dev
pnpm add -D @social-sdk/cli                 # optional CLI
```

| Package | Purpose |
|---------|---------|
| `@social-sdk/core` | `createSocialSDK`, auth, posts |
| `@social-sdk/types` | Shared TypeScript types |
| `@social-sdk/utils` | Storage adapters, errors, validation, recorder |
| `@social-sdk/oauth` | Low-level OAuth helpers (providers use this) |
| `@social-sdk/x` | X (Twitter) |
| `@social-sdk/bluesky` | Bluesky |
| `@social-sdk/instagram` | Instagram |
| `@social-sdk/facebook` | Facebook Pages |
| `@social-sdk/mock-provider` | Mock provider + scenarios |
| `@social-sdk/cli` | `social-sdk` binary |
| ``@social-sdk/cli`` | Local CLI (used by `social-sdk doctor`) |

Providers depend on `types` / `utils` / `oauth`, not on `core`. The core client depends on the `SocialProvider` interface only.

Meta package `social-sdk` sets `"sideEffects": false` to help bundlers tree-shake unused exports when you import narrowly.

## Monorepo (contributors)

```bash
git clone https://github.com/social-sdk/social-sdk.git
cd social-sdk
pnpm install
pnpm build
```

Workspace layout: `packages/*` (core, utils, cli, mock-provider, …) and `providers/*` (x, bluesky, instagram, facebook).

## Environment variables overview

The SDK **does not read** platform credentials from `process.env` automatically. Your app loads env vars and passes them into `credentials`. Convention used by scaffolds and examples:

| Variable | Provider |
|----------|----------|
| `X_CLIENT_ID`, `X_CLIENT_SECRET`, `X_REDIRECT_URI` | X |
| `BLUESKY_CLIENT_ID`, `BLUESKY_CLIENT_SECRET`, `BLUESKY_REDIRECT_URI` | Bluesky (session plumbing) |
| `BLUESKY_APP_PASSWORD` | Bluesky app-password login (app-level) |
| `INSTAGRAM_CLIENT_ID`, `INSTAGRAM_CLIENT_SECRET`, `INSTAGRAM_REDIRECT_URI` | Instagram |
| `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET`, `FACEBOOK_REDIRECT_URI` | Facebook |
| `FACEBOOK_PAGE_ID` | Optional default page for Facebook provider config |
| `MOCK_CLIENT_ID`, `MOCK_CLIENT_SECRET`, `MOCK_REDIRECT_URI` | Mock (examples) |
| `SOCIAL_SDK_ENV` / `NODE_ENV` | CLI health labeling only |

Example wiring:

```ts
credentials: {
  x: {
    clientId: process.env.X_CLIENT_ID!,
    clientSecret: process.env.X_CLIENT_SECRET!,
    redirectUri: process.env.X_REDIRECT_URI!,
  },
}
```

`social-sdk init` generates a matching `.env.example` for the providers you select.

## TypeScript

No special `compilerOptions` beyond a modern Node/ESM setup. Ensure `moduleResolution` is `"bundler"` or `"node16"`/`"nodenext"` so package `exports` resolve correctly.

## Next steps

- [Quickstart](./quickstart.md)
- [Client](./client.md)
- [Provider overview](./providers/overview.md)
