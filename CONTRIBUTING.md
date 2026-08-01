# Contributing to social-sdk

Thank you for helping improve social-sdk. This project is a pnpm monorepo — contributions should follow the existing package boundaries and conventions.

By participating, you agree to follow our [Code of Conduct](./CODE_OF_CONDUCT.md).

## Prerequisites

- Node.js 20+
- [pnpm](https://pnpm.io/) 9+

## Setup

```bash
git clone https://github.com/social-sdk/social-sdk.git
cd social-sdk
pnpm install
pnpm build
```

## Development workflow

```bash
# Run all tests
pnpm test

# Watch mode
pnpm test:watch

# Typecheck all packages
pnpm typecheck

# Lint (optional locally; CI runs with continue-on-error)
pnpm lint

# Format
pnpm format
```

When changing published packages, add a [Changeset](https://github.com/changesets/changesets):

```bash
pnpm changeset
```

Select affected packages, choose semver bump (`patch`, `minor`, or `major`), and write a short summary. Maintainers use changesets to version and publish releases.

## Project structure

| Path | Purpose |
|------|---------|
| `packages/core` | SDK client, auth, posts, registry |
| `packages/types` | Shared TypeScript types |
| `packages/oauth` | OAuth helpers (PKCE, token exchange) |
| `packages/utils` | Storage adapters, logging, validation |
| `packages/mock-provider` | In-memory provider for tests and local dev |
| `packages/cli` | `social-sdk` CLI (`init`, `doctor`, …) |
| `providers/*` | Platform-specific providers |
| `examples/*` | Runnable integration examples |
| `docs/` | Documentation |

## Pull requests

1. Fork and create a feature branch from `main`.
2. Keep changes focused — one logical change per PR when possible.
3. Add or update tests for behavior changes.
4. Run `pnpm test` and `pnpm typecheck` before opening the PR.
5. Add a changeset when modifying published packages.

## Code style

- TypeScript ESM (`"type": "module"`)
- Match surrounding naming and patterns in the package you edit
- Prefer extending existing abstractions over duplicating provider logic in core

## Questions

Open a [GitHub issue](https://github.com/social-sdk/social-sdk/issues) for bugs, feature requests, or design discussions.
