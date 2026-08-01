# CLI: doctor, inspect, health, replay, capabilities, mock, providers

Companion commands for local diagnostics. Parent: [CLI](../cli.md). CLI: [cli-doctor](./cli-doctor.md).

Commands read `.social-sdk/*` on disk (tokens, sessions, `logs.jsonl`).

```bash
npx social-sdk <command>
```

---

## `doctor`

OAuth / token / scope diagnostics.

```bash
npx social-sdk doctor
```

Checks: scopes, refresh token presence, expiry (expired / &lt;24h / valid), pending PKCE sessions. Exit `1` on critical failures.

- CLI: `GET /api/oauth-doctor`
- Else: `.social-sdk/tokens`, `.social-sdk/sessions`

Also: `npx social-sdk health`.

---

## `inspect [id]`

```bash
npx social-sdk inspect          # recent requests (up to ~25)
npx social-sdk inspect <id>     # detail + curl + raw JSON
```

- CLI: `GET /api/requests`
- Else: `type === "request"` lines in `.social-sdk/logs.jsonl`

Enable `devtools: true` and use `social-sdk inspect`.

---

## `replay <id>`

```bash
npx social-sdk replay <request-id>
```

Prepares inspection output and curl. **Not** a live re-execution against the provider.

- CLI: `POST /api/replay`

---

## `health`

Production readiness score.

```bash
npx social-sdk health
```

| Score | Label |
|-------|-------|
| ≥90 | Production Ready |
| ≥70 | Almost Ready |
| ≥40 | Needs Work |
| &lt;40 | Not Ready (exit `1`) |

- CLI: `GET /api/readiness`
- Display may include `SOCIAL_SDK_ENV` / `NODE_ENV`

Use `npx social-sdk health`.

---

## `capabilities [platform]`

```bash
npx social-sdk capabilities
npx social-sdk capabilities x
```

Prints the capability matrix. Prefers `GET /api/capabilities`; else static catalog. Exit `1` for an unknown platform filter.

Also see [Capabilities](../capabilities.md).

---

## `mock`

```bash
npx social-sdk mock
```

Prints help for the mock provider: install tips, scenarios file, related commands. Example scenario ids: `rate_limited`, `timeout`, `invalid_token`, `provider_outage`.

See [Mock provider](../mock-provider.md) and [Mock provider](../mock-provider.md).

---

## `providers`

```bash
npx social-sdk providers
```

Static catalog of mock / x / bluesky / instagram / facebook: status, auth model, highlights, package names. Does **not** call the CLI.

---

## Related

- [cli-init](./cli-init.md)
- [cli-doctor](./cli-doctor.md)
- [CLI](../cli.md)
