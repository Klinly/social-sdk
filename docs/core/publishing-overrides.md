# Per-platform overrides and `extra`

Customize text, media, link, or provider-specific fields without multiple `create` calls. Parent: [Publishing](../publishing.md).

---

## Shape

```ts
interface PlatformPostOverride {
  text?: string;
  media?: MediaItem[];
  link?: LinkMetadata;
  /** Provider-specific payload merged into the request. */
  extra?: Record<string, unknown>;
}

// on CreatePostInput:
overrides?: Partial<Record<PlatformId, PlatformPostOverride>>;
```

Merge rule inside `posts.create` for each platform:

| Field | Resolution |
|-------|------------|
| `text` | `override.text ?? input.text` |
| `media` | `override.media ?? input.media` |
| `link` | `override.link ?? input.link` |

Overrides replace the shared field entirely when set (not deep-merged arrays).

---

## Examples

### Length limits (X vs others)

```ts
await social.posts.create({
  platforms: ["x", "facebook"],
  text: "Long shared announcement that exceeds X’s 280-character limit…",
  overrides: {
    x: { text: "Short X version — full story in link" },
    facebook: {
      link: { url: "https://example.com/launch", title: "Launch" },
    },
  },
});
```

### Different media per platform

```ts
await social.posts.create({
  platforms: ["x", "instagram"],
  text: "New drop",
  overrides: {
    x: {
      media: [{ data: "./square.png", mimeType: "image/png" }],
    },
    instagram: {
      media: [
        {
          data: "https://cdn.example.com/ig-carousel-1.jpg",
          mimeType: "image/jpeg",
        },
      ],
    },
  },
});
```

### `extra`

Opaque bag for provider-specific fields when a provider documents/supports them. Core does not validate keys inside `extra`.

```ts
await social.posts.create({
  platforms: ["bluesky"],
  text: "Hello",
  overrides: {
    bluesky: {
      extra: {
        // provider-specific keys when supported
      },
    },
  },
});
```

Prefer capabilities + provider guides over guessing `extra` keys. Escape hatch: `social.provider(platform).publish(account, input)`.

---

## Tips

- Put shared content on the top-level fields; only override what differs.
- Instagram still needs public HTTPS media even in overrides — [publishing-media](./publishing-media.md).
- Overall `success` still requires every platform in `platforms` to succeed.

---

## Related

- [publishing-create](./publishing-create.md)
- [Capabilities](../capabilities.md)
- [Platform differences](../platform-differences.md)
