#!/usr/bin/env bash
# Proves scripts/agent-ci.sh succeeds with no manifest and fails closed with one.
set -euo pipefail

SOURCE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCRIPT="$SOURCE_ROOT/scripts/agent-ci.sh"

if [[ ! -f "$SCRIPT" ]]; then
  echo "FAIL: missing $SCRIPT" >&2
  exit 1
fi

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

empty="$tmp/empty"
manifest="$tmp/manifest"
mkdir -p "$empty/scripts" "$manifest/scripts"
cp "$SCRIPT" "$empty/scripts/agent-ci.sh"
cp "$SCRIPT" "$manifest/scripts/agent-ci.sh"
printf '%s\n' '{ "name": "unwired" }' >"$manifest/package.json"

run() {
  local dir="$1"
  shift
  (
    cd "$dir"
    bash scripts/agent-ci.sh "$@"
  )
}

for c in install lint typecheck build; do
  run "$empty" "$c"
done
run "$empty" test --shard 2/4
run "$empty" test --shard 3/4
run "$empty" test --shard 4/4

for c in install lint typecheck build test; do
  if run "$manifest" "$c"; then
    echo "FAIL: ${c} succeeded even though package.json is unwired" >&2
    exit 1
  fi
done

if run "$empty" test --shard 0/4; then
  echo "FAIL: shard 0/4 should be rejected" >&2
  exit 1
fi

if run "$empty" test --shard 5/4; then
  echo "FAIL: shard 5/4 should be rejected" >&2
  exit 1
fi

echo "agent-ci contract: OK"
