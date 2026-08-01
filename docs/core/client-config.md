# Client config (`SocialSDKConfig`)

Deep reference for every field on `createSocialSDK(config)`. Parent overview: [Client](../client.md).

```ts
import {
  createSocialSDK,
  createXProvider,
  createMockProvider,
  createFilesystemTokenStorage,
  createFilesystemSessionStore,
} from "social-sdk";

const social = createSocialSDK({
  providers: [createMockProvider(), createXProvider()],
  storage: createFilesystemTokenStorage(),
  sessionStore: createFilesystemSessionStore(),
  credentials: {
    mock: {
      clientId: "mock",
      clientSecret: "mock",
      redirectUri: "http://localhost:3000/api/auth/callback/mock",
    },
    x: {
      clientId: process.env.X_CLIENT_ID!,
      clientSecret: process.env.X_CLIENT_SECRET!,
      redirectUri: process.env.X_REDIRECT_URI!,
    },
  },
  organizationId: "org_default",
  environment: "sandbox",
  devtools: true,
  debug: true,
  defaultTimeoutMs: 30_000,
});
```

You bring your own platform credentials. The SDK talks to official provider APIs directly — there is no hosted proxy. Runtime: **Node.js 20+**, ESM.

---

## Field reference

| Field | Type | Required | Default / notes |
|-------|------|----------|-----------------|
| `providers` | `SocialProvider[]` | **Yes** | At least one. Duplicate platform IDs throw `configuration_error`. |
| `storage` | `TokenStorage` | Recommended | Persists `ConnectedAccount`s. Required for list/get/refresh/validate/disconnect/reconnect and for publish. |
| `sessionStore` | `OAuthSessionStore` | No | Pending OAuth (`state` + PKCE). Defaults to in-memory if omitted. |
| `credentials` | `PlatformCredentials` | For OAuth | Map of platform → `OAuthCredentials`. |
| `organizationId` | `string` | No | Default org scope for `auth.list` / connect. |
| `logger` | `Logger` | No | `(event: LogEvent) => void` |
| `logLevel` | `LogLevel` | No | `"debug" \| "info" \| "warn" \| "error" \| "silent"` |
| `debug` | `boolean` | No | Forces log level `debug` |
| `verbose` | `boolean` | No | Forces log level `info` (unless `debug`) |
| `retry` | `Partial<RetryConfig>` | No | **Typed but not wired** through `createSocialSDK` today |
| `defaultTimeoutMs` | `number` | No | Default publish timeout passed to providers |
| `devtools` | `boolean \| DevtoolsOptions` | No | Enables filesystem recorder |
| `environment` | `SdkEnvironment` | No | `"sandbox"` (label only — does not change API behavior) |
| `recorder` | `DevtoolsRecorder` | No | Advanced override; usually set via `devtools: true` |

---

## `providers`

Array of provider instances from packages such as `createMockProvider()`, `createXProvider()`, `createBlueskyProvider()`, `createInstagramProvider()`, `createFacebookProvider()`.

```ts
providers: [
  createMockProvider({ latencyMs: 25 }),
  createXProvider(),
]
```

- Empty array → throws `configuration_error` at init.
- Registry rejects duplicate platform IDs.

See [Providers overview](../providers/overview.md) and [client API](./client-api.md).

---

## `storage` / `sessionStore`

| Adapter | Use |
|---------|-----|
| `createMemoryTokenStorage` / `createMemorySessionStore` | Tests, single process |
| `createFilesystemTokenStorage` / `createFilesystemSessionStore` | Local dev (`.social-sdk/tokens`, `.social-sdk/sessions`) |
| Custom | Production Postgres/Redis — [storage-production](./storage-production.md) |

Details: [storage-adapters](./storage-adapters.md), parent [Storage](../storage.md).

---

## `credentials`

```ts
interface OAuthCredentials {
  clientId: string;
  clientSecret?: string;
  redirectUri: string;
  scopes?: string[];
}

type PlatformCredentials = {
  [platform: string]: OAuthCredentials | undefined;
};
```

`connect` / `handleCallback` / `refresh` require `credentials[platform]`. Missing credentials → `configuration_error`.

Redirect URIs must match what you registered in each platform’s developer console (BYO apps).

---

## `organizationId`

Optional multi-tenant default. Used when:

- `auth.connect` omits `organizationId` in options
- `auth.list()` is called without an argument

See [oauth-multi-account](./oauth-multi-account.md).

---

## Logging: `logger`, `logLevel`, `debug`, `verbose`

```ts
interface LogEvent {
  level: LogLevel;
  message: string;
  timestamp: number;
  correlationId?: string;
  platform?: string;
  operation?: string;
  requestId?: string;
  durationMs?: number;
  retries?: number;
  data?: Record<string, unknown>;
}

type Logger = (event: LogEvent) => void;
```

Priority when resolving level:

1. `debug: true` → `debug`
2. else `verbose: true` → `info`
3. else `logLevel`
4. else library default

With `devtools: true`, logs are also composed into the recorder (tokens masked).

---

## `retry`

```ts
interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  jitter: boolean;
  retryableStatuses: number[];
}
```

Accepted on `SocialSDKConfig` for forward compatibility, but **not applied** by `createSocialSDK` today. Provider HTTP clients may still use their own retry settings. Prefer handling `retryable` on `SocialError` in your app — [errors-handling](./errors-handling.md).

---

## `defaultTimeoutMs`

Passed into each platform publish as `timeoutMs` when the create call does not set its own. Create input max is `300_000` ms (Zod). See [publishing-idempotency](./publishing-idempotency.md).

---

## `devtools`

```ts
interface DevtoolsOptions {
  cwd?: string;              // default process.cwd()
  console?: boolean;         // mirror to console
  environment?: SdkEnvironment;
  captureBodies?: boolean;   // default true
}
```

- `devtools: true` → filesystem `DevtoolsRecorder` writing `.social-sdk/logs.jsonl`
- Object form overrides `cwd`, console mirroring, environment stamp, body capture
- Inspect logs with `npx social-sdk inspect` — [CLI](../cli.md)
- OAuth diagnostics: `npx social-sdk doctor` — [doctor](../tooling/devtools-doctor.md)

---

## `environment`

```ts
type SdkEnvironment = "sandbox" | "shadow" | "production";
```

| Value | Intended meaning (label) |
|-------|--------------------------|
| `sandbox` | Mock / no real credentials |
| `shadow` | Live credentials, dry-run / dual-write style labeling |
| `production` | Real APIs, real posts |

Stamped on recorder/timeline events and exposed as `social.environment`. **Does not** disable network calls by itself — choose providers and credentials accordingly. See [environments](../guides/environments.md).

---

## `recorder`

Optional custom `DevtoolsRecorder`:

```ts
interface DevtoolsRecorder {
  recordRequest(request: …): void | Promise<void>;
  recordTimeline(event: …): void | Promise<void>;
  recordLog(event: LogEvent): void | Promise<void>;
}
```

If you pass `recorder` explicitly, `devtools: true` will not replace it. Usually prefer `devtools: true`.

---

## Related

- [client-api](./client-api.md) — methods on the returned instance
- [Client](../client.md) — summary guide
- [Installation](../installation.md) — packages and env vars
