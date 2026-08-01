# X (Twitter)

Package: **`@social-sdk/x`** · Platform id: **`x`** · Factory: **`createXProvider`**

## Install

```bash
pnpm add @social-sdk/x
# or: pnpm add social-sdk
```

## Setup (developer portal)

1. Create a project/app in the [X Developer Portal](https://developer.x.com/)
2. Enable **OAuth 2.0**
3. Set the callback URL to match your `redirectUri` exactly
4. Note **Client ID** and **Client Secret**
5. Request scopes that include tweet read/write and offline access for refresh

## Env vars

| Variable | Required |
|----------|----------|
| `X_CLIENT_ID` | ✓ |
| `X_CLIENT_SECRET` | ✓ |
| `X_REDIRECT_URI` | ✓ |

Pass them into `credentials.x` yourself — the SDK does not read env automatically.

## OAuth

- **OAuth 2.0 with PKCE** (`S256`)
- Default scopes: `tweet.read`, `tweet.write`, `users.read`, `offline.access`
- Authorize: `https://twitter.com/i/oauth2/authorize`
- Token: `https://api.twitter.com/2/oauth2/token` (HTTP Basic for exchange)
- Account type: `personal`
- Refresh requires a refresh token from `offline.access`
- Disconnect is a no-op (no revoke call in this provider)

```ts
import {
  createSocialSDK,
  createXProvider,
  createFilesystemTokenStorage,
  createFilesystemSessionStore,
} from "social-sdk";

const social = createSocialSDK({
  providers: [createXProvider()],
  storage: createFilesystemTokenStorage(),
  sessionStore: createFilesystemSessionStore(),
  credentials: {
    x: {
      clientId: process.env.X_CLIENT_ID!,
      clientSecret: process.env.X_CLIENT_SECRET!,
      redirectUri: process.env.X_REDIRECT_URI!,
      scopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
    },
  },
  environment: "production",
  devtools: true,
});

const { authorizationUrl, state } = await social.auth.connect("x");
// … callback …
await social.auth.handleCallback({ platform: "x", code, state });
```

Optional provider config: `apiBaseUrl`, `uploadBaseUrl`, `authorizeUrl`, `tokenUrl`, `defaultScopes`.

## Publish

```ts
await social.posts.create({
  platforms: ["x"],
  text: "Hello from social-sdk",
  media: [{ data: "./photo.png", mimeType: "image/png", altText: "Demo" }],
});
```

- Text and/or media via `POST tweets`
- Media: local path, `http(s)` URL, or `Uint8Array` / Buffer
- Simple upload ≤5 MB; chunked upload for video or larger files (4 MB chunks)
- Video media category: `tweet_video`
- MIME: `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `video/mp4`, `video/quicktime`
- `input.link` is unused — put URLs in text for unfurling
- **`altText` is accepted by the SDK schema but not currently applied** on X upload

## Media rules

| Rule | Value |
|------|-------|
| Max images | 4 |
| Video | ✓ ~140s |
| Max media bytes (capability) | 512 MB |
| Local files | ✓ |
| Public URLs | ✓ |

## Delete

```ts
await social.posts.delete({ platform: "x", postId });
```

Uses `DELETE tweets/{postId}`. Post URL shape: `https://x.com/{username}/status/{id}`.

## Capabilities

| Area | Value |
|------|-------|
| maxCharacters | 280 |
| maxImages | 4 |
| video | ✓ (`maxVideoDurationSec` ~140) |
| altText | flag `true` (not applied today) |
| linkPreview | ✓ (via text URLs) |
| threads | flag `true` (no multi-post API yet) |
| stories / polls | ✗ |
| PKCE / refresh | ✓ |
| accountTypes | `personal` |
| features.delete | ✓ |
| edit / comments / analytics / webhooks / scheduling | ✗ |

## Limits

| Limit | Value |
|-------|-------|
| Characters | 280 |
| Images | ≤4 |
| Video duration | ~140s |
| Auth | User context OAuth 2.0 |

## Notes / quirks

- No client-side enforcement of “images XOR video” mixes — rely on X API errors
- Threads capability is flagged only; `posts.create` does not create multi-tweet threads
- Prefer `offline.access` so `auth.validate` / refresh can renew tokens

## Example

```ts
const result = await social.posts.create({
  platforms: ["x"],
  text: "Ship it",
  overrides: { x: { text: "Ship it" } },
  idempotencyKey: `x-${dateKey}`,
});
```

## Related

- [OAuth](../oauth.md)
- [Publishing](../publishing.md)
- [Platform differences](../platform-differences.md)
