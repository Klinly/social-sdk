# `auth.handleCallback` and `ConnectedAccount`

Completes OAuth after the provider redirects back with `code` and `state`. Parent: [OAuth](../oauth.md). Previous: [oauth-connect](./oauth-connect.md).

```ts
const account = await social.auth.handleCallback({
  platform: "x",
  code,
  state,
});
```

---

## Signature

```ts
handleCallback(input: AuthHandleCallbackInput): Promise<ConnectedAccount>

interface AuthHandleCallbackInput {
  platform: PlatformId;
  code: string;
  state: string;
}
```

---

## State validation

1. Loads pending session via `sessionStore.get(state)`.
2. Missing or expired session → throws `oauth_error` (“OAuth session not found or expired”).
3. `session.platform !== input.platform` → throws `oauth_error` (platform mismatch).
4. Calls `provider.oauth.callback` with:
   - `code`, `state`
   - `expectedState: session.state`
   - `codeVerifier: session.codeVerifier` (PKCE)
   - credentials + `organizationId` from the session
5. Builds `ConnectedAccount`, optionally `storage.save(account)`, then `sessionStore.delete(state)`.

**Important:** Callback persists the account only when `storage` is configured. It does **not** throw if storage is missing — you would get an account object that is not saved for later publish/list.

Use a shared session store across processes so the callback server can see the session created by `connect`.

---

## `ConnectedAccount` shape

```ts
interface ConnectedAccount {
  id: string;
  platform: PlatformId;
  accountType: AccountType; // "personal" | "business" | "page" | "organization"
  displayName: string;
  username?: string;
  avatarUrl?: string;
  externalId: string;
  organizationId?: string;
  tokens: TokenSet;
  connectedAt: number; // Unix ms
  updatedAt: number;
}

interface TokenSet {
  accessToken: string;
  refreshToken?: string;
  tokenType: "bearer" | "oauth1" | "app_password" | "session";
  expiresAt?: number; // Unix ms
  scopes?: string[];
  metadata?: Record<string, string>; // e.g. Facebook page ID, Bluesky DID
}
```

`organizationId` / `accountType` on the saved account prefer the pending session values when present.

---

## HTTP handler example

```ts
// GET /api/auth/callback/:platform
export async function GET(req: Request, { params }: { params: { platform: string } }) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error || !code || !state) {
    return Response.json({ error: error ?? "missing code/state" }, { status: 400 });
  }

  const account = await social.auth.handleCallback({
    platform: params.platform as "x",
    code,
    state,
  });

  return Response.json({
    id: account.id,
    platform: account.platform,
    displayName: account.displayName,
    username: account.username,
  });
}
```

Never return raw `accessToken` / `refreshToken` to the browser.

---

## Bluesky callback payload

After `connect("bluesky")`, your page collects credentials and encodes them as `code`:

```ts
import { encodeCredentialsCode } from "@social-sdk/bluesky";

const code = encodeCredentialsCode({
  identifier: "you.bsky.social",
  appPassword: process.env.BLUESKY_APP_PASSWORD!,
});

const account = await social.auth.handleCallback({
  platform: "bluesky",
  code,
  state,
});
// tokens.tokenType === "session"
```

---

## Mock provider

Any `code` string works with the mock provider — useful in tests.

---

## Common errors

| Code | When |
|------|------|
| `oauth_error` | Session missing/expired, platform mismatch, exchange failure |
| `configuration_error` | Missing credentials for platform |
| `invalid_token` | Provider rejected the code |

---

## Related

- [oauth-connect](./oauth-connect.md)
- [oauth-tokens](./oauth-tokens.md)
- [oauth-multi-account](./oauth-multi-account.md)
- [storage-adapters](./storage-adapters.md)
