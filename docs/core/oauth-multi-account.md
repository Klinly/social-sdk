# Multi-account and organizations

How `auth.list` / `auth.get`, `organizationId`, and account types work. Parent: [OAuth](../oauth.md).

---

## `auth.list` / `auth.get`

```ts
list(organizationId?: string): Promise<ConnectedAccount[]>
get(accountId: string): Promise<ConnectedAccount | null>
```

Both require `storage`.

```ts
const all = await social.auth.list();
const orgOnly = await social.auth.list("org_123");
const one = await social.auth.get(accountId); // null if missing
```

### Organization resolution for `list`

| Call | Behavior |
|------|----------|
| `list()` | Uses config `organizationId` when set; otherwise storage-defined “all” (adapter-dependent) |
| `list("org_123")` | Filters to that org |

Stamp accounts at connect time:

```ts
await social.auth.connect("x", { organizationId: "org_123" });
// or default via createSocialSDK({ organizationId: "org_123", … })
```

Adapters should enforce org isolation on `list` / `save` in production — [storage-production](./storage-production.md).

---

## Account types

```ts
type AccountType = "personal" | "business" | "page" | "organization";
```

Pass `accountType` on `connect` / `reconnect`. It is stored on the pending session and applied to the resulting `ConnectedAccount`.

| Platform | Typical type |
|----------|----------------|
| X | `personal` |
| Bluesky | `personal` |
| Instagram | `business` (Meta business + IG) |
| Facebook | `page` |
| Mock | any |

Check `await social.capabilities(platform)` → `auth` / `accountTypes` before offering choices in UI.

---

## Multiple accounts per platform

Each successful callback creates a distinct `ConnectedAccount` with its own `id`.

**Publish selection today:** `posts.create` uses the **first** account returned by `storage.getByPlatform(platform)`. There is no `accountId` on create.

Options:

1. Order accounts in your `TokenStorage.getByPlatform` so the desired account is first.
2. Escape hatch: `social.provider(platform).publish(account, input)`.
3. For **delete**, pass `accountId` explicitly — [publishing-delete](./publishing-delete.md).

```ts
const xAccounts = await storage.getByPlatform("x");
const chosen = xAccounts.find((a) => a.username === "mybrand")!;
await social.provider("x").publish(chosen, { text: "Hello" });
```

---

## Example: tenant-scoped listing

```ts
import { createSocialSDK, createXProvider, createMemoryTokenStorage } from "social-sdk";

const storage = createMemoryTokenStorage();
const social = createSocialSDK({
  providers: [createXProvider()],
  storage,
  credentials: { x: { /* … */ } },
  organizationId: "org_default",
});

// After several connects with different organizationId values:
const tenantA = await social.auth.list("org_a");
const tenantB = await social.auth.list("org_b");
```

---

## Related

- [oauth-connect](./oauth-connect.md)
- [oauth-callback](./oauth-callback.md) — `ConnectedAccount` shape
- [storage-adapters](./storage-adapters.md)
- [publishing-create](./publishing-create.md)
