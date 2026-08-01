# `posts.create`

Publish to one or many platforms in parallel. Parent: [Publishing](../publishing.md).

Also see: [media](./publishing-media.md) · [overrides](./publishing-overrides.md) · [idempotency](./publishing-idempotency.md).

---

## Signature

```ts
create(input: CreatePostInput): Promise<CreatePostResult>
```

```ts
interface CreatePostInput {
  platforms: PlatformId[];       // at least one
  text?: string;
  media?: MediaItem[];
  link?: LinkMetadata;
  overrides?: Partial<Record<PlatformId, PlatformPostOverride>>;
  idempotencyKey?: string;       // 1–256 chars
  correlationId?: string;        // 1–128 chars; auto if omitted
  timeoutMs?: number;            // positive int, max 300_000
}

interface CreatePostResult {
  success: boolean;              // true only if ALL platforms succeeded
  results: PublishResultItem[];
  correlationId: string;
  idempotencyKey?: string;
}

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

---

## Behavior

1. **Validate** with Zod (`CreatePostInput`). Invalid input throws a plain `Error` (`Invalid CreatePostInput: …`), not `SocialError`.
2. Resolve/generate `correlationId`.
3. If `idempotencyKey` hits the in-memory store → return cached `CreatePostResult`.
4. For each platform in **parallel** (`Promise.all`):
   - Resolve the **first** connected account for that platform (`storage` required).
   - Soft `auth.validate` / refresh.
   - Merge [overrides](./publishing-overrides.md).
   - Call `provider.publish`.
5. Per-platform failures become `success: false` items — create does **not** throw for publish errors.
6. Overall `success` is all-or-nothing; inspect `results` for **partial success**.
7. Cache result under `idempotencyKey` when provided.

---

## Example

```ts
const result = await social.posts.create({
  platforms: ["x", "bluesky"],
  text: "Hello world",
  media: [
    {
      data: "./photo.png",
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
  },
  idempotencyKey: "order-123",
  timeoutMs: 30_000,
});

if (!result.success) {
  for (const item of result.results) {
    if (!item.success) {
      console.error(item.platform, item.error?.code, item.error?.message);
    }
  }
}
```

---

## Partial success

| Outcome | `success` | `results` |
|---------|-----------|-----------|
| All OK | `true` | every `success: true` |
| Mixed | `false` | mix of true/false — retry only failed platforms |
| All fail | `false` | every `success: false` |

```ts
const failed = result.results.filter((r) => !r.success);
const ok = result.results.filter((r) => r.success);
// Re-publish only failed platforms with a new or same idempotency strategy
```

---

## Account selection

Always the first account from `storage.getByPlatform(platform)`. See [oauth-multi-account](./oauth-multi-account.md).

---

## Related

- [publishing-media](./publishing-media.md)
- [publishing-delete](./publishing-delete.md)
- [errors-handling](./errors-handling.md)
- [Capabilities](../capabilities.md)
