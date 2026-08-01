# Environments: sandbox · shadow · production

How environment switching works in social-sdk. Parent index: [Docs README](../README.md). CLI: [CLI](../cli.md).

```ts
type SdkEnvironment = "sandbox" | "shadow" | "production";
```

The SDK API is **identical** across all three. Environment is a **label** for logs and recorder events — it does **not** by itself disable real network calls.

For failure injection without real posts, use the [mock provider](../mock-provider.md) and [scenarios](../mock-provider.md).

---

## Meanings

| Environment | Typical use |
|-------------|-------------|
| **sandbox** | Mock provider · no real credentials required · local mock, CI |
| **shadow** | Live credentials · dry-run / dual-write style labeling · exercise real OAuth/APIs carefully |
| **production** | Real platform APIs · real posts |

---

## On the SDK

```ts
import { createSocialSDK, createMockProvider, createXProvider } from "social-sdk";

// Sandbox — mock only
const sandbox = createSocialSDK({
  providers: [createMockProvider()],
  /* storage, credentials… */
  environment: "sandbox",
  devtools: true,
});

// Production — real providers + BYO credentials
const prod = createSocialSDK({
  providers: [createXProvider() /* … */],
  credentials: {
    x: {
      clientId: process.env.X_CLIENT_ID!,
      clientSecret: process.env.X_CLIENT_SECRET!,
      redirectUri: process.env.X_REDIRECT_URI!,
    },
  },
  environment: "production",
});

console.log(sandbox.environment); // "sandbox"
```

Default when omitted: `"sandbox"` (applied at init for recorder/logging).

`devtools: { environment: "shadow" }` can override the stamp on recorder events.

---

## Persisted label (optional)

You can keep a project-level label under:

```
.social-sdk/environment.json
→ { "active": "sandbox" | "shadow" | "production", "updatedAt": … }
```

This does **not** rewrite your app’s `createSocialSDK` config — align process env and provider wiring yourself.

---

## Practical switching

| Goal | Approach |
|------|----------|
| No real posts | `createMockProvider()` + `environment: "sandbox"` |
| Failure injection | Scenarios on mock — [mock provider](../mock-provider.md) |
| Real OAuth, careful publish | Real providers + `shadow` label; gate publish in your app |
| Live traffic | Real providers + `production` + durable [storage](../core/storage-production.md) |

CLI `doctor` / `health` may surface `SOCIAL_SDK_ENV` / `NODE_ENV` for readiness heuristics — [CLI doctor](../tooling/cli-doctor.md).

---

## Related

- [client-config](../core/client-config.md)
- [testing](./testing.md)
