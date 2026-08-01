# Errors

Provider and SDK failures surface as structured **`SocialError`** objects. Publish create attaches them per platform in `result.results[i].error`. Other paths may throw.

**In this section:** [Codes](./core/errors-codes.md) · [Handling](./core/errors-handling.md)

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

## Shape: `SocialError`

| Field | Type | Description |
|-------|------|-------------|
| `platform` | `PlatformId` | Provider involved |
| `operation` | `string` | e.g. `publish`, `oauth.callback` |
| `code` | `ErrorCode` | Stable machine code |
| `retryable` | `boolean` | Safe to retry with backoff |
| `message` | `string` | Human-readable summary |
| `providerMessage` | `string?` | Upstream message |
| `providerCode` | `string?` | Upstream code |
| `status` | `number?` | HTTP status when applicable |
| `correlationId` | `string?` | Ties to a request/publish attempt |
| `requestId` | `string?` | Provider/SDK request id |
| `retryAfterMs` | `number?` | Hint from rate limits |
| `details` | `Record<string, unknown>?` | Extra context (e.g. `scenario`) |
| `raw` | `unknown?` | Raw provider payload |

Helpers: `createError`, `isSocialError`, `mapHttpStatusToCode` (from `social-sdk` / `@social-sdk/utils`).

## Error codes

| Code | Typical meaning | Default retryable |
|------|-----------------|-------------------|
| `missing_permission` | Missing scope or capability | no |
| `invalid_token` | Bad / revoked access token | no |
| `token_expired` | Access token expired | no* |
| `rate_limited` | Provider rate limit | **yes** |
| `validation_error` | Bad input / SDK checks | no |
| `media_upload_failed` | Upload pipeline failure | no |
| `publish_failed` | Publish rejected | no |
| `not_found` | Missing account / post | no |
| `network_error` | Transport failure | **yes** |
| `timeout` | Deadline exceeded | **yes** |
| `oauth_error` | Auth flow failure | no |
| `unsupported_capability` | Feature not available | no |
| `duplicate_request` | Idempotency / conflict | no |
| `provider_error` | Generic upstream / 5xx | **yes** |
| `configuration_error` | Missing credentials/storage/provider | no |
| `cancelled` | Aborted | no |
| `unknown` | Fallback | no |

\*Treat expiry by calling `auth.validate` / `refresh` rather than blind retries.

When `retryable` is omitted at creation time, defaults of `true` apply for: `rate_limited`, `network_error`, `timeout`, `provider_error`.

## HTTP status → code

| Status | Code |
|--------|------|
| 401 | `invalid_token` |
| 403 | `missing_permission` |
| 404 | `not_found` |
| 408 | `timeout` |
| 409 | `duplicate_request` |
| 422 | `validation_error` |
| 429 | `rate_limited` |
| ≥500 | `provider_error` |
| other | `unknown` |

## Handling patterns

### Partial publish success

```ts
const result = await social.posts.create({
  platforms: ["x", "bluesky"],
  text: "Hello",
});

if (!result.success) {
  for (const item of result.results) {
    if (item.error?.retryable) {
      // schedule retry for item.platform only
    }
  }
}
```

### Rate limits

```ts
if (err.code === "rate_limited") {
  await sleep(err.retryAfterMs ?? 60_000);
  // retry once
}
```

### Auth recovery

```ts
if (err.code === "invalid_token" || err.code === "token_expired") {
  const { valid } = await social.auth.validate(accountId);
  if (!valid) {
    const { authorizationUrl } = await social.auth.reconnect(accountId);
    // send user to re-authorize
  }
}
```

### Configuration

```ts
if (err.code === "configuration_error") {
  // missing credentials[platform], storage, or unregistered provider
}
```

### Zod validation on create

Invalid `CreatePostInput` throws a **plain `Error`** (`Invalid CreatePostInput: …`), not `SocialError`. Validate client-side or catch `Error` separately.

### Mock scenarios

When using failure scenarios, errors often include `details.scenario` — see [Mock provider](./mock-provider.md).

## CLI

With `devtools: true`, failed requests are written to `.social-sdk/logs.jsonl`. Inspect with [CLI](./cli.md) `inspect`.

## Related

- [Publishing](./publishing.md)
- [OAuth](./oauth.md)
- [Troubleshooting](./troubleshooting.md)
