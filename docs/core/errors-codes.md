# Error codes (`ErrorCode`)

Every stable machine code on `SocialError`. Parent: [Errors](../errors.md). Handling patterns: [errors-handling](./errors-handling.md).

```ts
import type { ErrorCode, SocialError } from "social-sdk";
```

---

## `SocialError` shape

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

---

## Codes

| Code | Meaning | Default `retryable` |
|------|---------|---------------------|
| `missing_permission` | Missing OAuth scope or capability for the operation | no |
| `invalid_token` | Access token bad, revoked, or rejected by provider | no |
| `token_expired` | Access token past `expiresAt` | no* |
| `rate_limited` | Provider rate limit hit | **yes** |
| `validation_error` | Bad input / SDK or provider validation | no |
| `media_upload_failed` | Media upload or processing pipeline failed | no |
| `publish_failed` | Publish rejected or generic publish failure | no |
| `not_found` | Missing account, post, or resource | no |
| `network_error` | Transport / DNS / connection failure | **yes** |
| `timeout` | Deadline exceeded | **yes** |
| `oauth_error` | Auth flow failure (state, exchange, mismatch) | no |
| `unsupported_capability` | Feature not available on platform/account | no |
| `duplicate_request` | Idempotency conflict / duplicate | no |
| `provider_error` | Generic upstream failure (often 5xx) | **yes** |
| `configuration_error` | Missing credentials, storage, provider, or bad SDK config | no |
| `cancelled` | Aborted operation | no |
| `unknown` | Fallback when nothing else fits | no |

\*Treat expiry with `auth.validate` / `refresh` / `reconnect`, not blind publish retries.

When `retryable` is omitted at `createError` time, defaults of `true` apply for: `rate_limited`, `network_error`, `timeout`, `provider_error`.

---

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

---

## Where codes appear

| Path | Surface |
|------|---------|
| `posts.create` | `result.results[i].error` (usually not thrown) |
| `posts.delete` | thrown |
| `auth.*` | thrown |
| Mock scenarios | `details.scenario` often set |

Zod failures on `CreatePostInput` throw a **plain `Error`**, not `SocialError`.

---

## Related

- [errors-handling](./errors-handling.md)
- [Troubleshooting](../troubleshooting.md)
- [CLI](../cli.md) — Error Center
