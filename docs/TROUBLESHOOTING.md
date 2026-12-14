# Troubleshooting

Use this guide when setting up Brightdesk Developer Tools or when a command does not return the result you expected. For command syntax, see the [Command reference](COMMAND_REFERENCE.md). For common questions, see the [FAQ](FAQ.md).

## 1. The Node.js version check fails

The JavaScript tools require the exact Node.js version recorded in `.node-version` and `.nvmrc`.

Check your current version:

```sh
node --version
```

It should report `v26.14.0`. Switch to that version using the Node.js version manager already installed on your computer, then open a new terminal and check again.

Do not change the repository's version files to match an older local installation.

## 2. `npm ci` fails

Check that:

- you are in the Brightdesk-Developer-Tools repository root;
- Node.js is `26.14.0`;
- the computer can reach the configured npm registry;
- `package-lock.json` is present and has not been edited independently of `package.json`.

Use the committed lockfile:

```sh
npm ci --no-audit --no-fund
```

Do not delete the lockfile or replace `npm ci` with an unreviewed dependency update as a quick fix. Keep any proxy, registry or network error message free of credentials before sharing it.

## 3. `npm run check:node` reports a version mismatch

Run:

```sh
node --version
cat .node-version
```

The runtime and the version file should both identify `26.14.0`. Check which Node.js installation your terminal is using and switch to the repository's pinned version.

On Windows, use the equivalent file-reading command available in PowerShell if `cat` is not available as expected.

## 4. A GitHub command says that you are not authenticated

Check the GitHub CLI session:

```sh
gh auth status
```

Sign in using the official GitHub CLI login flow if required:

```sh
gh auth login
```

Then retry the read-only command. Confirm that the signed-in account is the intended `conz20` account and has access to the approved repositories.

Never copy an access token into a command argument, issue, screenshot, log or support message. Do not share raw authentication diagnostics if they contain sensitive details.

## 5. A repository is unavailable or the portfolio check reports a mismatch

A missing or inaccessible repository must not be treated as an empty repository. Check the account reported by `gh auth status`, the repository's current existence, default branch and visibility in GitHub.

The checked-in `config/repository-allowlist.json` is a dated inventory snapshot. It may need an owner-reviewed update when repository names, default branches or visibility change. As recorded on 12 December 2026, GitHub reports this Developer Tools repository as public while the 7 December allowlist snapshot still says private.

Do not change an expected value just to make the check pass. Confirm the live GitHub state first, then update the allowlist and its tests together through a reviewed pull request.

## 6. The pull-request queue is incomplete

Check the command's output for repositories that could not be inspected, access failures, incomplete evidence or rate limits. An incomplete queue is not a complete portfolio view.

Retry only after correcting the access problem or after the reported rate-limit retry time. Do not assume that an absent pull request means that a repository has no open pull requests.

## 7. The cached queue is marked stale

The cache is a disposable local snapshot, not a live GitHub result. Use the live queue command to refresh your view.

To remove the saved local cache:

```sh
node bin/brightdesk-dev.mjs prs --clear-cache
```

This removes the local queue cache only. It does not delete saved GitHub history or change a monitored repository.

## 8. A history refresh reports a conflict or a write error

Stop and inspect the reported conflict before trying again. The history writer checks the current Git blob and is designed to report a conflict rather than silently overwrite a newer value.

Do not force-push the history branch or overwrite a changed file manually as a shortcut. Confirm that the authenticated account has the required access and that the target remains the documented history path.

Remember that the repository and its history branch are currently public. Only public-safe metadata may be written there. Never store credentials, customer information, private source or confidential review details.

## 9. GitHub Actions fails before any job steps run

Open the workflow run and inspect its jobs. If a job has no recorded steps and no logs, source tests did not run. Record the result as **unverified**, not as a code-test failure and not as a pass.

If the jobs did execute and a test step failed, use the actual failing step and log to identify the problem. Do not infer the cause from a generic red failure indicator alone.

For a change, check that the workflow run tested the exact commit being considered. A previous passing run does not verify a newer commit.

## 10. The Python audit or language inventory fails

Check the Python version:

```sh
python3 --version
cat .python-version
```

The required Python version is `3.15.2`. Then run the relevant test or command again. For the Python regression tests:

```sh
python3 -m unittest discover -s test -p 'test_*.py'
```

For the language inventory, run:

```sh
python3 tools/language_inventory.py
```

Use `--json` for structured output. Use `--strict` only when you want missing local checkouts or incomplete coverage to fail the command.

## 11. The egui experiment will not build

The egui experiment has its own Rust toolchain file at `experiments/egui/rust-toolchain.toml`. The pinned Rust version is `1.100.1`.

Follow the [egui experiment guide](../experiments/egui/README.md) and run the commands from the repository root:

```sh
cargo +1.100.1 run --manifest-path experiments/egui/Cargo.toml
cargo +1.100.1 test --manifest-path experiments/egui/Cargo.toml
```

A build on one computer does not establish that the experiment works on every operating system. Record the operating system, Rust version and actual error, and keep unrelated project files unchanged while investigating.

## 12. An accessibility check is not conclusive

Automated accessible-name or widget-tree tests are only part of the evidence. They do not replace manual checks with assistive technology.

The recorded manual checks still required for the egui experiment are NVDA and Windows Narrator on Windows, VoiceOver on macOS, and Orca on Linux. Do not claim full screen-reader acceptance or WCAG conformance until the relevant tests have actually been completed and recorded.

## What to include in a problem report

When reporting a non-sensitive problem, include:

- the exact command or page involved;
- operating system and relevant tool versions;
- the steps needed to reproduce the problem;
- expected behaviour and what actually happened;
- the relevant error message with credentials and sensitive information removed;
- whether the relevant tests ran, failed, passed or never started.

Use the [bug report form](../.github/ISSUE_TEMPLATE/bug_report.yml) for a reproducible, non-sensitive bug. Use [Support](../SUPPORT.md) for help finding the right documentation. Report vulnerabilities using the private process in [SECURITY.md](../SECURITY.md), not in a public issue.
