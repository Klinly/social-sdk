# Storage

social-sdk persists two kinds of state:

1. **Connected accounts + tokens** — `TokenStorage`
2. **Pending OAuth sessions** (CSRF `state`, PKCE `codeVerifier`) — `OAuthSessionStore`

The SDK ships memory and filesystem adapters. Production apps should implement the interfaces against their own database or secrets store.

**In this section:** [Adapters](./core/storage-adapters.md) · [Production](./core/storage-production.md)

## TokenStorage

```ts
interface TokenStorage {
  save(account: ConnectedAccount): Promise<void>;
  get(accountId: string): Promise<ConnectedAccount | null>;
  getByPlatform(platform: PlatformId): Promise<ConnectedAccount[]>;
  list(organizationId?: string): Promise<ConnectedAccount[]>;
  update(accountId: string, patch: Partial<ConnectedAccount>): Promise<ConnectedAccount>;
  delete(accountId: string): Promise<void>;
}
```

Used by:

- `auth.handleCallback` (save)
- `auth.get` / `list` / `refresh` / `validate` / `disconnect` / `reconnect`
- `posts.create` / `delete` (resolve account)

Without storage, auth mutation/query methods that need accounts throw `configuration_error`, and publish cannot resolve accounts.

### Memory adapter

```ts
import { createMemoryTokenStorage } from "social-sdk";

const storage = createMemoryTokenStorage();
```

In-process `Map`. Lost on restart. Fine for tests and short-lived scripts.

### Filesystem adapter

```ts
import { createFilesystemTokenStorage } from "social-sdk";

const storage = createFilesystemTokenStorage({
  directory: "./.social-sdk/tokens", // optional; this is the default under cwd
});
```

Writes one JSON file per account under `{directory}/{safeAccountId}.json` (default root: `{cwd}/.social-sdk/tokens`). Suitable for local development with filesystem CLI diagnostics. **Do not** use plaintext filesystem storage as your sole production secrets store.

## OAuthSessionStore

```ts
interface PendingOAuthSession {
  id: string;
  platform: PlatformId;
  state: string;
  codeVerifier?: string;
  redirectUri: string;
  scopes: string[];
  organizationId?: string;
  accountType?: AccountType;
  createdAt: number;
  expiresAt: number;
  metadata?: Record<string, string>;
}

interface OAuthSessionStore {
  save(session: PendingOAuthSession): Promise<void>;
  get(state: string): Promise<PendingOAuthSession | null>; // null if expired
  delete(state: string): Promise<void>;
}
```

If you omit `sessionStore` on `createSocialSDK`, an in-memory store is used. That breaks OAuth across multiple server processes or restarts — use filesystem or a shared store in real apps.

### Memory

```ts
import { createMemorySessionStore } from "social-sdk";

const sessionStore = createMemorySessionStore();
```

### Filesystem

```ts
import { createFilesystemSessionStore } from "social-sdk";

const sessionStore = createFilesystemSessionStore("./.social-sdk/sessions");
// or omit arg → {cwd}/.social-sdk/sessions
```

## Wiring both

```ts
const social = createSocialSDK({
  providers: [createXProvider()],
  storage: createFilesystemTokenStorage(),
  sessionStore: createFilesystemSessionStore(),
  credentials: { x: { /* … */ } },
});
```

## Idempotency store (internal)

`posts.create` uses `createMemoryIdempotencyStore` internally (default TTL 24h). It is not a public config field on `createSocialSDK`. There is no durable idempotency adapter in-tree — see [Publishing](./publishing.md).

## Production guidance

| Concern | Guidance |
|---------|----------|
| Tokens at rest | Encrypt; restrict DB/secret-manager access; never commit `.social-sdk/tokens` |
| Multi-instance | Shared `TokenStorage` + shared `OAuthSessionStore` (Redis/Postgres) so callbacks hit the same state |
| TTL | Honor `PendingOAuthSession.expiresAt`; filesystem/memory adapters treat expired `get` as miss |
| Rotation | Prefer refresh tokens; call `auth.validate` / `refresh` on soft failures |
| Org isolation | Filter with `organizationId` on save/list; enforce in your adapter |
| Account order | `getByPlatform` order matters for publish (first account wins) |
| Audit | Log account connect/disconnect without logging raw tokens (`maskToken` from utils) |

### Custom adapter sketch

```ts
import type { TokenStorage, ConnectedAccount, PlatformId } from "social-sdk";

export function createPostgresTokenStorage(db: Db): TokenStorage {
  return {
    async save(account) {
      await db.accounts.upsert(account);
    },
    async get(accountId) {
      return db.accounts.findById(accountId);
    },
    async getByPlatform(platform: PlatformId) {
      return db.accounts.findByPlatform(platform);
    },
    async list(organizationId) {
      return db.accounts.list(organizationId);
    },
    async update(accountId, patch) {
      return db.accounts.update(accountId, patch);
    },
    async delete(accountId) {
      await db.accounts.delete(accountId);
    },
  };
}
```

## Local filesystem layout

When using filesystem adapters and devtools together:

```
.social-sdk/
  tokens/           # createFilesystemTokenStorage
  sessions/         # createFilesystemSessionStore
  logs.jsonl        # createDevtoolsRecorder (devtools: true)
  scenarios.json    # mock failure scenarios
  scenarios.json    # mock failure scenarios
  shares/           # redacted debug bundles
```

Add `.social-sdk/` to `.gitignore`.

## Related

- [OAuth](./oauth.md)
- [Client](./client.md)
- [CLI](./cli.md)
