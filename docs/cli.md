# CLI

Binary: **`social-sdk`** (from package `social-sdk` or `@social-sdk/cli`).

```bash
npx social-sdk <command>
# or, after install:
pnpm exec social-sdk <command>
```

**In this section:** [Init](./tooling/cli-init.md) · [Doctor & more](./tooling/cli-doctor.md)

## Commands

| Command | Purpose |
|---------|---------|
| [`init`](#init) | Scaffold an app with OAuth + publish routes |
| [`doctor`](#doctor) | OAuth / token / scope diagnostics |
| [`inspect`](#inspect) | List or inspect captured requests |
| [`providers`](#providers) | Provider catalog highlights |
| [`replay`](#replay) | Prepare curl for a request id |
| [`mock`](#mock) | Mock provider tips |
| [`capabilities`](#capabilities) | Capability matrix |
| [`health`](#health) | Production readiness score |

Commands read `.social-sdk/*` on disk (tokens, sessions, `logs.jsonl`). Enable capture with `devtools: true` on the SDK client.

---

### `init`

Scaffold Next.js, Express, Hono, or Fastify with connect / callback / publish routes.

| Flag | Description | Default |
|------|-------------|---------|
| `--framework` | `nextjs`, `express`, `hono`, `fastify` | interactive prompt |
| `--dir` | Output directory | `.` |
| `--providers` | Comma-separated IDs | `mock,x` |
| `--typescript` | TypeScript project | `true` |
| `--no-typescript` | JavaScript project | — |
| `--skip-install` | Skip package install | `false` |

Supported provider IDs: `mock`, `x`, `bluesky`, `instagram`, `facebook`. Unknown IDs are warned and skipped.

```bash
npx social-sdk init --framework nextjs --providers mock,x,bluesky
```

Typical generated routes:

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/social/connect/:platform` | Start connect |
| GET | `/api/social/callback/:platform` | OAuth callback |
| POST | `/api/social/publish` | Publish |

After scaffold: copy `.env.example` → `.env`, set credentials, run the app’s `dev` script, open a connect URL.

---

### `doctor`

OAuth / token / scope diagnostics from `.social-sdk/tokens` and `.social-sdk/sessions`.

Checks include: scopes, refresh token presence, expiry (expired / &lt;24h / valid), pending PKCE sessions.

```bash
npx social-sdk doctor
```

Exit code `1` on critical failures.

---

### `inspect [id]`

```bash
npx social-sdk inspect          # recent requests (lists up to ~25)
npx social-sdk inspect <id>     # detail + curl + raw JSON
```

Reads `type === "request"` lines from `.social-sdk/logs.jsonl` (requires `devtools: true` while the SDK runs).

---

### `providers`

Static catalog of mock / x / bluesky / instagram / facebook: status, auth model, highlights, package names.

```bash
npx social-sdk providers
```

---

### `replay <id>`

```bash
npx social-sdk replay <request-id>
```

Prepares inspection output and curl from local logs. This is **not** a live re-execution against the provider.

---

### `mock`

Prints help for the mock provider: install tips, scenarios file, related commands. Example scenario ids: `rate_limited`, `timeout`, `invalid_token`, `provider_outage`.

```bash
npx social-sdk mock
```

See [Mock provider](./mock-provider.md).

---

### `capabilities [platform]`

```bash
npx social-sdk capabilities
npx social-sdk capabilities x
```

Prints the capability matrix from a static catalog. Exit `1` for an unknown platform filter.

---

### `health`

Production readiness score from checklist heuristics over `.social-sdk`.

```bash
npx social-sdk health
```

| Score | Label |
|-------|-------|
| ≥90 | Production Ready |
| ≥70 | Almost Ready |
| ≥40 | Needs Work |
| &lt;40 | Not Ready (exit `1`) |

Labels may incorporate `SOCIAL_SDK_ENV` / `NODE_ENV` for display only.

---

## Related

- [Quickstart](./quickstart.md)
- [Installation](./installation.md)
- [Mock provider](./mock-provider.md)
