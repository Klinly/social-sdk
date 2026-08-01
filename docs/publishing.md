# Publishing

One API publishes to one or many platforms in parallel. Shared payload fields can be overridden per platform. Failures are isolated per platform.

**In this section:** [Create](./core/publishing-create.md) · [Media](./core/publishing-media.md) · [Overrides](./core/publishing-overrides.md) · [Idempotency](./core/publishing-idempotency.md) · [Delete](./core/publishing-delete.md)

## Create

```ts
const result = await social.posts.create({
  platforms: ["x", "bluesky"],
  text: "Hello world",
  media: [
    {
      data: "./photo.png", // or https URL, or Uint8Array
      mimeType: "image/png",
      altText: "Demo photo",
      filename: "photo.png",
    },
  ],
  link: {
    url: "https://example.com",
    title: "Example",
  },
  overrides: {
    x: { text: "Shorter for X" },
    bluesky: { extra: { /* provider-specific */ } },
  },
  idempotencyKey: "order-123",
  correlationId: "corr-abc", // optional; auto-generated if omitted
  timeoutMs: 30_000,
});
```

### Input: `CreatePostInput`

| Field | Type | Description |
|-------|------|-------------|
| `platforms` | `PlatformId[]` | At least one platform |
| `text` | `string?` | Shared text / caption |
| `media` | `MediaItem[]?` | Shared media |
| `link` | `LinkMetadata?` | Shared link metadata |
| `overrides` | `Partial<Record<PlatformId, PlatformPostOverride>>?` | Per-platform `text` / `media` / `link` / `extra` |
| `idempotencyKey` | `string?` | 1–256 chars; in-memory cache (24h default TTL) |
| `correlationId` | `string?` | 1–128 chars; tracing ID for the attempt |
| `timeoutMs` | `number?` | Positive int, max `300_000` |

```ts
interface MediaItem {
  data: string | Uint8Array; // filesystem path, URL, or bytes
  mimeType: string;
  altText?: string;          // Zod max 1000
  filename?: string;
}

interface PlatformPostOverride {
  text?: string;
  media?: MediaItem[];
  link?: LinkMetadata;
  extra?: Record<string, unknown>;
}
```

### Result: `CreatePostResult`

| Field | Type | Description |
|-------|------|-------------|
| `success` | `boolean` | `true` only if **all** platforms succeeded |
| `results` | `PublishResultItem[]` | One entry per platform |
| `correlationId` | `string` | Correlation for the whole attempt |
| `idempotencyKey` | `string?` | Echoed when provided |

```ts
interface PublishResultItem {
  platform: PlatformId;
  success: boolean;
  postId?: string;
  url?: string;
  error?: SocialError;
  requestId?: string;
  durationMs: number;
  raw?: unknown;
  retries?: number;
}
```

### Behavior

1. Input validated with Zod (`CreatePostInput`). Invalid input throws a plain `Error` (`Invalid CreatePostInput: …`), not a `SocialError`.
2. Platforms run in **parallel** (`Promise.all`).
3. For each platform, the SDK soft-validates/refreshes the **first** connected account for that platform.
4. Provider failures become `success: false` items — create does **not** throw for publish errors.
5. Overall `success` is all-or-nothing across platforms (**partial success** is visible in `results`).

```ts
if (!result.success) {
  for (const item of result.results) {
    if (!item.success) {
      console.error(item.platform, item.error?.code, item.error?.message);
    }
  }
}
```

## Media rules (by platform)

Media handling differs sharply. Always check [capabilities](./capabilities.md) and provider docs.

| Platform | Local path / Buffer | Public HTTPS URL | Notes |
|----------|:-------------------:|:----------------:|-------|
| Mock | ✓ | ✓ | Flexible for tests |
| X | ✓ | ✓ | Simple upload ≤5 MB; chunked for larger/video |
| Bluesky | ✓ | ✓ | Images ≤ ~1 MB; no video |
| Instagram | ✗ | ✓ **required** | Text-only posts unsupported |
| Facebook | ✗ | ✓ **required** for photos | Text/link without media OK |

See [Platform differences](./platform-differences.md).

## Overrides

Use overrides for length limits or platform-specific extras without splitting into multiple `create` calls:

```ts
await social.posts.create({
  platforms: ["x", "facebook"],
  text: "Long shared announcement…",
  overrides: {
    x: { text: "Short X version" },
    facebook: {
      link: { url: "https://example.com/launch" },
    },
  },
});
```

`extra` is an opaque bag for provider-specific fields when supported.

## Idempotency

Pass `idempotencyKey` to avoid double-posts on retries. The core uses an **in-memory** idempotency store (default TTL 24 hours), namespaced per platform inside the create pipeline. There is no filesystem/Redis adapter shipped — for multi-process production, implement dedupe at your app layer or contribute a durable store.

```ts
await social.posts.create({
  platforms: ["x"],
  text: "Paid once",
  idempotencyKey: `invoice-${invoiceId}`,
});
```

## Correlation

Every create has a `correlationId` (yours or auto-generated). It appears on the result and is stamped into recorder/timeline events when [CLI](./cli.md) are on — use it to join logs across platforms.

## Delete

```ts
await social.posts.delete({
  platform: "x",
  postId: "1234567890",
  accountId: optionalAccountId, // else first account for platform
});
```

| Field | Type | Description |
|-------|------|-------------|
| `platform` | `PlatformId` | Required |
| `postId` | `string` | Provider post id / URI |
| `accountId` | `string?` | Optional account selection |

Unlike create, provider delete errors are **rethrown** (wrapped as `SocialError` where applicable).

```ts
interface DeletePostResult {
  success: boolean;
  platform: PlatformId;
  postId: string;
  error?: SocialError;
  raw?: unknown;
}
```

## Account selection note

`posts.create` always uses the first account returned by `storage.getByPlatform(platform)`. To publish as a specific account, ensure that account is ordered first in your storage implementation, or call `social.provider(platform).publish(account, input)` via the escape hatch.

## Threading / analytics / webhooks

- `posts.threads` may be `true` in capabilities for some providers — there is **no** multi-post thread helper on `posts.create` yet.
- Real analytics and webhook product APIs are **not** on the core client. Mock exposes helpers for local testing only.

## Related

- [Capabilities](./capabilities.md)
- [Errors](./errors.md)
- [OAuth](./oauth.md)
- [Provider guides](./providers/overview.md)
