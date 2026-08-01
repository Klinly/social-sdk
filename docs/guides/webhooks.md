# Webhooks (stubs only)

Honest status: social-sdk does **not** ship a production webhook product API on the core client. Capability flags and scaffolds exist so you can wire your own receivers.

Parent: [Docs README](../README.md).

---

## What exists today

| Piece | Reality |
|-------|---------|
| Core client (`createSocialSDK`) | No `social.webhooks.*` API |
| Capability flags | Some providers report `features.webhooks` (e.g. mock, Instagram, Facebook catalog) |
| CLI `init` scaffolds | `POST /api/social/webhooks/:platform` **stub** that logs body/headers |
| Mock provider | `emitWebhook` / `getWebhooks()` helpers for local demos |
| CLI | `GET /api/webhooks` reader; scenario `webhook_failure` |
| Readiness checklist | Always **warns**: handlers are app-owned |

Analytics/webhooks for real providers are not first-class SDK product APIs — see FEATURES.md “Not yet implemented”.

---

## Scaffold stub

Generated handlers look like:

```ts
export async function handleWebhook(
  platform: string,
  body: unknown,
  headers: Headers | Record<string, string | string[] | undefined>,
) {
  // Stub — verify signatures and dispatch events here.
  console.log(`[webhook:${platform}]`, { body, headers });
  return { ok: true };
}
```

`.env.example` may include optional `*_WEBHOOK_SECRET` placeholders. You must implement verification per platform docs (Meta signed payloads, etc.).

---

## Wire your own

1. Expose an HTTPS endpoint your platform can reach.
2. Verify signatures / challenge handshakes using the platform’s rules.
3. Map events to your domain (store, queue, notify).
4. Optionally call social-sdk APIs (`posts.delete`, `auth.refresh`, …) from workers — the SDK does not ingest webhooks for you.

```ts
// Example shape only — verification is your responsibility
app.post("/api/social/webhooks/:platform", async (req, res) => {
  const platform = req.params.platform;
  // verifySignature(platform, req) …
  // enqueue(platform, req.body)
  res.status(200).json({ ok: true });
});
```

---

## Local testing with mock

```ts
const { sdk, provider } = await createMockSocialSDK({ environment: "sandbox" });
await provider.emitWebhook("post.created", { postId: "p1" });
console.log(await provider.getWebhooks());
```

Force failures with scenario `webhook_failure` — [scenarios](../mock-provider.md).

---

## Related

- [cli-init](../tooling/cli-init.md)
- [devtools-readiness](../tooling/devtools-readiness.md)
- [Mock provider](../mock-provider.md)
- [Capabilities](../capabilities.md)
