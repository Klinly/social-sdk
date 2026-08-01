# Providers overview

Providers adapt each platform to the shared [`SocialProvider`](../architecture.md#provider-contract) contract. You register them when creating the client; the core never hard-codes platform HTTP.

```ts
import {
  createSocialSDK,
  createMockProvider,
  createXProvider,
  createBlueskyProvider,
  createInstagramProvider,
  createFacebookProvider,
} from "social-sdk";

const social = createSocialSDK({
  providers: [
    createMockProvider(),
    createXProvider(),
    createBlueskyProvider(),
    createInstagramProvider(),
    createFacebookProvider(),
  ],
  storage,
  sessionStore,
  credentials: {
    mock: { /* … */ },
    x: { /* … */ },
    bluesky: { /* … */ },
    instagram: { /* … */ },
    facebook: { /* … */ },
  },
});
```

## Implemented providers

| Platform ID | Package | Factory | Auth |
|-------------|---------|---------|------|
| `mock` | `@social-sdk/mock-provider` | `createMockProvider` | Fake OAuth + PKCE |
| `x` | `@social-sdk/x` | `createXProvider` | OAuth 2.0 PKCE |
| `bluesky` | `@social-sdk/bluesky` | `createBlueskyProvider` | App password / session |
| `instagram` | `@social-sdk/instagram` | `createInstagramProvider` | Meta OAuth (business) |
| `facebook` | `@social-sdk/facebook` | `createFacebookProvider` | Meta OAuth (pages) |

## Guides

- [X](./x.md)
- [Bluesky](./bluesky.md)
- [Instagram](./instagram.md)
- [Facebook](./facebook.md)
- [Mock provider](../mock-provider.md)

## Credentials map

Keys on `credentials` must match `provider.id`:

```ts
credentials: {
  x: { clientId, clientSecret, redirectUri, scopes? },
  bluesky: { clientId, clientSecret?, redirectUri },
  instagram: { clientId, clientSecret, redirectUri },
  facebook: { clientId, clientSecret, redirectUri },
  mock: { clientId, clientSecret, redirectUri },
}
```

The SDK does not load env vars itself — see [Installation](../installation.md).

## Escape hatch

```ts
const raw = social.provider("x");
await raw.publish(account, { text: "…" });
```

Prefer `social.auth` / `social.posts` unless you need account-specific publish today (create always uses the first stored account per platform).

## Reserved platform IDs

Typed but not implemented: `threads`, `pinterest`, `linkedin`, `tiktok`, `youtube`, `discord`, `reddit`, `mastodon`.

## Comparison

See [Platform differences](../platform-differences.md) and [Capabilities](../capabilities.md).

## Adding a provider (contributors)

1. Implement `SocialProvider` in `providers/<name>`
2. Depend on `@social-sdk/types`, `@social-sdk/utils`, `@social-sdk/oauth` as needed
3. Export `create…Provider` and wire into the meta package if desired
4. Document install, portal setup, env vars, OAuth, media rules, capabilities

See [Architecture](../architecture.md).
