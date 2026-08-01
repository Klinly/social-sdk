# `auth.connect` deep dive

Starts the OAuth (or Bluesky app-password) flow for a platform. Parent: [OAuth](../oauth.md). Next: [oauth-callback](./oauth-callback.md).

```ts
const result = await social.auth.connect(platform, options?);
```

---

## Signature

```ts
connect(
  platform: PlatformId,
  options?: AuthConnectOptions,
): Promise<AuthConnectResult>

interface AuthConnectOptions {
  scopes?: string[];
  accountType?: "personal" | "business" | "page" | "organization";
  organizationId?: string;
  state?: string;
}

interface AuthConnectResult {
  authorizationUrl: string;
  state: string;
  codeVerifier?: string;
  expiresAt: number; // Unix ms when pending session expires
}
```

---

## Options

| Field | Description |
|-------|-------------|
| `scopes` | Override provider default scopes (and/or credentials.scopes). |
| `accountType` | Hint for providers that care (e.g. Instagram business, Facebook page). |
| `organizationId` | Multi-tenant stamp; falls back to config `organizationId`. |
| `state` | Opaque app state passed into the provider start; CSRF `state` is still produced/returned. |

---

## What happens

1. Resolves provider from the registry; throws if unregistered.
2. Requires `credentials[platform]` → else `configuration_error`.
3. Calls `provider.oauth.start({ credentials, scopes, state, accountType, organizationId })`.
4. Saves a `PendingOAuthSession` in `sessionStore` (in-memory default if you omitted one): `state`, optional `codeVerifier` (PKCE), `redirectUri`, scopes, org, account type, `expiresAt`.
5. Returns `authorizationUrl` + `state` (+ `codeVerifier` when PKCE).

Redirect the user (or open a browser) to `authorizationUrl`.

---

## PKCE

Providers that support PKCE (notably **X** and **mock**) return a `codeVerifier`. The SDK also persists it on the pending session so `handleCallback` can complete the exchange.

```ts
const { authorizationUrl, state, codeVerifier, expiresAt } =
  await social.auth.connect("x", {
    scopes: ["tweet.read", "tweet.write", "users.read", "offline.access"],
  });

// codeVerifier is stored in sessionStore — you normally do not need to persist it yourself
```

Do not log the verifier. Prefer a durable `sessionStore` in multi-process apps — [storage-adapters](./storage-adapters.md).

---

## Redirect URI

`credentials[platform].redirectUri` must match:

- The URI registered in the platform developer console
- The route that will call `auth.handleCallback`

Example (Next.js-style):

```ts
credentials: {
  x: {
    clientId: process.env.X_CLIENT_ID!,
    clientSecret: process.env.X_CLIENT_SECRET!,
    redirectUri: "http://localhost:3000/api/auth/callback/x",
  },
}
```

```ts
// GET /api/auth/:platform — start
const { authorizationUrl } = await social.auth.connect(platform);
return Response.redirect(authorizationUrl);
```

---

## Bluesky (app password)

Bluesky does not use classic browser OAuth here. `connect("bluesky")` builds a URL on **your** `redirectUri` with `flow=app_password`. Your UI collects identifier + app password, encodes them as `code`, then calls `handleCallback`. See [Bluesky](../providers/bluesky.md) and [oauth-callback](./oauth-callback.md).

---

## Example (X)

```ts
import { createSocialSDK, createXProvider, createFilesystemTokenStorage, createFilesystemSessionStore } from "social-sdk";

const social = createSocialSDK({
  providers: [createXProvider()],
  storage: createFilesystemTokenStorage(),
  sessionStore: createFilesystemSessionStore(),
  credentials: {
    x: {
      clientId: process.env.X_CLIENT_ID!,
      clientSecret: process.env.X_CLIENT_SECRET!,
      redirectUri: process.env.X_REDIRECT_URI!,
    },
  },
});

const { authorizationUrl, state, expiresAt } = await social.auth.connect("x", {
  accountType: "personal",
  organizationId: "org_123",
});

console.log({ authorizationUrl, state, expiresAt });
```

---

## Common errors

| Code | When |
|------|------|
| `configuration_error` | Missing credentials or unregistered provider |
| (provider) `oauth_error` | Upstream start failure |

---

## Related

- [oauth-callback](./oauth-callback.md)
- [oauth-tokens](./oauth-tokens.md)
- [OAuth Doctor](../tooling/devtools-doctor.md)
