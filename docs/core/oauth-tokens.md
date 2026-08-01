# Tokens: refresh, validate, disconnect, reconnect

Lifecycle after a successful [callback](./oauth-callback.md). Parent: [OAuth](../oauth.md).

All methods below require `storage` on `createSocialSDK` or they throw `configuration_error`.

---

## `auth.validate(accountId)`

```ts
validate(accountId: string): Promise<{ valid: boolean; account?: ConnectedAccount }>
```

Soft health check:

1. Loads the account from storage (`not_found` if missing).
2. If the access token is expired **and** a refresh token exists → calls `auth.refresh`, returns `{ valid: true, account }` when refresh succeeds.
3. Otherwise → `provider.oauth.validate(account)`.

```ts
const { valid, account } = await social.auth.validate(accountId);
if (!valid) {
  const { authorizationUrl } = await social.auth.reconnect(accountId);
  // send user to re-authorize
}
```

`posts.create` calls validate (soft) before each platform publish so short-lived tokens often renew transparently when a refresh token is present.

---

## `auth.refresh(accountId)`

```ts
refresh(accountId: string): Promise<ConnectedAccount>
```

Explicit token refresh:

1. Load account; require credentials for its platform.
2. `provider.oauth.refresh({ credentials, tokens, accountId })`.
3. `storage.update` with new `tokens`.
4. Timeline event `token_refreshed` when devtools recorder is on.

```ts
const refreshed = await social.auth.refresh(accountId);
console.log(refreshed.tokens.expiresAt);
```

### Expiry

`TokenSet.expiresAt` is Unix ms. Helpers in `@social-sdk/oauth` include `isTokenExpired`. Prefer `validate` over blind retries on `token_expired` — see [errors-handling](./errors-handling.md).

| Situation | Action |
|-----------|--------|
| Expired + refresh token | `validate` or `refresh` |
| Expired, no refresh token | `reconnect` |
| Revoked / invalid | `reconnect` |
| Expiring within 24h | Wire refresh; check [OAuth Doctor](../tooling/devtools-doctor.md) |

---

## `auth.disconnect(accountId)`

```ts
disconnect(accountId: string): Promise<void>
```

1. If account missing → **no-op** (returns).
2. `provider.oauth.disconnect(account, credentials?)` (often a no-op if the platform has no revoke endpoint).
3. `storage.delete(accountId)`.

```ts
await social.auth.disconnect(accountId);
```

---

## `auth.reconnect(accountId, options?)`

```ts
reconnect(
  accountId: string,
  options?: AuthConnectOptions,
): Promise<AuthConnectResult>
```

Starts a **new** `connect` using the existing account’s `accountType` and `organizationId`, merged with any options you pass (options win for scopes/state/etc. where provided).

```ts
const { authorizationUrl, state } = await social.auth.reconnect(accountId, {
  scopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
});
```

After the user authorizes, call `handleCallback` as usual. You typically get a new `ConnectedAccount` id unless your storage strategy upserts by external id.

---

## Error codes

| Code | When |
|------|------|
| `configuration_error` | No storage / missing credentials |
| `not_found` | Unknown `accountId` |
| `invalid_token` / `token_expired` | Validate/refresh failures |
| `oauth_error` | Provider refresh/disconnect issues |
| `missing_permission` | Scope assertion failed |

---

## Related

- [oauth-connect](./oauth-connect.md)
- [oauth-multi-account](./oauth-multi-account.md)
- [errors-codes](./errors-codes.md)
- [devtools-doctor](../tooling/devtools-doctor.md)
