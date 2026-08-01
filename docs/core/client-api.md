# Client API surface

Every method on the object returned by `createSocialSDK`. Config fields: [client-config](./client-config.md). Parent: [Client](../client.md).

```ts
import { createSocialSDK } from "social-sdk";

const social = createSocialSDK({ /* … */ });
```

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

---

## `auth.*`

```ts
interface AuthApi {
  connect(platform: PlatformId, options?: AuthConnectOptions): Promise<AuthConnectResult>;
  handleCallback(input: AuthHandleCallbackInput): Promise<ConnectedAccount>;
  refresh(accountId: string): Promise<ConnectedAccount>;
  disconnect(accountId: string): Promise<void>;
  validate(accountId: string): Promise<{ valid: boolean; account?: ConnectedAccount }>;
  list(organizationId?: string): Promise<ConnectedAccount[]>;
  get(accountId: string): Promise<ConnectedAccount | null>;
  reconnect(accountId: string, options?: AuthConnectOptions): Promise<AuthConnectResult>;
}
```

| Method | Deep dive |
|--------|-----------|
| `connect` | [oauth-connect](./oauth-connect.md) |
| `handleCallback` | [oauth-callback](./oauth-callback.md) |
| `refresh` / `validate` / `disconnect` / `reconnect` | [oauth-tokens](./oauth-tokens.md) |
| `list` / `get` | [oauth-multi-account](./oauth-multi-account.md) |

### Example

```ts
const { authorizationUrl, state } = await social.auth.connect("x", {
  scopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
  organizationId: "org_123",
});

const account = await social.auth.handleCallback({
  platform: "x",
  code,
  state,
});

const { valid } = await social.auth.validate(account.id);
const accounts = await social.auth.list("org_123");
```

`refresh`, `disconnect`, `validate`, `list`, `get`, and `reconnect` require `storage` or throw `configuration_error`.

---

## `posts.*`

```ts
interface PostsApi {
  create(input: CreatePostInput): Promise<CreatePostResult>;
  delete(input: DeletePostInput): Promise<DeletePostResult>;
}
```

| Method | Deep dive |
|--------|-----------|
| `create` | [publishing-create](./publishing-create.md), [media](./publishing-media.md), [overrides](./publishing-overrides.md), [idempotency](./publishing-idempotency.md) |
| `delete` | [publishing-delete](./publishing-delete.md) |

### Example

```ts
const result = await social.posts.create({
  platforms: ["x", "bluesky"],
  text: "Hello from social-sdk",
  idempotencyKey: "post-42",
  timeoutMs: 30_000,
});

await social.posts.delete({
  platform: "x",
  postId: result.results[0]!.postId!,
});
```

---

## `capabilities(accountOrPlatform)`

```ts
const caps = await social.capabilities("instagram");
// or
const capsForAccount = await social.capabilities(account);
```

Returns `PlatformCapabilities`: post limits (chars, images, MIME types), auth flags (PKCE, refresh, account types), feature flags (delete, analytics, webhooks, …).

Use before building composers and media pickers. See [Capabilities](../capabilities.md).

---

## `providers` registry

```ts
interface ProviderRegistry {
  ids(): PlatformId[];
  list(): SocialProvider[];
  get(platform: PlatformId): SocialProvider; // throws if missing
  has(platform: PlatformId): boolean;
}
```

```ts
social.providers.ids();        // ["mock", "x"]
social.providers.has("x");     // true
social.providers.get("x");     // SocialProvider
social.providers.list();       // SocialProvider[]
```

---

## `provider(platform)`

Escape hatch to the raw `SocialProvider` (same as `providers.get`):

```ts
const x = social.provider("x");
await x.publish(account, { text: "Direct publish" });
```

Use when you need provider-specific behavior not exposed on `posts.*`. Prefer the unified APIs for normal apps.

---

## `environment`

Value from config (default `"sandbox"` when omitted at init):

```ts
social.environment; // "sandbox" | "shadow" | "production" | undefined
```

Label only — see [environments](../guides/environments.md).

---

## `recorder`

Present when `devtools` is enabled (or a custom `recorder` was passed):

```ts
social.recorder?.recordTimeline({
  event: "sdk_init",
  severity: "info",
  message: "custom note",
});
```

Usually you leave recording to the SDK. CLI: [CLI](../cli.md).

---

## Related

- [client-config](./client-config.md)
- [OAuth](../oauth.md)
- [Publishing](../publishing.md)
