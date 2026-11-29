# AGENTS.md

This repository (`applicationdev-glitch/zc`) is the workspace for AI agents. It has no application code and no website. Agents work manager-plus-workers: the owner writes one issue, one agent does that issue on one branch, and the owner merges.

## Commands

Run these from the repository root. They call `scripts/agent-ci.sh`.

| Task | Command |
| --- | --- |
| Install | `bash scripts/agent-ci.sh install` |
| Lint | `bash scripts/agent-ci.sh lint` |
| Type-check | `bash scripts/agent-ci.sh typecheck` |
| Build | `bash scripts/agent-ci.sh build` |
| Test | `bash scripts/agent-ci.sh test` |
| Test shard | `bash scripts/agent-ci.sh test --shard 1/4` |

Shards in CI are `1/4`, `2/4`, `3/4`, and `4/4`. Shard `1/4` runs `tests/agent-ci-contract.sh`. The other shards succeed with no assigned tests until a real suite is wired.

There is no package manifest yet, so install, lint, type-check, and build are successful no-ops. If a manifest appears (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, or the other names in `scripts/agent-ci.sh`) before that script calls the real toolchain, every command exits non-zero. Update the script and this file in the same pull request. Do not paper over the failure.

GitHub Actions runs the same commands. Each job restores `actions/cache` on the install paths, runs install, then runs its own command. The check named `test` passes only when every test shard passed.

## Folder layout

```
AGENTS.md                          this file
.cursor/rules/                     always-on and glob-scoped agent rules
.github/pull_request_template.md   required pull request sections
.github/ISSUE_TEMPLATE/agent-task.md
.github/workflows/ci.yml           install, lint, type-check, build, sharded tests, test gate
docs/AGENT-WORKFLOW.md             how an issue becomes a merged pull request
docs/PROGRESS.md                   open work, owner, pull request, status, verification
scripts/agent-ci.sh                the only CI command entrypoint
tests/agent-ci-contract.sh         fails closed when a manifest is unwired
```

Do not add application source here until an issue asks for it.

## Binding rules

- One task = one branch = one pull request. Never push to the `main` branch. Never force-push. Never merge your own pull request unless the owner says so.
- Never skip, delete, or weaken a test to make it pass. Every change comes with tests.
- Never read, print, or commit secrets or `.env` files. Never put credentials in code, logs, or prompts.
- Database migrations are additive only. Never edit an applied migration.
- Keep changes small (about 15 to 25 files). Split larger work.
- Before saying "done": run the build, lint, type-check, and the tests you touched, paste the real output in the pull request, and check the final CI result yourself. Never claim green without reading it.
- If blocked, stop and write the exact blocker. Do not guess or work around these rules.
