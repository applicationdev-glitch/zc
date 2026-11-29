#!/usr/bin/env bash
# Single entrypoint for local agents and GitHub Actions.
# Succeeds when the repo has no package manifest.
# Exits non-zero if a manifest exists and the real toolchain is not wired here.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

usage() {
  echo "usage: scripts/agent-ci.sh install|lint|typecheck|build|test [--shard N/M]" >&2
  exit 2
}

manifest_present() {
  local f
  for f in \
    package.json \
    pnpm-lock.yaml \
    yarn.lock \
    bun.lock \
    bun.lockb \
    pyproject.toml \
    requirements.txt \
    Pipfile \
    go.mod \
    Cargo.toml \
    composer.json \
    Gemfile \
    pom.xml \
    build.gradle \
    build.gradle.kts
  do
    if [[ -e "$ROOT/$f" ]]; then
      return 0
    fi
  done
  return 1
}

refuse_if_unwired() {
  local cmd="$1"
  if manifest_present; then
    echo "ERROR: a package manifest is present, but '${cmd}' is not wired to a real toolchain." >&2
    echo "Update scripts/agent-ci.sh and AGENTS.md in the same pull request. This command will not pass until you do." >&2
    exit 1
  fi
}

cmd="${1:-}"
if [[ $# -gt 0 ]]; then
  shift
fi

shard=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --shard)
      if [[ $# -lt 2 ]]; then
        usage
      fi
      shard="$2"
      shift 2
      ;;
    *)
      usage
      ;;
  esac
done

case "$cmd" in
  install | lint | typecheck | build)
    if [[ -n "$shard" ]]; then
      usage
    fi
    refuse_if_unwired "$cmd"
    echo "agent-ci: ${cmd} OK (no package manifest; command is a no-op)"
    ;;
  test)
    if [[ -n "$shard" ]]; then
      if [[ ! "$shard" =~ ^[1-9][0-9]*/[1-9][0-9]*$ ]]; then
        echo "ERROR: --shard must look like N/M (for example 1/4)" >&2
        exit 2
      fi
      n="${shard%%/*}"
      m="${shard##*/}"
      if ((n > m)); then
        echo "ERROR: shard ${shard} is out of range" >&2
        exit 2
      fi
    fi
    refuse_if_unwired "test"
    if [[ -z "$shard" || "$shard" == 1/* ]]; then
      echo "agent-ci: test${shard:+ shard ${shard}} running tests/agent-ci-contract.sh"
      bash "$ROOT/tests/agent-ci-contract.sh"
    else
      echo "agent-ci: test shard ${shard} OK (no tests assigned to this shard)"
    fi
    ;;
  *)
    usage
    ;;
esac
