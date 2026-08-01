# Changesets

This monorepo uses [Changesets](https://github.com/changesets/changesets) to manage versions and changelogs.

## Adding a changeset

When your PR changes a published package, run:

```bash
pnpm changeset
```

Follow the prompts to select packages and describe the change. Commit the generated file under `.changeset/`.

## Release process

Maintainers merge the "Version Packages" PR created by the release workflow. That PR bumps versions and updates changelogs. After merge, packages are published to npm.

Linked packages (`social-sdk`, `@social-sdk/core`, providers, etc.) share a single version line — bump one, bump all in the linked group.
