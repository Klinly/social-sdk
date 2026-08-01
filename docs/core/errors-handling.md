# Error handling patterns

Throw vs results, `isSocialError`, and retries. Parent: [Errors](../errors.md). Codes: [errors-codes](./errors-codes.md).

---

## Throw vs results

| API | Failure mode |
|-----|----------------|
| `posts.create` | Per-platform errors in `result.results[i].error`; overall `success: false`. **Does not throw** for publish failures. |
| `posts.delete` | Provider errors **rethrown** |
| `auth.connect` / `handleCallback` / `refresh` / … | **Thrown** `SocialError` |
| Invalid `CreatePostInput` | Plain `Error` (`Invalid CreatePostInput: …`) |
| Missing storage/credentials | Thrown `configuration_error` |

```ts
import { isSocialError } from "social-sdk";

try {
  await social.auth.refresh(accountId);
} catch (err) {
  if (isSocialError(err)) {
    console.error(err.code, err.retryable, err.retryAfterMs, err.correlationId);
  }
  throw err;
}
```

`isSocialError` checks for an object with `platform`, `operation`, `code`, `retryable`, and `message`.

---

## Partial publish success

```ts
const result = await social.posts.create({
  platforms: ["x", "bluesky"],
  text: "Hello",
  idempotencyKey: `job-${jobId}`,
});

if (!result.success) {
  for (const item of result.results) {
    if (!item.success && item.error?.retryable) {
      // schedule retry for item.platform only
    }
    if (item.error?.code === "invalid_token" || item.error?.code === "token_expired") {
      // validate / reconnect that account
    }
  }
}
```

---

## Rate limits

```ts
function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

if (isSocialError(err) && err.code === "rate_limited") {
  await sleep(err.retryAfterMs ?? 60_000);
  // retry once
}
```

Same pattern for `result.results[i].error` on create.

---

## Auth recovery

```ts
if (isSocialError(err) && (err.code === "invalid_token" || err.code === "token_expired")) {
  const { valid } = await social.auth.validate(accountId);
  if (!valid) {
    const { authorizationUrl } = await social.auth.reconnect(accountId);
    // send user to re-authorize
  }
}
```

---

## Configuration

```ts
if (isSocialError(err) && err.code === "configuration_error") {
  // missing credentials[platform], storage, or unregistered provider
}
```

---

## Retry heuristics

| `retryable` | Action |
|-------------|--------|
| `true` | Exponential backoff; honor `retryAfterMs` for 429 |
| `false` | Fix input, scopes, media URL, or reconnect — do not spin |

Default retryable codes: `rate_limited`, `network_error`, `timeout`, `provider_error`.

Note: `SocialSDKConfig.retry` is typed but **not wired** through `createSocialSDK` today — implement retries in your app or rely on provider HTTP clients.

Use `idempotencyKey` on create so retries do not double-post — [publishing-idempotency](./publishing-idempotency.md).

---

## Mock scenarios

Forced failures often include `details.scenario`. See [testing](../guides/testing.md) and [scenarios](../mock-provider.md).

---

## CLI

With `devtools: true`, failures are written to `.social-sdk/logs.jsonl` — [CLI](../cli.md) `inspect`.

---

## Related

- [errors-codes](./errors-codes.md)
- [publishing-create](./publishing-create.md)
- [oauth-tokens](./oauth-tokens.md)
