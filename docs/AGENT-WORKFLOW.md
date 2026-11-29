# Agent workflow

The owner writes an issue. One agent takes that issue. The agent opens one pull request. The owner reviews and merges. Agents do not merge their own pull requests unless the owner says so.

## 1. Write the issue

Open a new issue with the **Agent task** template (`.github/ISSUE_TEMPLATE/agent-task.md`).

Fill in:

- **Goal** — one outcome, small enough for about 15 to 25 files.
- **Files involved** — the paths the agent may touch.
- **Done when** — the checklist in the template. Leave it unchecked.
- **TEST_COMMAND** — the exact line from the template, with `<command>` replaced by the command for this task. For this repository today that is `bash scripts/agent-ci.sh test`, or a single shard such as `bash scripts/agent-ci.sh test --shard 1/4`.

One issue is one task. A second task is a second issue.

## 2. How an agent picks it up

**Cursor cloud agent.** From the issue, start a Cursor cloud agent on `applicationdev-glitch/zc`. Point it at that issue. It branches from `main`, does only that task, and opens one pull request.

**Local agent.** Clone `https://github.com/applicationdev-glitch/zc`, branch from `main`, and do only the issue:

```bash
git switch main
git pull
git switch -c task/short-name
```

The agent reads `AGENTS.md` and `.cursor/rules/` before editing. It does not push to `main` and does not force-push.

## 3. Review and merge

The pull request uses `.github/pull_request_template.md`. It includes the commands that were run and their real output, plus what was not verified.

The owner reads the diff and the CI check named `test`. That check is green only when every test shard passed. Lint, type-check, and build are separate checks.

The owner merges. The agent does not merge unless the owner says so in the issue or the pull request. Nobody force-pushes the branch.

## 4. How to see progress

- `docs/PROGRESS.md` — open work, owner, pull request, status, and what was verified. The agent updates this table in the pull request.
- The GitHub issue and pull request list for `applicationdev-glitch/zc`.
- The Actions tab. Open the latest run on the pull request and read the job named `test` before calling the task done.
