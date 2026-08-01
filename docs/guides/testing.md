# Testing with mock provider, scenarios, and Vitest

Patterns for unit/integration tests without real OAuth apps. Parent: [Mock provider](../mock-provider.md). Scenarios: [scenarios](../mock-provider.md).

Runtime: **Node.js 20+**. Prefer the mock provider + memory storage in CI.

---

## Minimal setup

```ts
import { describe, it, expect, beforeEach } from "vitest";
import {
  createMockSocialSDK,
  createMockProvider,
  createSocialSDK,
  createMemoryTokenStorage,
  createMemorySessionStore,
  isSocialError,
} from "social-sdk";

describe("publish", () => {
  it("succeeds with mock", async () => {
    const { sdk, provider } = await createMockSocialSDK({
      environment: "sandbox",
    });

    const { state } = await sdk.auth.connect("mock");
    await sdk.auth.handleCallback({ platform: "mock", code: "any-code", state });

    const result = await sdk.posts.create({
      platforms: ["mock"],
      text: "hi",
      idempotencyKey: "t1",
    });

    expect(result.success).toBe(true);
    expect(await provider.getPosts()).toHaveLength(1);
  });
});
```

`createMockSocialSDK()` wires mock provider + memory storage/session + default mock credentials.

---

## Scenarios in tests

```ts
it("surfaces rate_limited", async () => {
  const { sdk } = await createMockSocialSDK({
    scenarios: { rate_limited: true },
  });

  const { state } = await sdk.auth.connect("mock");
  await sdk.auth.handleCallback({ platform: "mock", code: "x", state });

  const result = await sdk.posts.create({ platforms: ["mock"], text: "hi" });
  expect(result.success).toBe(false);
  expect(result.results[0]?.error?.code).toBe("rate_limited");
  expect(result.results[0]?.error?.details?.scenario).toBe("rate_limited");
});
```

Full ID list: [scenarios](../mock-provider.md).

---

## Explicit SDK wiring

```ts
const storage = createMemoryTokenStorage();
const social = createSocialSDK({
  providers: [
    createMockProvider({
      seed: "tests",
      latencyMs: 0,
      scenarios: { timeout: true },
    }),
  ],
  storage,
  sessionStore: createMemorySessionStore(),
  credentials: {
    mock: {
      clientId: "mock-client-id",
      clientSecret: "mock-client-secret",
      redirectUri: "http://localhost:3000/api/auth/callback/mock",
    },
  },
  environment: "sandbox",
});
```

Use `seed` for deterministic PRNG. Avoid filesystem adapters in parallel Vitest workers unless each test gets an isolated directory.

---

## Vitest tips

| Tip | Why |
|-----|-----|
| Memory storage/session | No disk races across workers |
| Unique `idempotencyKey` per test | Avoid cross-test cache hits in the same process |
| `provider.reset()` | Clear mock store between cases when reusing one provider |
| Assert `isSocialError` on thrown auth paths | Structured codes for reconnect tests |
| Keep `devtools: false` in CI | Faster; enable locally when debugging with the CLI |
| Test partial success | Multi-platform create with one forced scenario |

```ts
beforeEach(async () => {
  // if you reuse provider across tests:
  // await provider.reset();
});
```

Auth errors throw; publish errors usually sit on `result.results` — [errors-handling](../core/errors-handling.md).

---

## Optional: CLI-assisted debugging

Enable `devtools: true`, then use:

```bash
npx social-sdk inspect
npx social-sdk doctor
npx social-sdk health
```


## Related

- [Mock provider](../mock-provider.md)
- [environments](./environments.md)
- [publishing-create](../core/publishing-create.md)
- [cli-doctor](../tooling/cli-doctor.md) — `social-sdk mock`
