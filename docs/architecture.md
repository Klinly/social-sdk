# Architecture

social-sdk is a **pnpm monorepo**. The core client orchestrates providers through a shared contract. Providers call official platform APIs with your credentials. Nothing is proxied through a social-sdk cloud.

## Design principles

1. **BYO credentials** — apps own OAuth apps and secrets
2. **Provider contract** — quirks stay inside provider packages
3. **Pluggable storage** — tokens and OAuth sessions are your responsibility
4. **Structured errors** — stable codes + retry hints
5. **Local DX** — filesystem recorder + CLI without shipping a control plane

## Monorepo layout

```
social-sdk/
  packages/
    core/            # createSocialSDK, auth, posts, registry
    types/           # PlatformId, SocialProvider, errors, …
    utils/           # storage, HTTP, validation, recorder, errors
    oauth/           # PKCE, authorize URL, token exchange
    mock-provider/   # mock SocialProvider + scenarios
    cli/             # social-sdk binary
    social-sdk/      # meta package (re-exports + bin)
  providers/
    x/
    bluesky/
    instagram/
    facebook/
  apps/
    www/             # marketing / docs site
  examples/
  docs/
```

Published npm names:

| Package | Role |
|---------|------|
| `social-sdk` | Meta: re-exports + CLI |
| `@social-sdk/core` | Client |
| `@social-sdk/types` | Shared types |
| `@social-sdk/utils` | Utilities |
| `@social-sdk/oauth` | OAuth helpers |
| `@social-sdk/mock-provider` | Mock |
| `@social-sdk/cli` | CLI |
| ``@social-sdk/cli`` | CLI |
| `@social-sdk/x` | X |
| `@social-sdk/bluesky` | Bluesky |
| `@social-sdk/instagram` | Instagram |
| `@social-sdk/facebook` | Facebook |

## Package graph

```
                  @social-sdk/types
                        ▲
                        │
                  @social-sdk/utils
                        ▲
                        │
                  @social-sdk/oauth
                     ▲     ▲
                     │     │
              providers/*  │
                     ▲     │
                     │     │
              @social-sdk/core
                     ▲
                     │
                 social-sdk  ──►  cli, mock-provider, providers
```

- Providers depend on `types` / `utils` / `oauth`, **not** on `core`.
- Core depends on the `SocialProvider` interface from `types`.
- Meta `social-sdk` re-exports a convenient public surface for apps.

## Provider contract

```ts
interface SocialProvider {
  readonly id: PlatformId;
  readonly name: string;
  oauth: {
    getDefaultScopes(accountType?: string): string[];
    start(options: OAuthStartOptions): Promise<OAuthStartResult>;
    callback(input: OAuthCallbackInput): Promise<OAuthCallbackResult>;
    refresh(input: RefreshTokenInput): Promise<RefreshTokenResult>;
    disconnect(account: ConnectedAccount, credentials?: OAuthCredentials): Promise<void>;
    validate(account: ConnectedAccount): Promise<ValidateTokenResult>;
  };
  publish(account, input: Omit<CreatePostInput, "platforms">): Promise<PublishResultItem>;
  delete(account, input: DeletePostInput): Promise<DeletePostResult>;
  upload(account, media: MediaItem): Promise<UploadResult>;
  capabilities(account?: ConnectedAccount): Promise<PlatformCapabilities>;
}
```

Core never embeds platform HTTP details. Adding a provider means implementing this interface and registering it in `createSocialSDK({ providers: […] })`.

## Request path (publish)

```
posts.create
  → validate input (Zod)
  → for each platform (parallel):
       resolve first ConnectedAccount from TokenStorage
       soft validate / refresh tokens
       provider.publish(account, payload)
       record request/timeline (if recorder)
  → aggregate CreatePostResult
```

## Platform IDs

Implemented: `mock`, `x`, `bluesky`, `instagram`, `facebook`.

Reserved in types (no packages yet): `threads`, `pinterest`, `linkedin`, `tiktok`, `youtube`, `discord`, `reddit`, `mastodon`. Extensible via branded `string`.

## Environments

`SdkEnvironment = "sandbox" | "shadow" | "production"` is a label on the client and recorder. It does not swap implementations. Choose mock vs real providers explicitly.

## Gaps (accurate)

| Area | Status |
|------|--------|
| Analytics / webhooks product APIs | Not on core; mock helpers + flags only |
| Multi-post threading | Capability flag only |
| `SocialSDKConfig.retry` | Declared, not wired through client |
| Durable idempotency | Memory only |
| Account id on `posts.create` | Always first account per platform |

See [FEATURES.md](../FEATURES.md).

## Related

- [Client](./client.md)
- [Storage](./storage.md)
- [Provider overview](./providers/overview.md)
- [CLI](./cli.md)
