# Production `TokenStorage` (Postgres / Redis)

How to implement durable storage. Built-ins: [storage-adapters](./storage-adapters.md). Parent: [Storage](../storage.md).

The SDK never hosts your tokens. You implement `TokenStorage` (and usually a shared `OAuthSessionStore`) against your database or secrets store.

---

## Requirements checklist

| Concern | Guidance |
|---------|----------|
| Tokens at rest | Encrypt; restrict DB/secret-manager access; never commit `.social-sdk/tokens` |
| Multi-instance | Shared token + session stores so callbacks see the same pending `state` |
| TTL | Honor `PendingOAuthSession.expiresAt`; treat expired `get` as miss |
| Rotation | Prefer refresh tokens; call `auth.validate` / `refresh` on soft failures |
| Org isolation | Filter with `organizationId` on save/list; enforce in the adapter |
| Account order | `getByPlatform` order matters for publish (first account wins) |
| Audit | Log connect/disconnect without raw tokens (`maskToken` from `social-sdk`) |

---

## Postgres sketch (`TokenStorage`)

```ts
import type { TokenStorage, ConnectedAccount, PlatformId } from "social-sdk";

type Db = {
  query: <T>(sql: string, params?: unknown[]) => Promise<T[]>;
  queryOne: <T>(sql: string, params?: unknown[]) => Promise<T | null>;
};

export function createPostgresTokenStorage(db: Db): TokenStorage {
  return {
    async save(account) {
      await db.query(
        `INSERT INTO connected_accounts (id, platform, payload, organization_id, updated_at)
         VALUES ($1, $2, $3::jsonb, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           payload = EXCLUDED.payload,
           organization_id = EXCLUDED.organization_id,
           updated_at = EXCLUDED.updated_at`,
        [
          account.id,
          account.platform,
          JSON.stringify(account),
          account.organizationId ?? null,
          account.updatedAt,
        ],
      );
    },

    async get(accountId) {
      const row = await db.queryOne<{ payload: ConnectedAccount }>(
        `SELECT payload FROM connected_accounts WHERE id = $1`,
        [accountId],
      );
      return row?.payload ?? null;
    },

    async getByPlatform(platform: PlatformId) {
      const rows = await db.query<{ payload: ConnectedAccount }>(
        `SELECT payload FROM connected_accounts
         WHERE platform = $1
         ORDER BY connected_at ASC`,
        [platform],
      );
      return rows.map((r) => r.payload);
    },

    async list(organizationId) {
      if (organizationId) {
        const rows = await db.query<{ payload: ConnectedAccount }>(
          `SELECT payload FROM connected_accounts WHERE organization_id = $1`,
          [organizationId],
        );
        return rows.map((r) => r.payload);
      }
      const rows = await db.query<{ payload: ConnectedAccount }>(
        `SELECT payload FROM connected_accounts`,
      );
      return rows.map((r) => r.payload);
    },

    async update(accountId, patch) {
      const current = await this.get(accountId);
      if (!current) {
        throw new Error(`Account not found: ${accountId}`);
      }
      const next: ConnectedAccount = {
        ...current,
        ...patch,
        id: accountId,
        updatedAt: Date.now(),
      };
      await this.save(next);
      return next;
    },

    async delete(accountId) {
      await db.query(`DELETE FROM connected_accounts WHERE id = $1`, [accountId]);
    },
  };
}
```

Prefer encrypting `tokens.accessToken` / `refreshToken` columns (or the whole payload) with a KMS-backed key.

---

## Redis sketch (`OAuthSessionStore`)

Pending OAuth sessions are short-lived — Redis with TTL fits well:

```ts
import type { OAuthSessionStore, PendingOAuthSession } from "social-sdk";

type Redis = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: "PX", ttlMs: number): Promise<unknown>;
  del(key: string): Promise<unknown>;
};

export function createRedisSessionStore(redis: Redis, prefix = "oauth:"): OAuthSessionStore {
  return {
    async save(session: PendingOAuthSession) {
      const ttl = Math.max(session.expiresAt - Date.now(), 1);
      await redis.set(
        `${prefix}${session.state}`,
        JSON.stringify(session),
        "PX",
        ttl,
      );
    },

    async get(state) {
      const raw = await redis.get(`${prefix}${state}`);
      if (!raw) return null;
      const session = JSON.parse(raw) as PendingOAuthSession;
      if (session.expiresAt < Date.now()) {
        await redis.del(`${prefix}${state}`);
        return null;
      }
      return session;
    },

    async delete(state) {
      await redis.del(`${prefix}${state}`);
    },
  };
}
```

You can also store `ConnectedAccount` JSON in Redis; Postgres is usually better for multi-account listing and org filters.

---

## Wiring

```ts
import { createSocialSDK, createXProvider } from "social-sdk";

const social = createSocialSDK({
  providers: [createXProvider()],
  storage: createPostgresTokenStorage(db),
  sessionStore: createRedisSessionStore(redis),
  credentials: {
    x: {
      clientId: process.env.X_CLIENT_ID!,
      clientSecret: process.env.X_CLIENT_SECRET!,
      redirectUri: process.env.X_REDIRECT_URI!,
    },
  },
  organizationId: "org_default",
  environment: "production",
});
```

Use filesystem/memory adapters only in local `sandbox` development.

---

## Related

- [storage-adapters](./storage-adapters.md)
- [oauth-multi-account](./oauth-multi-account.md)
- [environments](../guides/environments.md)
