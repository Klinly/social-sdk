# Platform differences

Use this matrix when designing composers and validation. Runtime source of truth: `await social.capabilities(platform)`.

## Auth

| | Mock | X | Bluesky | Instagram | Facebook |
|---|:---:|:---:|:---:|:---:|:---:|
| Model | Fake OAuth + PKCE | OAuth 2.0 **PKCE** | App password / session JWT | Meta OAuth (no PKCE) | Meta OAuth (no PKCE) |
| Account types | personal, business, page, org | personal | personal | business | page |
| Refresh | ✓ | ✓ (`offline.access`) | ✓ (refreshJwt) | ✓ (long-lived + page token) | ✓ (long-lived + page token) |
| Package | `@social-sdk/mock-provider` | `@social-sdk/x` | `@social-sdk/bluesky` | `@social-sdk/instagram` | `@social-sdk/facebook` |

## Publish

| | Mock | X | Bluesky | Instagram | Facebook |
|---|:---:|:---:|:---:|:---:|:---:|
| Text alone | ✓ | ✓ | ✓ | ✗ (media required) | ✓ |
| maxCharacters | 5000 | 280 | 300 | 2200 (caption) | 63206 |
| Images | ≤10 | ≤4 | ≤4 | ≤10 | ≤10 |
| Image source | path / URL / bytes | path / URL / bytes | path / URL / bytes | **public HTTPS URL only** | **public HTTPS URL only** |
| Video | ✓ ≤600s | ✓ ≤140s | ✗ | ✓ ≤900s (URL) | ✗ |
| Alt text | ✓ applied | flag ✓, **not applied** | ✓ applied | ✗ | ✗ |
| Link field | ✓ | URLs in text unfurl | flag ✓, **no embed impl** | ✗ | ✓ (`link` / message) |
| Delete | ✓ | ✓ | ✓ | ✓ | ✓ |

## Media rules (summary)

| Platform | Rule |
|----------|------|
| **X** | Local path, `http(s)` URL, or bytes. Simple upload ≤5 MB; chunked for larger/video. |
| **Bluesky** | Images only; ~1 MB per blob; alt text applied. |
| **Instagram** | Must be publicly reachable HTTPS URLs. Carousel 2–10. No text-only. |
| **Facebook** | Photos via public HTTPS URLs. Text and/or link without media OK. Multi-photo via unpublished attachments. |
| **Mock** | Flexible; good for CI. |

## Capability flags vs reality

Some capability flags are ahead of implementation:

| Flag | Caveat |
|------|--------|
| X `altText` | Not sent on upload today |
| Bluesky `linkPreview` | No `input.link` / external embed wiring |
| `posts.threads` | No multi-post thread API on `posts.create` |
| `features.analytics` / `webhooks` | No core product APIs; mock helpers only |

## Multi-platform create

Core publishes in parallel and supports overrides / idempotency / correlation for all providers equally. Platform-specific rejection still appears as a per-item `SocialError` in `results`.

## Related

- [Capabilities](./capabilities.md)
- [Publishing](./publishing.md)
- [X](./providers/x.md) · [Bluesky](./providers/bluesky.md) · [Instagram](./providers/instagram.md) · [Facebook](./providers/facebook.md)
