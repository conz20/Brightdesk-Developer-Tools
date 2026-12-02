# Portfolio GitHub Actions health audit

## Purpose

`brightdesk-dev ci-check` reads the newest GitHub Actions workflow run for the `main` branch in every repository listed by the current `config/repository-allowlist.json`. It then reads the jobs for that one run and reports whether jobs were assigned a runner and whether any job steps were recorded.

This is an operator-facing health summary, not a build system, test runner, workflow manager or release approval.

## Run

From the Brightdesk Developer Tools repository root, with the GitHub CLI installed and authenticated:

```sh
node bin/brightdesk-dev.mjs ci-check
node bin/brightdesk-dev.mjs ci-check --json
```

The command uses the checked-in Brightdesk repository allowlist and reads the latest `main`-branch run for each entry. The report includes the run name, event, head commit, update time, run URL, jobs, runner assignment, runner name, labels, step count and failed-job count.

## Status meanings

- `passed`: GitHub reports the latest run completed successfully.
- `failed-before-steps`: a run failed, failed jobs were returned, and none of those jobs records any execution step or runner assignment. This shows that the recorded job steps never began; it does **not** prove why. Do not automatically call it a runner outage.
- `failed-after-steps`: a run failed and at least one job records steps. Inspect the linked run in GitHub to identify the failing command or action.
- `failed-unknown`: GitHub reports failure but the available job evidence cannot establish whether steps started.
- `in-progress`: GitHub has not completed the latest run.
- `cancelled` / `skipped`: GitHub reports that outcome. Neither is a pass.
- `no-runs`: no run was returned for the main branch. This is not a pass.
- `inaccessible`: the account cannot read the repository's Actions metadata, or GitHub reports that it is unavailable.
- `invalid-evidence`: the response is incomplete or fails the audit's structural checks.
- `unavailable` / `rate-limited`: GitHub could not provide the evidence. The report does not treat the repository as empty or successful.

A completed successful run is a result for that one workflow run and commit only. It does not prove that every workflow, every supported platform, every product build or every release artifact has passed.

## Access and safety

- All repository names come from the validated owner-approved allowlist. There is no arbitrary owner or repository input.
- The only API method is GitHub REST `GET`. The command does not write to any repository.
- It reads one newest run for `main` and at most 100 jobs for that run in each repository. An over-limit jobs response is reported as invalid evidence rather than silently truncated.
- Requests are made sequentially and share the existing per-command GitHub rate-limit circuit breaker.
- The tool does not download logs or artifacts, read PR descriptions or diffs, check out source code, execute repository code, retry failed jobs, dispatch workflows, enable Actions, edit runner settings, or change billing.
- A local GitHub CLI session needs read access to the repositories and their Actions metadata. The separate `auth-check` and `portfolio-check` commands help verify repository reachability and inventory identity; they do not guarantee every repository grants Actions access.
- A rate-limit or access error remains visible as an incomplete result. It is never treated as a successful check.

The dashboard and this audit remain read-only review aids. A human must inspect the linked GitHub evidence before deciding whether a failure is a source issue, workflow issue, runner issue or service-side problem.
