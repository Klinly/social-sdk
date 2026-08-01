# Quickstart

Publish a post with the mock provider in a few minutes, then swap in a real provider and turn on CLI diagnostics.

## 1. Install

```bash
pnpm add social-sdk
```

## 2. Create a client (mock)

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
  environment: "sandbox",
  devtools: true, // writes .social-sdk/logs.jsonl for the CLI
});
```

Or use the convenience helper:

```ts
import { createMockSocialSDK } from "social-sdk";

const { sdk: social, provider } = await createMockSocialSDK({
  environment: "sandbox",
  devtools: true,
});
```

## 3. Connect (OAuth)

```ts
const { authorizationUrl, state } = await social.auth.connect("mock", {
  scopes: ["read", "write", "publish"],
  accountType: "personal",
});

// Redirect the user to authorizationUrl.
// Mock accepts any authorization code.

const account = await social.auth.handleCallback({
  platform: "mock",
  code: "any-code",
  state,
});

console.log(account.displayName, account.id);
```

## 4. Publish

```ts
const result = await social.posts.create({
  platforms: ["mock"],
  text: "Hello from social-sdk",
  idempotencyKey: "quickstart-001",
});

console.log(result.success, result.correlationId, result.results);
```

`result.success` is `true` only if **every** platform succeeded. Per-platform failures appear in `result.results[i]` without aborting the others.

## 5. Open CLI diagnostics

In another terminal:

```bash
npx social-sdk doctor
npx social-sdk inspect
```

With `devtools: true`, requests are written to `.social-sdk/logs.jsonl`. See [CLI](./cli.md).

## Swap mock for a real provider

### X

```ts
import {
  createSocialSDK,
  createXProvider,
  createFilesystemTokenStorage,
  createFilesystemSessionStore,
} from "social-sdk";

const social = createSocialSDK({
  providers: [createXProvider()],
  storage: createFilesystemTokenStorage(),
  sessionStore: createFilesystemSessionStore(),
  credentials: {
    x: {
      clientId: process.env.X_CLIENT_ID!,
      clientSecret: process.env.X_CLIENT_SECRET!,
      redirectUri: process.env.X_REDIRECT_URI!,
      scopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
    },
  },
  environment: "production",
  devtools: true,
});
```

Register a redirect URI in the [X developer portal](https://developer.x.com/) that matches `redirectUri` exactly. Full details: [X provider](./providers/x.md).

### Multi-platform

```ts
const social = createSocialSDK({
  providers: [
    createMockProvider(),
    createXProvider(),
    // createBlueskyProvider(), createInstagramProvider(), createFacebookProvider()
  ],
  storage: createFilesystemTokenStorage(),
  sessionStore: createFilesystemSessionStore(),
  credentials: {
    mock: { /* … */ },
    x: { /* … */ },
  },
  environment: "shadow",
  devtools: true,
});

await social.posts.create({
  platforms: ["mock", "x"],
  text: "Shared copy",
  overrides: {
    x: { text: "Shorter for X" },
  },
});
```

## Scaffold an app

```bash
npx social-sdk init --framework nextjs --providers mock,x
```

Generates connect/callback/publish routes and `.env.example`. See [CLI](./cli.md).

## Next steps

- [OAuth](./oauth.md) — production auth lifecycle
- [Publishing](./publishing.md) — media, overrides, partial success
- [Storage](./storage.md) — filesystem vs custom adapters
- [CLI](./cli.md) — doctor, inspect, health
