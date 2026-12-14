# Brightdesk Developer Tools command reference

Run commands from the repository root unless a command says otherwise.

## Install and verify this repository

```sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
npm run doctor
```

- `npm ci` installs the versions recorded in the committed npm lockfile.
- `npm run check:node` verifies the required Node.js runtime.
- `npm run check` checks the configured JavaScript entry points and modules.
- `npm test` runs the Node.js regression suite.
- `npm run doctor` runs the repository doctor.

## Project doctor

Inspect a local project without modifying it:

```sh
node bin/brightdesk-dev.mjs doctor --root /path/to/project
node bin/brightdesk-dev.mjs doctor --root /path/to/project --json
```

The JSON report includes the inspected path, operating system, actual and
required Node.js versions, individual check results and overall result.

## Pull-request queue and review tools

```sh
node bin/brightdesk-dev.mjs prs
node bin/brightdesk-dev.mjs prs --json
node bin/brightdesk-dev.mjs prs --cache
node bin/brightdesk-dev.mjs prs --cached
node bin/brightdesk-dev.mjs prs --clear-cache
node bin/brightdesk-dev.mjs prs --history
node bin/brightdesk-dev.mjs prs --history --json
node bin/brightdesk-dev.mjs prs --refresh-history
node bin/brightdesk-dev.mjs prs --rank
node bin/brightdesk-dev.mjs prs --rank --json
node bin/brightdesk-dev.mjs prs --dashboard
```

The queue and ranking commands are review aids. They do not approve, merge,
comment on, label or otherwise modify pull requests. Cached data can be stale;
check the command output before treating it as current.

The dashboard command prints a self-contained local HTML snapshot. For
example:

```sh
node bin/brightdesk-dev.mjs prs --dashboard > brightdesk-pr-dashboard.html
```

## Read-only issue triage

```sh
node bin/brightdesk-dev.mjs issues
node bin/brightdesk-dev.mjs issues --rank
node bin/brightdesk-dev.mjs issues --duplicates
node bin/brightdesk-dev.mjs issues --json
```

Issue ranking and duplicate suggestions are for human review. They do not
create comments, labels, assignments, branches or pull requests. See the
[issue triage guide](ISSUE_TRIAGE.md).

## Package and toolchain inventory

```sh
node bin/brightdesk-dev.mjs packages
node bin/brightdesk-dev.mjs packages --json
node bin/brightdesk-dev.mjs toolchains
node bin/brightdesk-dev.mjs toolchains --json
python3 tools/language_inventory.py
python3 tools/language_inventory.py --json
python3 tools/language_inventory.py --strict
```

The package and toolchain commands read the allowlisted Brightdesk
repositories through GitHub's read-only API access. They do not install
packages or modify monitored repositories. See the
[package audit](PACKAGE_AUDIT.md) and
[toolchain audit](TOOLCHAIN_AUDIT.md) for detailed scope and limitations.

## Portfolio integrity and authenticated access

```sh
node bin/brightdesk-dev.mjs portfolio-check
node bin/brightdesk-dev.mjs portfolio-check --json
node bin/brightdesk-dev.mjs auth-check
```

These commands use the locally authenticated GitHub CLI. They perform
read-only checks of the owner identity, approved repository inventory,
visibility/default-branch state or repository read access. They do not print
credentials.

## Local Python portfolio audit

From a local set of Brightdesk checkouts:

```sh
python3 tools/portfolio_audit.py --root /path/to/brightdesk-checkouts
python3 tools/portfolio_audit.py --root /path/to/brightdesk-checkouts --json
python3 tools/portfolio_audit.py --root /path/to/brightdesk-checkouts --strict
```

The audit scans only local checkouts matching the checked-in repository
allowlist. It does not contact GitHub, install dependencies or execute
project code.

## Native egui interface

Launch the native Developer Tools window from the repository root:

    node bin/brightdesk-dev.mjs gui
    node bin/brightdesk-dev.mjs gui --release
    cargo +1.100.1 test --manifest-path experiments/egui/Cargo.toml

The native egui interface calls the existing read-only CLI commands through a
local Node.js process bridge. It reuses the existing repository allowlist and
GitHub read-only transport rather than maintaining a second GitHub client.
The tool catalogue is designed so another existing read-only CLI command can
be added by registering one entry and its catalogue regression test.

This remains internal engineering tooling. It does not become a customer
product or alter the Brightdesk Suite. See the
[native egui integration guide](EGUI_INTEGRATION.md),
[application guide](../experiments/egui/README.md) and
[accessibility guide](research/EGUI_ACCESSIBILITY.md).

## Important interpretation limits

- Read-only inventory is not a build, security or release approval.
- Missing or inaccessible repositories are not empty repositories.
- A historical result is not current verification.
- A run with no recorded steps or logs is unverified.
- A suggested PR or issue priority is not permission to merge or act.
- Check current `--help` output and the implementation before relying on
  options not listed in this guide.
