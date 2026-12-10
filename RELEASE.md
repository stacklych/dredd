# Release process

This is a Yarn-workspaces monorepo publishing two packages to npm:

- [`@stacklych/dredd`](https://www.npmjs.com/package/@stacklych/dredd)
- [`@stacklych/dredd-transactions`](https://www.npmjs.com/package/@stacklych/dredd-transactions)

The fork's version line starts at the **0.1.0** baseline, reset from the
inherited upstream numbers.

## Versioning policy

- The two packages are versioned **in lockstep**: both carry the same version
  and are released together. This is not a style preference — `publish-npm.yml`
  publishes both packages on every `v*` tag, so releasing one alone would
  attempt to republish the other at an unchanged version and fail the workflow.
- When the versions move, bump the internal `@stacklych/dredd-transactions`
  range in `packages/dredd/package.json` to match.
- Semantic Versioning, with the usual 0.x reading: while the major is `0`, a
  **breaking change takes a minor bump**. Narrowing `engines.node` counts as
  breaking (see v0.5.0); so does removing a feature (v0.4.0) or changing the
  module system (v0.2.0).
- Tags are `v<version>` (for example `v0.5.0`) — a single tag for the release,
  not one per package. The publish workflows trigger on `v*`, so any other tag
  name silently publishes nothing.

## Before cutting a release

Check the documentation that ships inside the packages. `README.md` is listed
in each package's `files`, so it renders on the npm page and is effectively
part of the release. It has drifted before — v0.4.0 shipped a README claiming
`Node.js >= 20` against a real floor of `>=22`, and both READMEs pointed at the
abandoned unscoped upstream packages.

Verify against the code, not from memory:

- the Node requirement in `packages/dredd/README.md` matches `engines.node`
- install commands use the `@stacklych/` scoped names
- the supported OpenAPI versions match what the compiler actually accepts, in
  both READMEs and `docs/usage-cli.rst`

## Cutting a release

The version-bump pull request is the release: merging it publishes.

1. Branch from an up-to-date `main`.
2. Set `version` in **both** `packages/*/package.json`, and update the
   `@stacklych/dredd-transactions` range in `packages/dredd/package.json`.
3. Run `yarn install` so `yarn.lock` reflects the new versions.
4. Write the release notes in `.github/release-notes/v<version>.md`. **GitHub
   Releases are the release notes of record**: there is no changelog file. If
   the file is missing, GitHub generates notes from the merged pull requests.
5. Verify locally: `yarn build`, `yarn lint`, `yarn prettify:check`,
   `yarn test`, `yarn test:smoke`, `yarn test:coverage`. The smoke driver packs
   both packages and installs the tarballs together, so the not-yet-published
   internal range resolves locally instead of 404ing against the registry.
6. Open a pull request and let CI go green. Squash-merge with a lowercase
   subject: commitlint re-lints the squash subject on the push to `main`.

## What the merge does

The `release` workflow runs on every push to `main` that changes
`packages/dredd/package.json`. If `v<version>` is not tagged yet, it:

- checks that both packages carry the same version (they are released in
  lockstep: `publish-npm` publishes both, and republishing an unchanged
  version fails);
- creates the tag `v<version>` on the merge commit and the GitHub Release with
  the notes file;
- starts `publish-npm` and `publish-docker` for the tag. A tag created by the
  workflow's own token does not trigger other workflows, so it starts them
  with `workflow_dispatch`.

**`publish-npm`**: a `verify` job (`install`, `build`, `lint`, `test` on
Node 22.x) gates the `publish` job, which publishes `dredd-transactions` then
`dredd`. It uses npm trusted publishing (OIDC, with a provenance attestation)
once each package lists `stacklych/dredd`, workflow `publish-npm.yml`, as a
trusted publisher on npmjs.com. Until then npm falls back to the `NPM_TOKEN`
secret.

**`publish-docker`**: builds `linux/amd64` and `linux/arm64` on native
runners, smoke-tests each architecture, pushes by digest, then assembles a
multi-arch manifest tagged `<version>`, `<major>.<minor>`, and `latest`.

Pushing a `v*` tag by hand still triggers both publish workflows. Both can also
be started by hand for an existing tag (Actions, Run workflow, `tag`), for
example to retry a failed publish without moving the tag.

Publishing is effectively irreversible: npm's unpublish window is 72 hours, and
a version number can never be reused.

## After publishing

Verify, rather than assuming the workflows did what they claim:

- `npm view @stacklych/dredd version` and the same for
  `@stacklych/dredd-transactions`
- the published README carries the current content
  (`npm view @stacklych/dredd@<version> readme`)
- Docker Hub shows `<version>`, `<major>.<minor>`, and `latest`, each with
  both architectures
- the GitHub Release exists and is marked Latest

## Not covered by the release workflows

- **The Docker Hub repository description.** It is generated from
  `.github/dockerhub-overview.md` and an inline `short-description` in
  `.github/workflows/dockerhub-description.yml`, by a workflow that runs only
  when those two files change. Nothing about tagging or pushing an image
  updates it, and because the workflow overwrites the live page wholesale, a
  stale source silently reverts any manual edit made on Docker Hub. Update
  those files whenever supported formats or the Node base image change.
- **Release notes.** There is no changelog file. `CHANGELOG.md` was removed
  after v0.5.0: it had not been maintained since the 0.1.0 baseline and still
  described that baseline as `Unreleased`, so it misinformed anyone who read
  it. Release notes live in `.github/release-notes/` and the GitHub Release.
