# Troubleshooting

## OAuth

### `configuration_error` on connect / callback

- Ensure `credentials[platform]` includes `clientId` and `redirectUri` (and secret where required).
- Ensure the provider is registered in `providers: […]`.
- Duplicate platform IDs in `providers` throw at client creation.

### `oauth_error` / state mismatch

- `handleCallback` `state` must match the value from `connect` (session store).
- Multi-instance servers need a **shared** `sessionStore` (filesystem or Redis) — memory store does not cross processes.
- Pending sessions expire; restart the flow if `get(state)` returns null.

### Redirect URI mismatch

- Portal redirect URI must match `credentials.*.redirectUri` **exactly** (scheme, host, path, trailing slash).
- Localhost vs `127.0.0.1` are different origins to most providers.

### Tokens not saved

- `handleCallback` only persists when `storage` is configured.
- `refresh` / `list` / `validate` / `disconnect` require storage or throw `configuration_error`.

### Instagram / Facebook connect succeeds but wrong page

- Instagram selects the first Page with an `instagram_business_account`.
- Facebook uses `defaultPageId` on `createFacebookProvider({ defaultPageId })` when set; otherwise the first page.
- Account must be a Business/Creator IG linked to a Page (IG) or a Page with `pages_manage_posts` (FB).

### Bluesky

- Not classic OAuth: your app must collect identifier + app password and pass an encoded `code`, or call `loginWithAppPassword(config, options)`.
- Still provide `credentials.bluesky` for core connect plumbing.
- Use an [app password](https://bsky.app/settings/app-passwords), not your main password.

## Publishing

### `success: false` but no thrown error

- Expected: `posts.create` aggregates per-platform failures into `results`. Check `result.results[i].error`.

### Instagram `unsupported_capability`

- Text-only posts are rejected. Attach at least one public HTTPS media URL.

### Facebook / Instagram media failures

- Local paths and Buffers are not accepted for photos — upload somewhere public (CDN/S3) and pass the URL as `media[].data`.

### Wrong account published

- Create uses the **first** account from `storage.getByPlatform(platform)`. Disconnect extras or implement ordered storage; or call `social.provider(platform).publish(account, input)`.

### Zod / `Invalid CreatePostInput`

- Thrown as a plain `Error`, not `SocialError`. Check `platforms` (min 1), `idempotencyKey` length, `timeoutMs` bounds, `altText` length.

### Idempotency “not working” across processes

- Built-in store is **in-memory** only. Use your own dedupe key at the app layer for multi-instance deploys.

## Devtools / CLI logs

### `inspect` empty

- Ensure the SDK was created with `devtools: true`.
- Confirm `.social-sdk/logs.jsonl` is being written in the process cwd.
- Run `npx social-sdk inspect` from that same cwd.

### Doctor finds no accounts

- Connect via `social.auth.connect` + `handleCallback` with filesystem token storage.
- Confirm `.social-sdk/tokens` exists.


## Rate limits and auth expiry

```ts
if (isSocialError(err) && err.code === "rate_limited") {
  await sleep(err.retryAfterMs ?? 60_000);
}
if (err.code === "token_expired" || err.code === "invalid_token") {
  await social.auth.validate(accountId);
  // or auth.reconnect(accountId)
}
```

Run `npx social-sdk doctor` for token/scope/expiry checks.

## ESM / import issues

- Node 20+.
- Use `moduleResolution` `bundler` or `node16`/`nodenext`.
- Prefer `import { createSocialSDK } from "social-sdk"` (dual CJS/ESM builds available).

## Getting more signal

1. `devtools: true` + `social-sdk inspect`  
2. `debug: true` on the client  
3. `npx social-sdk doctor` / `inspect` / `health`  
4. Share a redacted bundle from the CLI Share view  

## Related

- [Errors](./errors.md)
- [OAuth](./oauth.md)
- [Publishing](./publishing.md)
- [CLI](./cli.md)
- [CLI](./cli.md)
