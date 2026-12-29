---
name: release
description: >-
  Guides commits, Changesets, versioning, and npm releases for the sanity-image monorepo.
  Use when committing changes to packages/*, creating a changeset, preparing a release,
  or answering questions about versioning and publishing in this repository.
---

# Sanity Image Release & Changeset Workflow

All four publishable packages (`sanity-image-core`, `react-sanity-image`, `solid-sanity-image`,
`vue-sanity-image`) use Changesets with **fixed** versioning (`.changeset/config.json`) and
automated publishing via `.github/workflows/release.yml` (npm Trusted Publishing / OIDC).

## 1. Decide whether a changeset is needed

- **Add a changeset** for any change that affects published package behavior, types, exports,
  dependencies, or package READMEs under `packages/*`.
- **Skip a changeset** for internal-only changes (playgrounds in `apps/*`, CI workflows,
  `scripts/*`, tests with no runtime/type change, `CONTRIBUTING.md`, `.agents/*`).

## 2. Choose the bump type

- **`patch`**: bug fixes, JSDoc/README fixes, internal performance or bundle improvements.
- **`minor`**: new features, or breaking changes while in `0.x`.
- **`major`**: `1.0.0` release or breaking changes once on `>=1.0.0`.

## 3. Create the changeset

- **Interactive**: run `vp run changeset`.
- **Non-interactive**: create a markdown file in `.changeset/` (for example `.changeset/fix-crop-rounding.md`):

```markdown
---
'sanity-image-core': patch
---

Short user-facing summary of the change (include migration notes if breaking).
```

Fixed versioning automatically bumps all four packages together when the release PR is generated.
Keep one changeset per logical change/PR, written for package consumers rather than internal commit
details, and commit the `.changeset/*.md` file alongside the code.

## 4. Validate before pushing

Run the full verification pipeline:

```sh
vp run ready
```

This runs formatting, lint, typechecking (`vp check`), all unit/SSR/browser/JSX tests, package and
playground builds, and `scripts/check-packages.mjs` (`pnpm pack --dry-run` tarball checks).

## 5. Automated release flow (do not edit versions manually)

- **Never** hand-edit `"version"` in `packages/*/package.json` or `CHANGELOG.md`.
- Pushing commits with `.changeset/*.md` files to `main` triggers `.github/workflows/release.yml`,
  which opens or updates the **“Version Packages”** PR.
- Merging the **“Version Packages”** PR automatically runs `vp run ready`, packs all four packages,
  publishes them to npm via Trusted Publishing, pushes `...@<version>` git tags, and creates GitHub
  Releases.
- For future prereleases (`rc`/`beta`), use Changesets pre-mode (`pnpm changeset pre enter rc` /
  `pnpm changeset pre exit`) rather than editing versions by hand.
