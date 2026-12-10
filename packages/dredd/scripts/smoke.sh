#!/bin/bash
# Performs a smoke test verifying the package produced by the build
# is installable and that Dredd's core life functions are okay

# Aborts as soon as anything returns non-zero exit status
set -e

TMPDIR="$(mktemp -d)"
PROJECT_DIR="$(pwd)/../.."

# Pack a monorepo package into a tarball inside $TMPDIR and echo its filename.
# Note: only packing here, NOT installing. The tarballs are installed
# together (see below) so dredd gets the local dredd-transactions build.
pack() {
  PACKAGE="$1"

  cd "$PROJECT_DIR/packages/$PACKAGE"
  TARBALL="$(npm pack | tail -n1)"
  mv "$PROJECT_DIR/packages/$PACKAGE/$TARBALL" "$TMPDIR"

  echo "$TARBALL"
}

# Prepare a throwaway project to install the packed tarballs into
cd "$TMPDIR" && npm init --yes > /dev/null

# Pack both packages first.
DREDD_TRANSACTIONS_TARBALL="$(pack dredd-transactions)"
DREDD_TARBALL="$(pack dredd)"

cd "$TMPDIR"

# Install BOTH tarballs in a single command, so npm satisfies dredd's
# '@stacklych/dredd-transactions' dependency from the local tarball instead
# of the registry (which may not have this version yet).
npm install --no-save "$DREDD_TRANSACTIONS_TARBALL" "$DREDD_TARBALL"

# Test the command-line interface is installed and runs
"$TMPDIR/node_modules/.bin/dredd" --version

# Test the JavaScript API (the package is ESM)
node --input-type=module -e 'import Dredd from "@stacklych/dredd"; process.exitCode = new Dredd({}).run ? 0 : 1;'

rm -fr "$TMPDIR"
