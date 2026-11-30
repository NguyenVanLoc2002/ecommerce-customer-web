#!/usr/bin/env bash
set -euo pipefail

suite=${1:-}
case "$suite" in
  mocked|live) ;;
  *) echo 'Usage: bash ci/e2e.sh mocked|live' >&2; exit 2 ;;
esac
rm -rf "ci-results/$suite" "test-results/$suite"
trap 'rm -rf "test-results/$suite"' EXIT
if [[ "$suite" == live ]]; then
  node ci/live-fixture.mjs preflight
fi
export CUSTOMER_E2E_SUITE=$suite
npm run test:e2e
