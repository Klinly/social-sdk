# Media: `MediaItem`, uploads, platform rules

How media is represented and what each provider accepts. Parent: [Publishing](../publishing.md). Create API: [publishing-create](./publishing-create.md).

---

## `MediaItem`

```ts
interface MediaItem {
  /** Local file path, HTTPS URL, or binary bytes. */
  data: string | Uint8Array;
  mimeType: string;
  altText?: string;   // Zod max 1000
  filename?: string;
}
```

```ts
await social.posts.create({
  platforms: ["x"],
  text: "Photo",
  media: [
    {
      data: "./assets/hero.png", // or "https://…", or Uint8Array
      mimeType: "image/png",
      altText: "Product hero",
      filename: "hero.png",
    },
  ],
});
```

Always check `await social.capabilities(platform)` for max images, bytes, MIME types, and video duration before building UI.

---

## Platform matrix

| Platform | Local path / `Uint8Array` | Public HTTPS URL | Notes |
|----------|:-------------------------:|:----------------:|-------|
| Mock | ✓ | ✓ | Flexible for tests |
| X | ✓ | ✓ | Simple upload ≤5 MB; **chunked** for larger / video |
| Bluesky | ✓ | ✓ | Images ≤ ~1 MB each; up to 4; **no video** |
| Instagram | ✗ | ✓ **required** | Text-only unsupported; carousel ≤10 |
| Facebook | ✗ | ✓ **required** for photos | Text/link without media OK; photos via public URL (≤10) |

See [Platform differences](../platform-differences.md).

---

## Instagram / Facebook URL rules

Meta Graph expects **publicly reachable HTTPS** media URLs. Local paths and raw buffers are rejected by the provider helpers (`requirePublicMediaUrl` on Instagram).

```ts
await social.posts.create({
  platforms: ["instagram"],
  text: "Launch day",
  media: [
    {
      data: "https://cdn.example.com/posts/launch.jpg",
      mimeType: "image/jpeg",
    },
  ],
});
```

Upload files to your CDN/S3 first, then pass the URL. Video on Instagram: public URL, duration within capability limits (≤900s in current caps).

Facebook: text and/or link without media is fine; photo posts need public URLs. Video is not implemented in this version.

---

## X chunked upload

X media pipeline (inside `@social-sdk/x`):

| Size / type | Path |
|-------------|------|
| Images / small files ≤ ~5 MB | Simple upload |
| Larger files / video | INIT → APPEND (chunks) → FINALIZE → processing poll |

Supported video MIME types include `video/mp4` and `video/quicktime` (see capabilities). Caps: up to 4 images **or** video (~140s), alt text supported.

```ts
await social.posts.create({
  platforms: ["x"],
  text: "Clip",
  media: [
    {
      data: "./clip.mp4",
      mimeType: "video/mp4",
      filename: "clip.mp4",
    },
  ],
  timeoutMs: 120_000, // uploads + processing can exceed default
});
```

---

## Bluesky

Images via blob upload; keep each image under ~1 MB. Prefer JPEG/PNG. Alt text supported. No video publish in this SDK version.

---

## Errors

| Code | Typical cause |
|------|----------------|
| `media_upload_failed` | Upload pipeline / processing failure |
| `validation_error` | Bad MIME, missing public URL (IG/FB), size |
| `unsupported_capability` | Video on Bluesky/Facebook, text-only IG |

Mock scenarios: `media_too_large`, `upload_failed` — [scenarios](../mock-provider.md).

---

## Related

- [publishing-overrides](./publishing-overrides.md) — per-platform media
- [providers/x](../providers/x.md)
- [providers/instagram](../providers/instagram.md)
- [providers/facebook](../providers/facebook.md)
