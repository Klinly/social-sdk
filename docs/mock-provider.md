# Mock provider

`@social-sdk/mock-provider` implements the full `SocialProvider` contract without real OAuth apps or network calls. Use it for local development, CI, and failure scenarios.

## Install

```bash
pnpm add @social-sdk/mock-provider
# or via meta package:
pnpm add social-sdk
```

## `createMockProvider`

```ts
import { createMockProvider, createSocialSDK, createMemoryTokenStorage, createMemorySessionStore } from "social-sdk";

const mock = createMockProvider({
  latencyMs: 50,
  seed: "tests",
  // directory: "./.social-sdk/mock", // optional filesystem-backed store
  // failPublish: true,
  // scenarios: { rate_limited: true },
});

const social = createSocialSDK({
  providers: [mock],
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
  devtools: true,
});
```

### Options: `MockProviderOptions`

| Field | Type | Description |
|-------|------|-------------|
| `directory` | `string?` | Filesystem-backed mock store root |
| `seed` | `number \| string?` | Deterministic PRNG seed |
| `latencyMs` | `number?` | Artificial delay |
| `failPublish` | `boolean \| ((input) => boolean)?` | Force publish failures |
| `scenarios` | `ScenariosInput?` | Failure flags (merged over file) |
| `cwd` | `string?` | Root for `.social-sdk/scenarios.json` (default `cwd`) |

### Extra methods on `MockProvider`

| Method | Purpose |
|--------|---------|
| `getPosts()` | List mock posts |
| `getComments(postId?)` | List comments |
| `getWebhooks()` | List webhook events |
| `getAnalytics(postId?)` | Mock analytics rows |
| `getUsers()` | Mock users |
| `reset()` | Clear store |
| `emitWebhook(event, payload?)` | Emit a mock webhook |
| `addComment(postId, text, authorId?)` | Add a comment |
| `store` | Underlying `MockStore` |

These helpers are for tests and demos. They are **not** a production analytics/webhooks product API on the core client.

## `createMockSocialSDK`

Convenience factory: wires mock provider + memory storage/session + default mock credentials.

```ts
import { createMockSocialSDK } from "social-sdk";

const { sdk: social, provider } = await createMockSocialSDK({
  environment: "sandbox",
  devtools: true,
  // provider options forwarded…
});

await social.auth.connect("mock");
```

## OAuth behavior

- Fake authorize URL; **any** authorization `code` works in `handleCallback`
- PKCE supported
- Default-style scopes: `read`, `write`, `publish`
- Account types: personal, business, page, organization
- Refresh tokens supported

## Publish / capabilities

| | |
|---|---|
| Text | ✓ (max 5000) |
| Images | ✓ (≤10) |
| Video | ✓ (≤600s, ≤50 MB) |
| Alt text | ✓ |
| Link preview | ✓ |
| Delete | ✓ |
| Features | delete, comments, analytics, webhooks ✓; edit, scheduling ✗ |

## Scenarios

Force failure modes for resilience testing.

```ts
type ScenarioId =
  | "oauth_expired" | "invalid_token" | "rate_limited" | "server_error"
  | "bad_gateway" | "timeout" | "network_offline" | "permission_missing"
  | "invalid_scope" | "media_too_large" | "upload_failed" | "webhook_failure"
  | "malformed_json" | "slow_network" | "partial_failure" | "provider_outage";
```

### Inject via options

```ts
createMockProvider({
  scenarios: {
    rate_limited: true,
    timeout: false,
  },
});

// or structured:
createMockProvider({
  scenarios: {
    global: { rate_limited: true },
    platforms: {
      mock: { invalid_token: true },
    },
  },
});
```

### Inject via file

Path: `{cwd}/.social-sdk/scenarios.json`

Toggle from the CLI **Scenarios** view (`5`) — see [CLI](./cli.md).

```ts
import { loadScenarios, saveScenarios } from "social-sdk";

const current = await loadScenarios();
await saveScenarios(process.cwd(), { rate_limited: true });
```

Option flags merge over file flags. Most scenarios throw `SocialError` with `details.scenario`. `slow_network` delays ~1500ms then continues.

## Testing patterns

```ts
import { describe, it, expect, beforeEach } from "vitest";
import { createMockSocialSDK, isSocialError } from "social-sdk";

describe("publish", () => {
  it("succeeds with mock", async () => {
    const { sdk, provider } = await createMockSocialSDK();
    const { state } = await sdk.auth.connect("mock");
    await sdk.auth.handleCallback({ platform: "mock", code: "x", state });

    const result = await sdk.posts.create({
      platforms: ["mock"],
      text: "hi",
      idempotencyKey: "t1",
    });

    expect(result.success).toBe(true);
    expect(await provider.getPosts()).toHaveLength(1);
  });

  it("surfaces rate_limited", async () => {
    const { sdk } = await createMockSocialSDK({
      scenarios: { rate_limited: true },
    });
    const { state } = await sdk.auth.connect("mock");
    await sdk.auth.handleCallback({ platform: "mock", code: "x", state });

    const result = await sdk.posts.create({ platforms: ["mock"], text: "hi" });
    expect(result.success).toBe(false);
    expect(result.results[0]?.error?.code).toBe("rate_limited");
  });
});
```

## Env vars (scaffolds)

| Variable | Role |
|----------|------|
| `MOCK_CLIENT_ID` | Example client id |
| `MOCK_CLIENT_SECRET` | Example secret |
| `MOCK_REDIRECT_URI` | Example redirect |

## Related

- [Quickstart](./quickstart.md)
- [Testing](./guides/testing.md)
- [CLI `mock`](./cli.md)
