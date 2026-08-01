# Bluesky

Package: **`@social-sdk/bluesky`** · Platform id: **`bluesky`** · Factory: **`createBlueskyProvider`**

## Install

```bash
pnpm add @social-sdk/bluesky
# or: pnpm add social-sdk
```

## Setup

1. Create an [app password](https://bsky.app/settings/app-passwords) for the account (do not use the main password)
2. Decide how your app will collect `identifier` (handle or email) + app password
3. Set a redirect URI for the app-password bridge flow (your own callback page)
4. Provide placeholder OAuth-style credentials so core `connect` / `handleCallback` plumbing can run

Default AT Proto service: `https://bsky.social` (override via `createBlueskyProvider({ service })`).

## Env vars

| Variable | Required | Notes |
|----------|----------|-------|
| `BLUESKY_CLIENT_ID` | for connect plumbing | Not used as classic OAuth client id by AT Proto |
| `BLUESKY_CLIENT_SECRET` | optional | Same — scaffolding / core credentials map |
| `BLUESKY_REDIRECT_URI` | ✓ for redirect flow | Your app callback |
| `BLUESKY_APP_PASSWORD` | for direct login | App-level; not auto-read by the provider |

## OAuth / app-password

Bluesky in this SDK is **not** browser OAuth against a Bluesky authorize page.

### Redirect flow (`auth.connect`)

1. `auth.connect("bluesky")` redirects to **your** `redirectUri` with `state`, `platform=bluesky`, `flow=app_password`
2. No PKCE; `getDefaultScopes()` returns `[]`
3. Your UI collects identifier + app password
4. Encode as base64url JSON and pass as `code` to `handleCallback`
5. Provider calls `com.atproto.server.createSession`
6. Tokens: `accessJwt` / `refreshJwt`, `tokenType: "session"`

```ts
import { encodeCredentialsCode } from "@social-sdk/bluesky";

const { authorizationUrl, state } = await social.auth.connect("bluesky");
// show UI at authorizationUrl / redirectUri …

const code = encodeCredentialsCode({
  identifier: "you.bsky.social",
  appPassword: process.env.BLUESKY_APP_PASSWORD!,
});

const account = await social.auth.handleCallback({
  platform: "bluesky",
  code,
  state,
});
```

### Direct login (trusted server)

```ts
import { loginWithAppPassword } from "social-sdk";

// signature: loginWithAppPassword(config, options)
const { account } = await loginWithAppPassword(
  { service: "https://bsky.social" },
  {
    identifier: "you.bsky.social",
    appPassword: process.env.BLUESKY_APP_PASSWORD!,
    organizationId: "org_123",
  },
);

// Persist with your TokenStorage (same adapter passed to createSocialSDK)
await socialStorage.save(account);
```

Refresh: `com.atproto.server.refreshSession`. Validate: `getSession` (with refresh fallback).

Helpers: `encodeCredentialsCode`, `decodeCredentialsCode`, `buildLoginAuthorizationUrl`, `createSession`, `refreshSession`, `sessionToTokenSet`.

## Publish

```ts
await social.posts.create({
  platforms: ["bluesky"],
  text: "Hello Bluesky",
  media: [
    {
      data: "./photo.jpg",
      mimeType: "image/jpeg",
      altText: "A photo",
    },
  ],
});
```

- Text ≤300 characters
- Images ≤4 via `com.atproto.repo.uploadBlob` → `app.bsky.embed.images`
- Alt text applied (`alt: item.altText ?? ""`)
- MIME: jpeg / png / webp / gif
- **No video**
- **`input.link` / external embed not implemented** despite `linkPreview: true` capability flag
- Post id = AT URI; URL: `https://bsky.app/profile/{handle}/post/{rkey}`

## Media rules

| Rule | Value |
|------|-------|
| Max images | 4 |
| maxMediaBytes | 1_000_000 (~1 MB) |
| Video | ✗ |
| Local path / URL / bytes | ✓ |
| Alt text | ✓ applied |

## Delete

```ts
await social.posts.delete({ platform: "bluesky", postId });
```

`com.atproto.repo.deleteRecord` — accepts AT URI or rkey.

## Capabilities

| Area | Value |
|------|-------|
| maxCharacters | 300 |
| maxImages | 4 |
| video / stories / polls | ✗ |
| altText | ✓ |
| linkPreview | flag `true` (no embed impl) |
| threads / comments | flags (no thread API on create) |
| PKCE | ✗ |
| refreshTokens | ✓ |
| accountTypes | `personal` |
| features.delete | ✓ |
| edit / analytics / webhooks / scheduling | ✗ |

## Limits

| Limit | Value |
|-------|-------|
| Characters | 300 |
| Images | ≤4 |
| Blob size | ~1 MB |
| Auth | App password → session JWT |

## Notes / quirks

- Always use app passwords, never the account password
- `credentials.bluesky` still required for `auth.connect` / `handleCallback`
- CLI scaffolds may list scope `atproto`; provider defaults to `[]`
- Threading/comments flags do not expose reply/thread helpers on `posts.create`

## Example

```ts
import {
  createSocialSDK,
  createBlueskyProvider,
  createMemoryTokenStorage,
  createMemorySessionStore,
} from "social-sdk";

const social = createSocialSDK({
  providers: [createBlueskyProvider()],
  storage: createMemoryTokenStorage(),
  sessionStore: createMemorySessionStore(),
  credentials: {
    bluesky: {
      clientId: process.env.BLUESKY_CLIENT_ID ?? "bluesky",
      clientSecret: process.env.BLUESKY_CLIENT_SECRET ?? "bluesky",
      redirectUri: process.env.BLUESKY_REDIRECT_URI!,
    },
  },
  environment: "production",
  devtools: true,
});
```

## Related

- [OAuth](../oauth.md)
- [Publishing](../publishing.md)
- [Platform differences](../platform-differences.md)
