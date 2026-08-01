# Client reference

`createSocialSDK` (alias `SocialSDK`) is the single entry point. It returns a `SocialSDK` instance with auth, posts, capabilities, and a provider registry.

**In this section:** [Configuration](./core/client-config.md) · [API surface](./core/client-api.md)

```ts
import { createSocialSDK } from "social-sdk";

const social = createSocialSDK(config);
```

## Config: `SocialSDKConfig`

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `providers` | `SocialProvider[]` | **Yes** | At least one provider. Duplicate platform IDs throw `configuration_error`. |
| `storage` | `TokenStorage` | Recommended | Persists connected accounts. Required for list/get/refresh/validate/disconnect/reconnect and for publish. |
| `sessionStore` | `OAuthSessionStore` | No | Pending OAuth sessions (`state` + PKCE). Defaults to in-memory if omitted. |
| `credentials` | `PlatformCredentials` | For OAuth | Map of platform → `{ clientId, clientSecret?, redirectUri, scopes? }`. |
| `organizationId` | `string` | No | Default org scope for `auth.list` / connect. |
| `logger` | `Logger` | No | `(event: LogEvent) => void` |
| `logLevel` | `"debug" \| "info" \| "warn" \| "error" \| "silent"` | No | Log verbosity |
| `debug` | `boolean` | No | Forces log level `debug` |
| `verbose` | `boolean` | No | Forces log level `info` (unless `debug`) |
| `retry` | `Partial<RetryConfig>` | No | **Typed but not wired** through `createSocialSDK` today |
| `defaultTimeoutMs` | `number` | No | Default publish timeout passed to providers |
| `devtools` | `boolean \| DevtoolsOptions` | No | Enables filesystem recorder (see [CLI](./cli.md)) |
| `environment` | `"sandbox" \| "shadow" \| "production"` | No | Default `"sandbox"`. Label for logs/recorder — does not change API behavior |
| `recorder` | `DevtoolsRecorder` | No | Advanced override; usually set via `devtools: true` |

### Credentials shape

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

### Devtools options

```ts
interface DevtoolsOptions {
  cwd?: string;              // default process.cwd()
  console?: boolean;         // mirror to console
  environment?: SdkEnvironment;
  captureBodies?: boolean;
}
```

## Return type: `SocialSDK`

```ts
interface SocialSDK {
  auth: AuthApi;
  posts: PostsApi;
  capabilities(accountOrPlatform: ConnectedAccount | PlatformId): Promise<PlatformCapabilities>;
  providers: ProviderRegistry;
  provider(platform: PlatformId): SocialProvider;
  environment: SdkEnvironment | undefined;
  recorder?: DevtoolsRecorder;
}
```

| Member | Description |
|--------|-------------|
| `auth` | Connect, callback, refresh, disconnect, validate, list, get, reconnect — [OAuth](./oauth.md) |
| `posts` | `create` / `delete` — [Publishing](./publishing.md) |
| `capabilities` | Runtime limits and feature flags — [Capabilities](./capabilities.md) |
| `providers` | Registry: `ids()`, `list()`, `get()`, `has()` |
| `provider(platform)` | Escape hatch to the raw `SocialProvider` |
| `environment` | Value from config (default `"sandbox"`) |
| `recorder` | Present when `devtools` is enabled |

### Provider registry

```ts
social.providers.ids();           // PlatformId[]
social.providers.has("x");        // boolean
social.providers.get("x");        // SocialProvider (throws if missing)
social.providers.list();          // SocialProvider[]
social.provider("x");             // same as providers.get
```

## Full example

```ts
import {
  createSocialSDK,
  createXProvider,
  createBlueskyProvider,
  createMockProvider,
  createFilesystemTokenStorage,
  createFilesystemSessionStore,
} from "social-sdk";

const social = createSocialSDK({
  providers: [
    createMockProvider(),
    createXProvider(),
    createBlueskyProvider(),
  ],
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
    bluesky: {
      clientId: process.env.BLUESKY_CLIENT_ID ?? "bluesky",
      clientSecret: process.env.BLUESKY_CLIENT_SECRET ?? "bluesky",
      redirectUri: process.env.BLUESKY_REDIRECT_URI!,
    },
  },
  organizationId: "org_default",
  environment: "sandbox",
  devtools: true,
  debug: true,
  defaultTimeoutMs: 30_000,
});

await social.capabilities("x");
console.log(social.environment); // "sandbox"
```

## Auth API (summary)

| Method | Returns |
|--------|---------|
| `auth.connect(platform, options?)` | `{ authorizationUrl, state, codeVerifier?, expiresAt }` |
| `auth.handleCallback({ platform, code, state })` | `ConnectedAccount` |
| `auth.refresh(accountId)` | `ConnectedAccount` |
| `auth.validate(accountId)` | `{ valid, account? }` |
| `auth.reconnect(accountId, options?)` | Same as `connect` |
| `auth.disconnect(accountId)` | `void` |
| `auth.list(organizationId?)` | `ConnectedAccount[]` |
| `auth.get(accountId)` | `ConnectedAccount \| null` |

Details: [OAuth](./oauth.md).

## Posts API (summary)

| Method | Returns |
|--------|---------|
| `posts.create(input)` | `CreatePostResult` (partial success per platform) |
| `posts.delete(input)` | `DeletePostResult` (errors rethrown from provider) |

Details: [Publishing](./publishing.md).

## Related

- [Storage](./storage.md)
- [Errors](./errors.md)
- [CLI](./cli.md)
- [Architecture](./architecture.md)
