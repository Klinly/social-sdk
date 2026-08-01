# OAuth

social-sdk unifies the connect → callback → store → refresh → disconnect lifecycle. Providers that support browser OAuth (X, Instagram, Facebook, mock) use authorization codes (with PKCE where required). Bluesky uses an **app-password / AT Proto session** flow that reuses the same `connect` / `handleCallback` shape.

Tokens are never stored by the SDK unless you provide a [`TokenStorage`](./storage.md) adapter. Pending OAuth state lives in an [`OAuthSessionStore`](./storage.md).

**In this section:** [Connect](./core/oauth-connect.md) · [Callback](./core/oauth-callback.md) · [Tokens](./core/oauth-tokens.md) · [Multi-account](./core/oauth-multi-account.md)

## Auth API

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

### Connect options

| Field | Type | Description |
|-------|------|-------------|
| `scopes` | `string[]` | Override provider default scopes |
| `accountType` | `"personal" \| "business" \| "page" \| "organization"` | Hint for providers that care |
| `organizationId` | `string` | Multi-tenant scope on the account |
| `state` | `string` | Opaque app state (in addition to CSRF state from the provider) |

### Connect result

| Field | Type | Description |
|-------|------|-------------|
| `authorizationUrl` | `string` | Send the user here |
| `state` | `string` | Must round-trip to `handleCallback` |
| `codeVerifier` | `string?` | PKCE; also persisted in the session store |
| `expiresAt` | `number` | Unix ms when the pending session expires |

## Standard OAuth flow

```mermaid
sequenceDiagram
  participant App
  participant SDK
  participant Store as SessionStore
  participant Tokens as TokenStorage
  participant Provider as Platform

  App->>SDK: auth.connect(platform)
  SDK->>Provider: oauth.start (PKCE if supported)
  SDK->>Store: save pending session (state, codeVerifier)
  SDK-->>App: authorizationUrl, state
  App->>Provider: redirect user
  Provider-->>App: ?code&state
  App->>SDK: auth.handleCallback({ platform, code, state })
  SDK->>Store: get(state), delete
  SDK->>Provider: exchange code → tokens + profile
  SDK->>Tokens: save(ConnectedAccount)
  SDK-->>App: ConnectedAccount
```

### Example

```ts
const { authorizationUrl, state } = await social.auth.connect("x", {
  scopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
  accountType: "personal",
  organizationId: "org_123",
});

// HTTP handler: redirect(authorizationUrl)
// Callback handler:
const account = await social.auth.handleCallback({
  platform: "x",
  code: req.query.code,
  state: req.query.state,
});
```

### Requirements

- `credentials[platform]` must be set for `connect` / `handleCallback`.
- Pending session is keyed by `state` and removed after callback.
- `handleCallback` persists the account only when `storage` is configured (it does not throw if storage is missing).
- `refresh`, `disconnect`, `validate`, `list`, `get`, and `reconnect` **require** `storage` or they throw `configuration_error`.

## Validate and refresh

```ts
const { valid, account } = await social.auth.validate(accountId);
// If access token expired and a refresh token exists → soft-refresh via auth.refresh
// Else → provider.oauth.validate

const refreshed = await social.auth.refresh(accountId);
```

Publish calls soft-validate/refresh before sending, so short-lived tokens often renew transparently when a refresh token is present.

## Reconnect

Starts a new connect flow using the existing account’s `accountType` and `organizationId` (merged with any options you pass):

```ts
const { authorizationUrl, state } = await social.auth.reconnect(accountId, {
  scopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
});
```

## Disconnect

Runs provider cleanup (often a no-op if the platform has no revoke endpoint), then deletes the account from storage. Missing accounts no-op.

```ts
await social.auth.disconnect(accountId);
```

## Multi-account and organizations

- Each successful callback creates a distinct `ConnectedAccount` with its own `id`.
- `auth.list()` returns all accounts; `auth.list(organizationId)` filters by org.
- Config `organizationId` is used as the default when listing without an argument.
- Pass `organizationId` on `connect` to stamp new accounts.

**Publish account selection:** `posts.create` uses the **first** connected account for each platform (`storage.getByPlatform` → `[0]`). There is no `accountId` on create today. For delete, you may pass `accountId` explicitly.

## Connected account shape

```ts
interface ConnectedAccount {
  id: string;
  platform: PlatformId;
  accountType: AccountType;
  displayName: string;
  username?: string;
  avatarUrl?: string;
  externalId: string;
  organizationId?: string;
  tokens: TokenSet;
  connectedAt: number;
  updatedAt: number;
}

interface TokenSet {
  accessToken: string;
  refreshToken?: string;
  tokenType: "bearer" | "oauth1" | "app_password" | "session";
  expiresAt?: number;
  scopes?: string[];
  metadata?: Record<string, string>;
}
```

## Bluesky: app password

Bluesky does not use classic browser OAuth in this SDK. `connect` redirects to **your** `redirectUri` with `flow=app_password`. Your UI collects handle + app password, encodes them as the `code`, then calls `handleCallback`.

### Redirect / callback flow

1. `auth.connect("bluesky")` → URL on your redirect with `state`, `platform=bluesky`, `flow=app_password`
2. Your page collects `identifier` + `appPassword`
3. Encode payload as base64url JSON and treat it as `code`:

```ts
import { encodeCredentialsCode } from "@social-sdk/bluesky";
// or helpers re-exported where available

const code = encodeCredentialsCode({
  identifier: "you.bsky.social",
  appPassword: process.env.BLUESKY_APP_PASSWORD!,
});

const account = await social.auth.handleCallback({
  platform: "bluesky",
  code,
  state,
});
```

4. Provider calls `com.atproto.server.createSession` and stores session JWTs (`tokenType: "session"`).

You still need a `credentials.bluesky` entry (`clientId`, `redirectUri`, …) so core auth plumbing can run; real auth is identifier + app password.

### Direct login (trusted server)

```ts
import { loginWithAppPassword } from "social-sdk";
// signature: loginWithAppPassword(config, options)

const { account /*, … */ } = await loginWithAppPassword(
  {}, // BlueskyProviderConfig
  {
    identifier: "you.bsky.social",
    appPassword: process.env.BLUESKY_APP_PASSWORD!,
    organizationId: "org_123",
  },
);

await storage.save(account);
```

See [Bluesky provider](./providers/bluesky.md).

## Storage reminders

| Adapter | Use |
|---------|-----|
| `createMemoryTokenStorage` / `createMemorySessionStore` | Tests, single process |
| `createFilesystemTokenStorage` / `createFilesystemSessionStore` | Local dev (`.social-sdk/tokens`, `.social-sdk/sessions`) |
| Custom `TokenStorage` / `OAuthSessionStore` | Production (Postgres, Redis, …) |

Details: [Storage](./storage.md).

## Common errors

| Code | When |
|------|------|
| `configuration_error` | Missing credentials or storage |
| `oauth_error` | State mismatch, exchange failure |
| `invalid_token` / `token_expired` | Validation / refresh failures |
| `missing_permission` | Scope assertion failed |

See [Errors](./errors.md) and [Troubleshooting](./troubleshooting.md).

## Related

- [Client](./client.md)
- [CLI doctor](./cli.md#doctor)
- [CLI `doctor`](./cli.md)
