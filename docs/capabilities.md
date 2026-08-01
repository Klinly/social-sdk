# Capabilities

Query what a platform (or connected account) supports before building composers, media pickers, or platform selectors.

```ts
const caps = await social.capabilities("instagram");
// or:
const caps = await social.capabilities(account);
```

Capabilities are returned by each provider’s `capabilities()` implementation. Prefer runtime discovery over hard-coding limits from docs.

## Shape: `PlatformCapabilities`

```ts
interface PlatformCapabilities {
  platform: PlatformId;
  posts: PostCapabilities;
  authentication: AuthCapabilities;
  permissions: string[];
  features: {
    delete: boolean;
    edit: boolean;
    comments: boolean;
    analytics: boolean;
    webhooks: boolean;
    scheduling: boolean;
  };
  accountTypes: AccountType[];
  raw?: unknown;
}
```

### Posts

| Field | Type | Meaning |
|-------|------|---------|
| `text` | `boolean` | Text/caption supported (Instagram: captions; text-alone still fails) |
| `images` | `boolean` | Image upload/attach |
| `video` | `boolean` | Video support |
| `stories` | `boolean` | Stories API (flag; no core stories API yet) |
| `threads` | `boolean` | Threading capability **flag**; no multi-post helper on `posts.create` |
| `polls` | `boolean` | Polls |
| `linkPreview` | `boolean` | Link preview / embeds (may be aspirational — verify provider behavior) |
| `altText` | `boolean` | Alt text support (X flags true but does not send alt text today) |
| `maxCharacters` | `number` | Text/caption limit |
| `maxImages` | `number` | Max images per post |
| `maxVideoDurationSec` | `number?` | Max video length |
| `maxMediaBytes` | `number?` | Max media size |
| `supportedMimeTypes` | `string[]` | Allowed MIME types |

### Authentication

| Field | Type | Meaning |
|-------|------|---------|
| `business` | `boolean` | Business accounts |
| `personal` | `boolean` | Personal accounts |
| `pages` | `boolean` | Page accounts |
| `organizations` | `boolean` | Org accounts |
| `pkce` | `boolean` | PKCE required/supported |
| `refreshTokens` | `boolean` | Refresh available |

### Features

Feature flags describe provider intent. **Core product APIs do not yet expose** real analytics, webhooks, edit, or scheduling — even when a flag is `true` (common on Instagram/Facebook/mock). Use flags for UI gating with that caveat.

## Example: build a composer

```ts
async function canAttachVideo(platform: PlatformId) {
  const caps = await social.capabilities(platform);
  return caps.posts.video;
}

async function maxLen(platform: PlatformId) {
  const caps = await social.capabilities(platform);
  return caps.posts.maxCharacters;
}

const ig = await social.capabilities("instagram");
if (!ig.posts.text || ig.posts.maxImages < 1) {
  // defensive — IG still requires media for publish
}
if (ig.features.delete) {
  // show delete control
}
```

## Snapshot by provider (implemented)

Approximate defaults from provider capability getters. Always call `social.capabilities()` for the live object.

| | Mock | X | Bluesky | Instagram | Facebook |
|---|:---:|:---:|:---:|:---:|:---:|
| maxCharacters | 5000 | 280 | 300 | 2200 | 63206 |
| maxImages | 10 | 4 | 4 | 10 | 10 |
| video | ✓ | ✓ (~140s) | ✗ | ✓ (~900s) | ✗ |
| altText | ✓ | flag ✓* | ✓ | ✗ | ✗ |
| delete | ✓ | ✓ | ✓ | ✓ | ✓ |
| PKCE | ✓ | ✓ | ✗ | ✗ | ✗ |
| accountTypes | many | personal | personal | business | page |

\*X sets `altText: true` but does not currently apply alt text on upload.

CLI helper:

```bash
npx social-sdk capabilities
npx social-sdk capabilities x
```

CLI: **Capabilities** view (shortcut `8`) — see [CLI](./cli.md).

## Related

- [Platform differences](./platform-differences.md)
- [Publishing](./publishing.md)
- [Provider overview](./providers/overview.md)
