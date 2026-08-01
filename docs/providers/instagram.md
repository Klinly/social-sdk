# Instagram

Package: **`@social-sdk/instagram`** · Platform id: **`instagram`** · Factory: **`createInstagramProvider`**

## Install

```bash
pnpm add @social-sdk/instagram
# or: pnpm add social-sdk
```

## Setup (Meta developer portal)

1. Create a Meta app with **Instagram** / Graph API products enabled
2. Use an **Instagram Business or Creator** account linked to a **Facebook Page**
3. Configure OAuth redirect URIs to match `redirectUri`
4. Add required permissions (see scopes below)
5. Complete App Review for production use outside testers

Graph API version default: `v21.0` (`createInstagramProvider({ graphVersion: "v21.0" })`).

## Env vars

| Variable | Required |
|----------|----------|
| `INSTAGRAM_CLIENT_ID` | ✓ |
| `INSTAGRAM_CLIENT_SECRET` | ✓ |
| `INSTAGRAM_REDIRECT_URI` | ✓ |

## OAuth

- Meta dialog OAuth — **no PKCE**
- Default scopes: `instagram_basic`, `instagram_content_publish`, `pages_show_list`, `pages_read_engagement`
- Flow:
  1. Authorization code → short-lived user token
  2. Exchange → long-lived user token
  3. `/me/accounts` → find a Page with `instagram_business_account`
  4. Store **page access token** as `accessToken`, user token as `refreshToken`
- Metadata: `{ igUserId, pageId, pageName }`
- Account type: `business`
- First matching page is selected (no `defaultPageId` on this provider)
- Disconnect: no-op

```ts
import {
  createSocialSDK,
  createInstagramProvider,
  createFilesystemTokenStorage,
  createFilesystemSessionStore,
} from "social-sdk";

const social = createSocialSDK({
  providers: [createInstagramProvider()],
  storage: createFilesystemTokenStorage(),
  sessionStore: createFilesystemSessionStore(),
  credentials: {
    instagram: {
      clientId: process.env.INSTAGRAM_CLIENT_ID!,
      clientSecret: process.env.INSTAGRAM_CLIENT_SECRET!,
      redirectUri: process.env.INSTAGRAM_REDIRECT_URI!,
    },
  },
  environment: "production",
  devtools: true,
});
```

## Publish

```ts
await social.posts.create({
  platforms: ["instagram"],
  text: "Caption up to 2200 chars",
  media: [
    {
      data: "https://cdn.example.com/photo.jpg",
      mimeType: "image/jpeg",
    },
  ],
});
```

- **Requires ≥1 media item** — text-only throws `unsupported_capability`
- Media **must be a public `http(s)` URL** (no local path / Buffer)
- 1 media → container + `media_publish`
- 2–10 media → carousel (`is_carousel_item` + `CAROUSEL`)
- Caption sliced to 2200
- Video via `video_url` + `media_type=VIDEO`
- MIME: jpeg / png / webp, mp4 / quicktime

## Media rules

| Rule | Value |
|------|-------|
| Source | Public HTTPS URL only |
| Max images | 10 (carousel) |
| Video | ✓ ≤ ~900s |
| Text alone | ✗ |
| Alt text | ✗ |
| Link preview field | ✗ |

## Delete

```ts
await social.posts.delete({ platform: "instagram", postId });
```

`DELETE /{postId}` on Graph. Constructed permalink may use media id and is not always a shortcode URL.

## Capabilities

| Area | Value |
|------|-------|
| posts.text | `true` (captions; not text-alone) |
| maxCharacters | 2200 |
| maxImages | 10 |
| video | ✓ (`maxVideoDurationSec` ~900) |
| stories / threads / polls / altText / linkPreview | ✗ |
| authentication | business + pages; no personal; no PKCE; refresh ✓ |
| accountTypes | `business` |
| features.delete | ✓ |
| features.analytics / webhooks | flags `true` (no core product APIs) |
| edit / comments / scheduling | ✗ |

## Limits

| Limit | Value |
|-------|-------|
| Caption | 2200 |
| Media items | 1–10 |
| Video duration | ~900s |
| Account | IG Business/Creator + Facebook Page |

## Notes / quirks

- Upload media to a CDN first; Instagram fetches the URL
- Capability `posts.text: true` means captions — composers should still require media
- Analytics/webhooks flags do not expose `social.analytics` / webhook handlers
- Testers must be added to the Meta app until App Review is complete

## Example

```ts
const result = await social.posts.create({
  platforms: ["instagram"],
  text: "Launch day",
  media: [
    { data: "https://cdn.example.com/1.jpg", mimeType: "image/jpeg" },
    { data: "https://cdn.example.com/2.jpg", mimeType: "image/jpeg" },
  ],
});
```

## Related

- [OAuth](../oauth.md)
- [Publishing](../publishing.md)
- [Facebook](./facebook.md) (related Meta Graph)
- [Platform differences](../platform-differences.md)
