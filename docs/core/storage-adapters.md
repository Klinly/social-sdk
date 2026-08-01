# Storage adapters (memory + filesystem)

Built-in `TokenStorage` and `OAuthSessionStore` implementations. Parent: [Storage](../storage.md). Production custom stores: [storage-production](./storage-production.md).

social-sdk persists two kinds of state:

1. **Connected accounts + tokens** — `TokenStorage`
2. **Pending OAuth sessions** (CSRF `state`, PKCE `codeVerifier`) — `OAuthSessionStore`

---

## Interfaces

```ts
interface TokenStorage {
  save(account: ConnectedAccount): Promise<void>;
  get(accountId: string): Promise<ConnectedAccount | null>;
  getByPlatform(platform: PlatformId): Promise<ConnectedAccount[]>;
  list(organizationId?: string): Promise<ConnectedAccount[]>;
  update(accountId: string, patch: Partial<ConnectedAccount>): Promise<ConnectedAccount>;
  delete(accountId: string): Promise<void>;
}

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

Without `storage`, auth mutation/query methods that need accounts throw `configuration_error`, and publish cannot resolve accounts. If you omit `sessionStore`, an **in-memory** store is used automatically.

---

## Memory adapters

```ts
import {
  createMemoryTokenStorage,
  createMemorySessionStore,
  createSocialSDK,
  createMockProvider,
} from "social-sdk";

const storage = createMemoryTokenStorage();
const sessionStore = createMemorySessionStore();

const social = createSocialSDK({
  providers: [createMockProvider()],
  storage,
  sessionStore,
  credentials: {
    mock: {
      clientId: "mock",
      clientSecret: "mock",
      redirectUri: "http://localhost:3000/callback/mock",
    },
  },
});
```

In-process `Map`s. Lost on restart. Fine for Vitest and short-lived scripts. **Not** for multi-instance OAuth (callback may hit another process).

---

## Filesystem adapters

```ts
import {
  createFilesystemTokenStorage,
  createFilesystemSessionStore,
} from "social-sdk";

const storage = createFilesystemTokenStorage({
  directory: "./.social-sdk/tokens", // default under cwd
});

const sessionStore = createFilesystemSessionStore("./.social-sdk/sessions");
// omit arg → {cwd}/.social-sdk/sessions
```

| Store | Layout |
|-------|--------|
| Tokens | One JSON file per account: `{directory}/{safeAccountId}.json` |
| Sessions | Files under sessions directory keyed by state |

Suitable for local development with filesystem CLI diagnostics. **Do not** use plaintext filesystem storage as your sole production secrets store.

Honor `PendingOAuthSession.expiresAt`: adapters treat expired `get` as a miss (`null`).

---

## Wiring both

```ts
const social = createSocialSDK({
  providers: [createXProvider()],
  storage: createFilesystemTokenStorage(),
  sessionStore: createFilesystemSessionStore(),
  credentials: { x: { /* BYO */ } },
  environment: "sandbox",
  devtools: true,
});
```

### Local layout with devtools

```
.social-sdk/
  tokens/
  sessions/
  logs.jsonl
  scenarios.json
  environment.json
  shares/
```

Add `.social-sdk/` to `.gitignore`.

---

## Idempotency store (internal)

`posts.create` uses `createMemoryIdempotencyStore` internally (24h TTL). Not a public `createSocialSDK` field — [publishing-idempotency](./publishing-idempotency.md).

---

## Related

- [storage-production](./storage-production.md)
- [oauth-connect](./oauth-connect.md)
- [oauth-callback](./oauth-callback.md)
