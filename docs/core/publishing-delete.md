# `posts.delete`

Delete a post for a single platform/account. Parent: [Publishing](../publishing.md).

---

## Signature

```ts
delete(input: DeletePostInput): Promise<DeletePostResult>

interface DeletePostInput {
  platform: PlatformId;
  postId: string;
  accountId?: string; // else first account for platform
}

interface DeletePostResult {
  success: boolean;
  platform: PlatformId;
  postId: string;
  error?: SocialError;
  raw?: unknown;
}
```

---

## Behavior

1. Resolve account: `storage.get(accountId)` if provided, else first from `getByPlatform(platform)`.
2. Missing storage / account → throws `configuration_error` / `not_found`.
3. `provider.delete(account, input)`.
4. Unlike create, provider delete errors are **rethrown** (as `SocialError` when applicable).
5. With devtools: timeline `post_deleted` or `error`.

Check `capabilities(platform).features.delete` (or equivalent feature flags) before offering delete in UI. All current providers (mock, x, bluesky, instagram, facebook) support delete.

---

## Example

```ts
try {
  const deleted = await social.posts.delete({
    platform: "x",
    postId: "1234567890",
    accountId: optionalAccountId,
  });
  console.log(deleted.success, deleted.postId);
} catch (err) {
  if (isSocialError(err)) {
    console.error(err.code, err.message);
  }
  throw err;
}
```

### Bluesky `postId`

Use the AT Proto URI (or the id returned from create) as documented by the Bluesky provider — [providers/bluesky](../providers/bluesky.md).

---

## Account selection

| `accountId` | Resolution |
|-------------|------------|
| omitted | First account for `platform` |
| set | Exact account; `not_found` if missing |

This is the main way to target a non-default account for delete (create has no `accountId` today).

---

## Related

- [publishing-create](./publishing-create.md)
- [oauth-multi-account](./oauth-multi-account.md)
- [errors-handling](./errors-handling.md)
- [Capabilities](../capabilities.md)
