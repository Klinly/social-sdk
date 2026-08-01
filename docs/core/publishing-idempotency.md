# Idempotency, correlation, and timeouts

Safe retries and tracing for `posts.create`. Parent: [Publishing](../publishing.md).

---

## `idempotencyKey`

```ts
idempotencyKey?: string; // Zod: min 1, max 256
```

Pass a stable key to avoid double-posts when the client retries:

```ts
await social.posts.create({
  platforms: ["x"],
  text: "Paid once",
  idempotencyKey: `invoice-${invoiceId}`,
});
```

### Behavior

1. Core uses an **in-memory** idempotency store (`createMemoryIdempotencyStore`), default TTL **24 hours**.
2. Before publishing, `get(key)` — if present and unexpired, returns the cached `CreatePostResult`.
3. After the attempt, `set(key, result)`.
4. Per-platform publish receives a namespaced key: `` `${idempotencyKey}:${platform}` `` (for provider/HTTP headers where used).

### Limits

| Concern | Reality today |
|---------|----------------|
| Multi-process / multi-instance | Memory store is **per process** — not shared |
| Durable Redis/Postgres adapter | Not shipped; dedupe at your app layer or contribute a store |
| Config on `createSocialSDK` | No public `idempotencyStore` field |

For production at scale, also key publishes in your database before calling the SDK.

---

## `correlationId`

```ts
correlationId?: string; // Zod: min 1, max 128
```

Tracing ID for the whole create attempt. Auto-generated (`createId("corr")`) when omitted. Appears on:

- `CreatePostResult.correlationId`
- `SocialError.correlationId` (when attached)
- Devtools recorder / timeline when `devtools: true`

```ts
const result = await social.posts.create({
  platforms: ["x", "bluesky"],
  text: "Hello",
  correlationId: `req-${requestId}`,
});

console.log(result.correlationId);
```

Use the same id in your app logs to join multi-platform outcomes.

---

## `timeoutMs` / `defaultTimeoutMs`

| Source | Role |
|--------|------|
| `createSocialSDK({ defaultTimeoutMs })` | Default when create omits `timeoutMs` |
| `CreatePostInput.timeoutMs` | Per-call override; Zod max `300_000` |

Passed into each platform publish. Increase for X chunked video / slow networks.

```ts
const social = createSocialSDK({
  /* … */
  defaultTimeoutMs: 30_000,
});

await social.posts.create({
  platforms: ["x"],
  text: "Clip",
  media: [{ data: "./clip.mp4", mimeType: "video/mp4" }],
  timeoutMs: 120_000,
});
```

Timeouts surface as `SocialError` with code `timeout` (`retryable: true` by default).

---

## Retry pattern

```ts
const key = `publish-${jobId}`;
let result = await social.posts.create({
  platforms: ["x", "bluesky"],
  text,
  idempotencyKey: key,
});

if (!result.success) {
  const retryable = result.results.filter((r) => r.error?.retryable);
  // schedule retry for retryable platforms only; same idempotencyKey is safe
}
```

See [errors-handling](./errors-handling.md).

---

## Related

- [publishing-create](./publishing-create.md)
- [devtools-timeline](../tooling/devtools-timeline.md)
- [Storage](../storage.md) — note on internal idempotency store
