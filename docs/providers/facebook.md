# Facebook Pages

Package: **`@social-sdk/facebook`** · Platform id: **`facebook`** · Factory: **`createFacebookProvider`**

## Install

```bash
pnpm add @social-sdk/facebook
# or: pnpm add social-sdk
```

## Setup (Meta developer portal)

1. Create a Meta app with Facebook Login / Graph API
2. Ensure you manage a **Facebook Page** you can post to
3. Configure OAuth redirect URIs to match `redirectUri`
4. Request Page permissions (see scopes)
5. Optionally set a default Page id via provider config / `FACEBOOK_PAGE_ID`

Graph API version default: `v21.0`.

## Env vars

| Variable | Required | Notes |
|----------|----------|-------|
| `FACEBOOK_CLIENT_ID` | ✓ | |
| `FACEBOOK_CLIENT_SECRET` | ✓ | |
| `FACEBOOK_REDIRECT_URI` | ✓ | |
| `FACEBOOK_PAGE_ID` | optional | Pass as `createFacebookProvider({ defaultPageId })` |

## OAuth

- Meta dialog OAuth — **no PKCE**
- Default scopes: `pages_manage_posts`, `pages_read_engagement`, `pages_show_list`, `public_profile`
- Flow:
  1. Code → short-lived user token
  2. Exchange → long-lived user token
  3. `/me/accounts` → `selectFacebookPage(pages, defaultPageId)` (else first page)
  4. Store **page token** as `accessToken`, user token as `refreshToken`
- Account type: `page`
- Metadata: `{ pageId, pageName, userId }`

```ts
import {
  createSocialSDK,
  createFacebookProvider,
  createFilesystemTokenStorage,
  createFilesystemSessionStore,
} from "social-sdk";

const social = createSocialSDK({
  providers: [
    createFacebookProvider({
      defaultPageId: process.env.FACEBOOK_PAGE_ID,
    }),
  ],
  storage: createFilesystemTokenStorage(),
  sessionStore: createFilesystemSessionStore(),
  credentials: {
    facebook: {
      clientId: process.env.FACEBOOK_CLIENT_ID!,
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET!,
      redirectUri: process.env.FACEBOOK_REDIRECT_URI!,
    },
  },
  environment: "production",
  devtools: true,
});
```

## Publish

```ts
// Text and/or link
await social.posts.create({
  platforms: ["facebook"],
  text: "Update from social-sdk",
  link: { url: "https://example.com" },
});

// Photo — public URL required
await social.posts.create({
  platforms: ["facebook"],
  text: "Photo post",
  media: [
    {
      data: "https://cdn.example.com/photo.jpg",
      mimeType: "image/jpeg",
    },
  ],
});
```

- Text/link: `/{pageId}/feed` with `message` / `link`
- One photo: `/{pageId}/photos`
- Multiple photos: unpublished photos then `attached_media` on feed (≤10)
- Character limit enforced via slice to **63206**
- **No video** in this provider version
- **No alt text**
- When media is present, link field is ignored

## Media rules

| Rule | Value |
|------|-------|
| Photos | **Public HTTPS URL only** (not local paths) |
| Max images | 10 |
| Video | ✗ |
| Text without media | ✓ |
| Link posts | ✓ |
| Alt text | ✗ |
| MIME | jpeg / png / gif / webp |

## Delete

```ts
await social.posts.delete({ platform: "facebook", postId });
```

`DELETE /{postId}`.

## Capabilities

| Area | Value |
|------|-------|
| maxCharacters | 63206 |
| maxImages | 10 |
| text / images / linkPreview | ✓ |
| video / stories / threads / polls / altText | ✗ |
| authentication | business + pages flags; accountTypes: `page`; no PKCE; refresh ✓ |
| features.delete / comments / analytics / webhooks | flags `true` for several |
| edit / scheduling | ✗ |

Analytics/webhooks flags do **not** mean core SDK product APIs exist.

## Limits

| Limit | Value |
|-------|-------|
| Characters | 63206 |
| Images | ≤10 |
| Video | unsupported |
| Account | Facebook Page |

## Notes / quirks

- Older docs sometimes showed `./photo.jpg` — **incorrect**; use a public URL
- `authentication.business: true` while `accountTypes` is `["page"]`
- Choose `defaultPageId` when the user manages multiple pages
- Complete Meta App Review for production permissions

## Example

```ts
const result = await social.posts.create({
  platforms: ["facebook"],
  text: "We shipped v0.1",
  link: { url: "https://example.com/blog/v0-1" },
  idempotencyKey: `fb-${releaseId}`,
});
```

## Related

- [OAuth](../oauth.md)
- [Publishing](../publishing.md)
- [Instagram](./instagram.md)
- [Platform differences](../platform-differences.md)
