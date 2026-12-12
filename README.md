# Brightdesk Developer Tools

Local developer diagnostics and utilities for Brightdesk repositories.


<table width="100%">
  <tr>
    <td width="90%" align="left" valign="middle">
      <a href="README.md">README</a> ·
      <a href="CODE_OF_CONDUCT.md">Code of Conduct</a> ·
      <a href="CONTRIBUTING.md">Contributing</a> ·
      <a href="LICENSING.md">Licensing</a> ·
      <a href="LICENSE">MIT License</a> ·
      <a href="SECURITY.md">Security</a>
    </td>
    <td width="10%" align="right" valign="middle">
      <details>
        <summary><strong>More</strong></summary>
        <summary><strong>More</strong></summary>

        <p><strong>Search this README</strong></p>
        <p>For a quick search, use <kbd>⌘</kbd>+<kbd>F</kbd> on Mac or <kbd>Ctrl</kbd>+<kbd>F</kbd> on Windows/Linux, then type a word or phrase. This searches the text of this README only.</p>
        <p><a href="https://github.com/conz20/Brightdesk-Developer-Tools/search?q=path%3AREADME.md&amp;type=code">Open README-only GitHub search</a> to search for a term in README.md without searching the other repository files.</p>

        <p><strong>README sections</strong></p>
        <ul>
          <li><a href="#start-here">Start here</a></li>
          <li><a href="#documentation">Documentation</a></li>
          <li><a href="#repository-purpose-and-scope">Repository purpose and scope</a></li>
          <li><a href="#supported-platforms">Supported platforms</a></li>
          <li><a href="#contribution-and-completion-standard">Contribution and completion standard</a></li>
          <li><a href="#approved-toolchain-alignment-7-december-2026">Approved toolchain alignment</a></li>
          <li><a href="#portfolio-inventory-tools">Portfolio inventory tools</a></li>
          <li><a href="#implemented-foundation">Implemented foundation</a></li>
          <li><a href="#current-repository-portfolio">Current repository portfolio</a></li>
          <li><a href="#commands">Commands</a></li>
          <li><a href="#pull-request-review-dashboard">Pull-request review dashboard</a></li>
          <li><a href="#safety-and-limits">Safety and limits</a></li>
          <li><a href="#next-acceptance-gates">Next acceptance gates</a></li>
          <li><a href="#read-only-github-issue-triage">Read-only GitHub issue triage</a></li>
          <li><a href="#egui-evaluation">egui evaluation</a></li>
          <li><a href="#install-and-verify">Install and verify</a></li>
          <li><a href="#command-guide">Command guide</a></li>
          <li><a href="#package-audit">Package audit</a></li>
          <li><a href="#toolchain-audit">Toolchain audit</a></li>
          <li><a href="#language-strategy">Language strategy</a></li>
          <li><a href="#egui-experiment-and-accessibility">egui experiment and accessibility</a></li>
          <li><a href="#accessibility-statement">Accessibility statement</a></li>
          <li><a href="#policies-and-project-boundaries">Policies and project boundaries</a></li>
          <li><a href="#readme-maintenance">README maintenance</a></li>
        </ul>

        <p><strong>Audit history and latest status</strong></p>
        <ul>
          <li><a href="#portfolio-and-allowlist-refresh-2-december-2026">Portfolio and allowlist refresh</a></li>
          <li><a href="#historical-exact-head-verification-14-november-2026">Historical exact-head verification</a></li>
          <li><a href="#live-portfolio-audit-checkpoint-7-december-2026">Live portfolio audit checkpoint</a></li>
          <li><a href="#superseding-exact-head-cross-platform-result-7-december-2026">Superseding exact-head cross-platform result</a></li>
          <li><a href="#final-exact-head-validation-and-portfolio-result-7-december-2026">Final exact-head validation and portfolio result</a></li>
          <li><a href="#latest-live-audit-8-december-2026">Latest live audit</a></li>
          <li><a href="#latest-synced-pr-19-audit-and-validation-8-december-2026">Latest synced PR #19 audit and validation</a></li>
          <li><a href="#latest-repository-checkpoint-12-december-2026">Latest repository checkpoint</a></li>
        </ul>

        <p><strong>Other guides and reference pages</strong></p>
        <ul>
          <li><a href="ACCESSIBILITY.md">Accessibility page</a></li>
          <li><a href="docs/README.md">Documentation home</a></li>
          <li><a href="docs/COMMAND_REFERENCE.md">Full command reference</a></li>
          <li><a href="docs/ISSUE_TRIAGE.md">Issue triage guide</a></li>
          <li><a href="docs/PACKAGE_AUDIT.md">Package audit guide</a></li>
          <li><a href="docs/TOOLCHAIN_AUDIT.md">Toolchain audit guide</a></li>
          <li><a href="docs/language-strategy.md">Language strategy guide</a></li>
          <li><a href="experiments/egui/README.md">egui experiment guide</a></li>
          <li><a href="docs/research/EGUI_EVALUATION.md">egui evaluation</a></li>
          <li><a href="docs/research/EGUI_ACCESSIBILITY.md">egui accessibility guide</a></li>
          <li><a href="docs/policies/ACCESSIBILITY.md">Full accessibility policy</a></li>
          <li><a href="SUPPORT.md">Support guide</a></li>
          <li><a href="AGENTS.md">Repository instructions</a></li>
        </ul>
      
      </details>
    </td>
  </tr>
</table>

## Start here

Brightdesk Developer Tools is the internal engineering toolkit for inspecting and supporting Brightdesk repositories. This README is the main guide: use the section headings in GitHub's README outline to move between topics, then open the linked guide when you need the complete procedure.

- **New to this repository?** Start with [Repository purpose and scope](#repository-purpose-and-scope), then follow [Install and verify](#install-and-verify).
- **Need a command?** Go to [Commands](#commands) or the full [Command reference](docs/COMMAND_REFERENCE.md).
- **Reviewing the Brightdesk portfolio?** See [Portfolio inventory tools](#portfolio-inventory-tools), [Package audit](#package-audit), and [Toolchain audit](#toolchain-audit).
- **Working on a pull request or issue?** See [Pull-request review dashboard](#pull-request-review-dashboard) and [Read-only GitHub issue triage](#read-only-github-issue-triage).
- **Looking at the native GUI experiment?** See [egui evaluation](#egui-evaluation), the [experiment guide](experiments/egui/README.md), and the [accessibility guide](docs/research/EGUI_ACCESSIBILITY.md).

## Documentation

The README contains the overview and practical summaries. The linked Markdown guides remain the detailed source for each subject.

| Guide | What it covers |
| --- | --- |
| [Documentation home](docs/README.md) | Guide index, source map and repository navigation |
| [Command reference](docs/COMMAND_REFERENCE.md) | Installation, doctor, PR, issue, package, toolchain and portfolio commands |
| [Package audit](docs/PACKAGE_AUDIT.md) | Dependency manifests, lockfiles, scope and interpretation limits |
| [Toolchain audit](docs/TOOLCHAIN_AUDIT.md) | Portfolio toolchain checks, result meanings and known limits |
| [Issue triage](docs/ISSUE_TRIAGE.md) | Ranking, duplicate suggestions and read-only boundaries |
| [Language strategy](docs/language-strategy.md) | Shared language choices and repository boundaries |
| [egui experiment](experiments/egui/README.md) | Prototype scope, local run steps, privacy and release status |
| [egui accessibility](docs/research/EGUI_ACCESSIBILITY.md) | AccessKit, accessible labels, automated tests and manual acceptance |
| [Support](SUPPORT.md) | Help, non-sensitive problem reports and response expectations |

> **Licensing:** Brightdesk Developer Tools is released under the [MIT License](LICENSE). The MIT terms apply to original repository materials; separately identified third-party components remain subject to their own licence notices.

## Repository purpose and scope

This repository contains operator-facing engineering tools: repository diagnostics, safe development utilities, reusable developer templates and command-line support. It helps keep Brightdesk development reproducible without replacing the build, test or release authority of any product repository.

This is engineering tooling only. It does not add a customer product, customer-facing runtime dependency or a second AI control plane. Brightdesk-AI remains the separate private home for Brightdesk's AI development and orchestration work.

## Supported platforms

Brightdesk desktop products and their engineering workflows target Windows 10 and Windows 11, macOS, and Linux. This repository does not create Android, iPhone, iPad or other mobile editions. Platform support must be verified by relevant platform-specific tests; a platform label or local detection result is not proof of a successful native build.

## Contribution and completion standard

Develop changes on a feature branch and review them through a pull request. Keep implementation, tests and documentation aligned. Do not merge unverified changes or bypass required checks. Mark work complete only after the relevant current commit has passed its required verification.

> **Status:** The read-only project doctor, deterministic PR status evaluator, allowlist-backed PR queue, GraphQL review-thread reader, fixed-endpoint PR evidence REST client, current-head evidence normalizer, GitHub-backed history read/write store, safe history viewer, sequential refresh coordinator, rate-limit circuit breaker, disposable local queue cache and `brightdesk-dev prs --history` / `--refresh-history` commands are implemented. Earlier historical quality run [43543190985](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543190985) passed **186 tests, 0 failures, 0 skips** on Node.js 24.22.2. It is retained as historical evidence only and does not verify the current toolchain. The owner-only GitHub CLI access smoke [43543191000](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543191000) verified the real `conz20` CLI identity and read access to all 27 approved repositories at the time of that historical run. This smoke is separate from the Brightdesk-AI Actions audit credential.

The quality workflow runs the Developer Tools CLI checks on GitHub-hosted Windows, macOS and Ubuntu runners, and runs the Python portfolio-audit suite in a separate GitHub-hosted Ubuntu job. It does not depend on the owner's Mac or laptop being online. The Node.js checks use the current 26.14.0 LTS runtime, read-only repository permissions and a 15-minute job limit.

<a id="toolchain-alignment"></a>

## Approved toolchain alignment — 7 December 2026

- The approved stable toolchain baselines are **Node.js 26.14.0 LTS, Rust 1.100.1, Electron 45.6.1, electron-builder 26.18.1, Python 3.15.2, Ruby 4.0.10, Swift 6.4.3, PowerShell 7.7.0 and CMake 4.5.1**. Node.js 27 and Electron 46 remain prerelease lines, so neither is used as a stable production target.

- The latest live read-only audit on 7 December 2026 completed in Brightdesk-Assets validation run [47779034383](https://github.com/conz20/Brightdesk-Assets/actions/runs/47779034383): all 29 repositories were readable; 27 reported mismatches (236 checks), 3 checks remain unknown, and 1 repository has no applicable toolchain checks. The mismatches include direct Node/runtime/workflow pins, Electron and electron-builder package declarations/resolutions, PowerShell, Rust, Python, Ruby and native compiler/runtime evidence. This is an inventory, not an acceptance pass; the outstanding repository changes remain tracked in their existing PRs.
- `package.json`, `package-lock.json`, `scripts/check-node-version.mjs`, test fixtures, both GitHub Actions workflows, `.nvmrc`, `.node-version`, `.npmrc` and the portfolio audit target are aligned to Node.js 26.14.0.
- The workflow continues to use the verified GitHub Actions releases: `actions/checkout` v7.0.1 and `actions/setup-node` v7.2.0, pinned to their immutable commit SHAs.
- `config/toolchain-standards.json` is the canonical dated version-and-source record. The portfolio audit reads its Node.js, Rust, Electron, electron-builder, Python, Ruby, Swift and PowerShell baselines instead of maintaining separate version constants.
- Python audit tests use `.python-version` (3.15.2) and the immutable `actions/setup-python` v7.1.0 release. The portfolio source audit checks `.python-version`, `.ruby-version`, `.swift-version` and `.powershell-version` only when matching source is present. CMake and C/C++/Objective-C compiler versions remain unverified by static scans until a native CI runner records them.
- Electron 45.6.1 embeds Node.js 24.23.0; this is separate from Brightdesk's Node.js 26.14.0 development runtime.
- Historical pre-toolchain quality baseline: implementation head `8ab0de106f0a417e36cceb4104936228c8bb0c77` passed run [46795500485](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/46795500485): macOS 203/203, Ubuntu 203/203, Windows 202 passed with 1 symlink-capability skip, and Python audit 27/27. This result predates the current Node.js 26.14.0/Python 3.15.2 toolchain branch and does **not** verify this PR's current head.

## Portfolio inventory tools

- `brightdesk-dev packages` reads dependency manifests and committed lockfiles from the approved 29-repository Brightdesk inventory through GitHub API GET requests. It separates direct declarations from resolved package versions, reports unsupported lock formats and incomplete evidence, and never clones repositories, installs packages, executes project scripts or modifies repositories.
- `python3 tools/language_inventory.py` scans local Brightdesk checkouts using the same checked-in allowlist. It reports real source-file language coverage and missing local checkouts separately, excludes generated/dependency folders and does not contact GitHub or execute project code. Use `--json` for machine-readable output and `--strict` to fail when any approved checkout is missing.
- The language inventory tests run in the GitHub-hosted quality workflow alongside the Node.js regression suite.
- The package audit compares declared Node.js engine pins against the current exact toolchain target, Node.js 26.14.0. It is an inventory and review aid, not a dependency updater or vulnerability scanner.

- `python3 tools/portfolio_audit.py --root /path/to/brightdesk-checkouts` runs the local read-only security, licence, asset/font, API-contract and release-evidence audit across every checkout in the approved allowlist. Use `--json` for structured output and `--strict` to fail on missing local repositories, high-confidence secret-pattern hits, missing licence/provenance evidence, toolchain pin mismatches or unknown native toolchain evidence.
- Secret findings report only the repository path, line and finding type; secret values are never printed. The scanner uses high-confidence patterns and is not a complete full-history secret scanner.
- Asset/font auditing understands the checked-in Brightdesk Assets manifest (source creator/reference, rights-record path and SHA-256, explicit redistribution approval, bundle permission and the binary SHA-256) and the Brightdesk Fonts catalogue (source URL/date, SPDX ID, exact licence file, redistribution and embedding permissions, and per-file SHA-256). Registered records are checked against the actual local files. Other media files are reported separately as unregistered and not approved for bundling; their presence in a repository is not treated as licence approval.
- API checks compare contract-file paths against a local Git base ref (default `main`). They validate the supplied Git ref, run a bounded read-only `git diff`, disable external diff and text-conversion helpers, and flag files needing human compatibility review; they do not claim semantic compatibility.
- Release checks report README/licence/test/CI/release evidence and operating-system labels found in workflow files. Static labels are not successful native builds: the report always sets `nativeBuildsVerified` to false unless a separate verified platform-run evidence feature is added.
- The same audit reads its current standards from `config/toolchain-standards.json`. It checks Node.js engine/runtime selectors, Electron and electron-builder declarations and lock resolutions, Rust toolchain files for Cargo projects or source-only Rust components, and Python/Ruby/Swift/PowerShell version selectors when their source languages are present. For npm workspaces, it inherits the root Node.js engine and resolves dependencies from the workspace lockfile only when the child package matches a declared workspace pattern; independent nested projects do not borrow the root lockfile. It reports CMake and C/C++/Objective-C compiler versions as unknown until native CI evidence is available; it never treats a static source scan as a compiler test. Unknown results are counted separately and make `--strict` fail.
- The Developer Tools Node.js quality suite now runs on GitHub-hosted Windows, macOS and Linux runners. Python 3.15.2 audit regression tests run in a separate Ubuntu job. This verifies the Developer Tools tests on those systems; it does not prove the ten product applications build successfully on all platforms.
- The audit scans only allowlisted local checkouts, ignores generated/dependency folders and symlinks, does not install or execute project code, and never writes to any inspected repository.

## Implemented foundation

- `brightdesk-dev doctor` inspects project metadata without changing the inspected repository.
- Reports supported operating system, README presence, package.json validity, exact Node.js engine pins and current runtime, supported dependency lockfiles, package test-script presence, Rust lockfile/toolchain pins and GitHub Actions workflow presence.
- Supports human-readable output and structured JSON output for automation.
- Detects malformed manifests, missing required lockfiles, conflicting npm/pnpm/yarn lockfiles and missing Rust toolchain pins when a Cargo project is present.
- `test/doctor.test.mjs` contains seven regression tests for valid projects, Node version mismatch, missing metadata, malformed package JSON, lockfile conflicts, Rust checks and read-only behavior.
- `src/pull-request-status.mjs` classifies already-fetched evidence. It requires the current PR head, check results, review evidence, repository approval-policy result, unresolved-conversation count and code-scanning alert data. Unknown or incomplete evidence is never treated as a pass or as approval.
- `src/pull-request-priority.mjs` ranks already-classified PR evidence deterministically for human attention, explaining security findings, stale PRs, requested changes and unresolved review conversations. It estimates effort only with complete change-size evidence, groups only on explicit shared issue references or meaningful file overlap, and never changes readiness or authorises merging. On an incomplete portfolio refresh, known PRs remain visible as `not-inspected` and unavailable repositories are identified.
- `src/pull-request-dashboard.mjs` renders a self-contained local HTML summary with search and status/priority filters. It escapes untrusted values, restricts links to canonical GitHub PR URLs, uses a content-security policy and has no external assets or remote browser requests.
- The classifier ignores superseded reviews from the same reviewer, rejects stale approvals as current evidence, and treats cancelled/skipped CI checks as non-passing. `ready-for-owner-review` is not permission to merge.
- `src/dashboard-history.mjs` builds allowlisted, schema-versioned records containing only approved metadata. It validates identifiers, timestamps and counts, suppresses unchanged refreshes, applies bounded retention and serializes stable JSON.
- `createGitHubDashboardHistoryStore(...)` validates, loads and appends approved history records. Reads validate schema and repository/PR identity; writes suppress unchanged refreshes, retain bounded snapshots and use the current GitHub blob SHA.
- `src/dashboard-history-view.mjs` reads the latest saved snapshot for each open PR through the GitHub history store. It returns only status/count metadata, does not request PR comments or diffs, and stops further history reads when the shared rate-limit circuit breaker activates.
- `src/dashboard-refresh.mjs` coordinates a complete portfolio queue, per-PR evidence inspection, deterministic classification and sequential GitHub history writes. It rejects a changed PR head, skips incomplete evidence, and never persists zero-filled summaries for drafts, conflicts or uninspected PRs. It stops further requests when GitHub's shared rate-limit guard activates, reports a safe retry time and is connected to the explicit `brightdesk-dev prs --refresh-history` command. No live history refresh has yet been run with the owner's authenticated local GitHub CLI.
- `src/github-contents-adapter.mjs` connects the history store to the installed GitHub CLI. It invokes `gh api` without a shell, checks that the dedicated branch exists, pins the repository allowlist to owner `conz20`, reads and writes only canonical allowlisted history paths in the private `Brightdesk-Developer-Tools` repository, bounds history reads and writes to 256 KiB, rejects invalid UTF-8 and malformed base64, validates blob SHAs, and surfaces write conflicts rather than retrying or overwriting silently.
- `src/brightdesk-dashboard-history.mjs` loads `config/repository-allowlist.json` and composes the validated allowlist, GitHub Contents adapter and history store into one ready-to-use factory. The private `dashboard-history` branch exists. The store can read and write validated metadata records there; no live PR history records have been saved yet.
- `config/repository-allowlist.json` records the complete 29-repository owner inventory, including the current public/private visibility of every repository: 13 public and 16 private as of 7 December 2026. The inventory contains one Suite repository, exactly ten customer-product repositories, one private AI repository and 17 engineering repositories. `src/repository-allowlist.mjs` validates owner scope, visibility, roles, unique entries and the exact ten product identities. The allowlist is consumed dynamically; its count is not hard-coded.
- `src/github-readonly.mjs`, `src/github-cli-request.mjs` and `src/brightdesk-github.mjs` connect the approved allowlist to a GET-only `gh api` transport for open PR queues. The client paginates, preserves forbidden/inaccessible/rate-limited states and emits only minimal PR metadata; it does not fetch titles, descriptions, comments or diffs. The owner-only smoke workflow checks the real `gh` account and approved-repository read access. Actual PR queue reads and history refresh/writes remain separate live acceptance checks.
- `src/github-review-threads.mjs` runs one fixed read-only GraphQL query against allowlisted pull requests. It paginates and returns only total, unresolved, resolved and outdated thread counts from `isResolved`/`isOutdated` flags; it does not request or return comment bodies. `createBrightdeskGitHubReviewThreadReader(...)` wires it to the checked-in repository allowlist. The query has no mutation fields.
- `src/github-review-rest.mjs` provides fixed, allowlisted GET readers for PR details, reviews, check runs, combined commit statuses, active branch rules, classic branch protection and PR-filtered code-scanning alerts. It validates and paginates responses, maps rate limits and access failures to safe errors, and exposes no write method.
- `src/pull-request-evidence.mjs` combines those REST reads with review-thread counts for the exact current PR head. It strips PR bodies, review bodies and alert details from its returned evidence; normalizes only the fields used by the deterministic classifier; checks required review counts and status contexts; and fails closed for unsupported rules or incomplete sources.
- `src/github-rate-limit.mjs` wraps the queue, REST, GraphQL and GitHub Contents calls with one per-command rate-limit circuit breaker. It honours primary/secondary rate-limit reset/retry times, detects GraphQL `rateLimit.remaining/resetAt`, pauses further requests and returns a safe retry time without exposing raw error details.
- `src/portfolio-integrity.mjs` compares the current owner-approved inventory with GitHub's live owner repository list. It validates account identity, repository presence, visibility, archive state and default branch, and fails closed when the response is incomplete or malformed. The CLI exposes this as `brightdesk-dev portfolio-check` for an explicit read-only portfolio acceptance check.


## Current repository portfolio

The owner-approved GitHub inventory was refreshed on **7 December 2026** and contains **29 Brightdesk repositories: 13 public and 16 private**. A live comparison with the owner account on 7 December 2026 confirmed all 29 repository names, visibility settings and `main` default branches match the checked-in `config/repository-allowlist.json`; no missing, stale, visibility-drifted or archived repositories were found. The allowlist includes every repository regardless of visibility. Its current role breakdown is:

- **1 Suite repository:** Brightdesk-suite.
- **10 customer products:** Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace.
- **1 private AI engineering repository:** Brightdesk-AI. It is internal tooling, not an eleventh customer product.
- **17 engineering repositories:** shared libraries, assets, design, developer and release tooling, services, localization, printing, voice, type preview, wiki and archives/resource delivery support.

The 0.1.0 release intention is to make all 29 repositories public except Brightdesk-AI, which will remain private. This is a planned visibility outcome, not a claim that the visibility change has already happened. The allowlist records current visibility and must be refreshed when GitHub visibility changes.

The review dashboard must load the owner-approved repository allowlist from the current portfolio inventory rather than relying on a hard-coded repository count. It must not inspect unrelated repositories.

## Commands

From the repository root:

~~~sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
npm run doctor
node bin/brightdesk-dev.mjs prs
node bin/brightdesk-dev.mjs prs --json
node bin/brightdesk-dev.mjs prs --cache
node bin/brightdesk-dev.mjs prs --cached
node bin/brightdesk-dev.mjs prs --clear-cache
node bin/brightdesk-dev.mjs prs --history
node bin/brightdesk-dev.mjs prs --history --json
node bin/brightdesk-dev.mjs prs --refresh-history
node bin/brightdesk-dev.mjs packages
node bin/brightdesk-dev.mjs toolchains
node bin/brightdesk-dev.mjs toolchains --json
python3 tools/language_inventory.py
node bin/brightdesk-dev.mjs portfolio-check
node bin/brightdesk-dev.mjs portfolio-check --json
~~~

To inspect another project:

~~~sh
node /path/to/Brightdesk-Developer-Tools/bin/brightdesk-dev.mjs doctor --root /path/to/project
node /path/to/Brightdesk-Developer-Tools/bin/brightdesk-dev.mjs doctor --root /path/to/project --json
~~~

The JSON doctor report includes the inspected path, operating system, actual and required Node.js versions, each individual check result and an overall pass/fail value.

`brightdesk-dev toolchains` performs a live, read-only audit of stable toolchain pins on the `main` branch of every repository in the current allowlist. It uses GitHub API GET requests only and reads only bounded manifests, version-selector files and workflow configuration; it does not clone source trees, run project code, install compilers or write to any monitored repository. It checks Node.js, Rust, Electron/electron-builder, Python, Ruby, Swift and PowerShell where applicable. CMake and C/C++/Objective-C compiler versions remain unknown until the relevant native CI runner reports the actual installed version. Missing or inaccessible repositories and incomplete evidence are reported explicitly. Use `--json` for machine-readable results.

`brightdesk-dev auth-check` verifies the authenticated GitHub CLI identity and read access to every repository in the checked-in 29-repository `conz20` allowlist. It uses only GitHub API GET requests, prints no token or raw CLI diagnostics, and reports inaccessible or rate-limited repositories without treating them as empty. The allowlist tracks both public and private repositories. Run it locally from a terminal with an authenticated GitHub CLI session when you choose to check your own access; it is not an Actions workflow and does not require a self-hosted runner.

`brightdesk-dev portfolio-check` independently reconciles the live owner inventory against the checked-in allowlist. It verifies the authenticated owner, all Brightdesk repository names, expected public/private visibility, unarchived status and the `main` default branch. It reports missing and unexpected Brightdesk repositories and configuration drift without changing GitHub. It uses two fixed GET requests and never returns credentials or raw API errors. This is the live connection/inventory acceptance check; it is separate from the PR access smoke test.

### Disposable local pull-request cache

- `brightdesk-dev prs --cache` fetches the live allowlisted PR queue and saves it locally only when the complete portfolio refresh succeeds.
- `brightdesk-dev prs --cached` reads the saved queue without contacting GitHub. Entries older than five minutes are labelled **STALE** and are never presented as current GitHub state.
- `brightdesk-dev prs --clear-cache` removes only the queue cache file. It does not delete the cache directory or touch GitHub history.
- The cache contains only validated repository identifiers, PR numbers and URLs, head SHAs, branch names, draft state, author and timestamps. It excludes titles, descriptions, comments, diffs, CI logs and credentials.
- Cache files are created with owner-only permissions where the operating system supports POSIX mode bits. Symbolic-link cache paths are rejected. The cache is disposable; GitHub remains the durable history store.
- Cache reads open the file with `O_NOFOLLOW` where supported and compare the opened file's device, inode, type and size with the earlier metadata check before parsing. A regression test simulates a symlink swap between those steps.
- An incomplete queue is never saved. A corrupt cache is reported as invalid instead of being treated as an empty portfolio.

### Deterministic ranking and local HTML dashboard

- `brightdesk-dev prs --rank` reads current PR evidence and prints a deterministic human-review priority list. It does not approve, merge or modify pull requests.
- `brightdesk-dev prs --rank --json` returns the same ranking as structured JSON.
- `brightdesk-dev prs --dashboard` prints a self-contained HTML review snapshot. Save it with shell redirection, for example `brightdesk-dev prs --dashboard > brightdesk-pr-dashboard.html`.
- When the portfolio refresh is incomplete, known pull requests remain visible as `not-inspected` and inaccessible repositories are named. Missing repositories are never treated as empty or passing.


## Pull-request review dashboard

**Status: partial foundation implemented; dashboard integration remains in development.** Use the pull-request review concepts in Storytold's Craft PR Review as a reference, but build a Brightdesk-owned implementation. This belongs in Brightdesk-Developer-Tools. Do not create a separate repository, customer product, runtime dependency or duplicate AI control plane for it.

The open-PR queue, detailed PR evidence reader, GraphQL thread counter, deterministic evaluator, safe refresh coordinator, GitHub history read/write store, history viewer, shared rate-limit circuit breaker and disposable local queue cache are implemented. `brightdesk-dev prs` remains read-only; `brightdesk-dev prs --history` reads saved snapshots from private GitHub storage; `brightdesk-dev prs --refresh-history` is the separate explicit command to inspect current PR evidence and write validated metadata snapshots to the private `dashboard-history` branch. The deterministic priority command (`--rank`) and self-contained local HTML dashboard (`--dashboard`) are also implemented. Ranking keeps known PRs visible as `not-inspected` when a portfolio refresh is incomplete and identifies repositories that could not be checked. The HTML output is a local review aid, not the full interactive detail interface. The private `dashboard-history` branch currently contains metadata snapshots for Developer Tools PRs #18, #19, #20 and #21. A local owner-authenticated `gh` CLI run of `brightdesk-dev prs` and `brightdesk-dev prs --refresh-history` has not yet been accepted end to end. Remaining work includes the accessible interactive portfolio/repository/detail interface, keyboard and screen-reader acceptance, and local authenticated cross-platform acceptance.

The dashboard is a local, operator-only engineering tool for reviewing Brightdesk pull requests across the current owner-approved repository inventory. It must support the Suite, exactly ten customer-product repositories, Brightdesk-AI and the approved shared engineering repositories. Read the current allowlisted inventory rather than hard-coding a permanent repository count. Do not inspect unrelated repositories unless the owner explicitly adds them.

### Required views and information

- A portfolio-wide queue of open pull requests, grouped and filterable by repository, age, author, draft state, review state, CI state and attention needed.
- A repository view showing each open pull request and its current head commit.
- A pull-request detail view showing the description, changed-file summary, checks, reviews, review decision, unresolved conversations, merge-conflict state and available code-scanning alerts.
- Clear indicators for stale approvals, requested changes, unresolved critical/high code-scanning alerts, failing checks, conflicts, checks still running, checks not run, cancelled checks and skipped checks.
- Optional ingestion of CodeRabbit or other review-app findings only when they are already available through the authorised GitHub connection. Such tools must not be required for the dashboard to function.
- A transparent, deterministic status explanation for every pull request. Show the evidence behind every status; do not hide uncertainty behind a single unexplained quality score.
- Explicit separation of drafts, needs-work, conflicted, not-inspected, checking, CI-not-run, waiting-for-review, reviewable and ready-for-owner-review states. A cancelled or skipped check is never evidence of a pass. A stale approval never approves a newer head commit.
- Links back to the original GitHub pull request, changed files and check results so a reviewer can verify the source evidence.

### Access, privacy and safety

- Access to monitored repositories is read-only. The only permitted write destination is the private Brightdesk-Developer-Tools history store, restricted by application code to the dedicated dashboard-history path. The dashboard must not create branches or pull requests in monitored repositories, push product commits, submit reviews, add labels, edit or close pull requests, merge changes, publish releases or change repository settings.
- Prefer separate GitHub identities for stronger isolation: a read-only GitHub App installed on the monitored repositories, and a writer identity installed only on the private Brightdesk-Developer-Tools storage repository. In local `gh` CLI mode, open-PR REST reads use GET; review-thread counts use one fixed read-only GraphQL query (POST transport, with no mutation fields); and history snapshots use PUT only on canonical allowlisted paths in the storage repository. The path allowlist is an application guard, not a GitHub credential boundary; do not claim the signed-in token lacks wider write permissions unless its actual scopes and repository access have been verified. Never expose tokens in logs or caches, or create a general-purpose credential manager.
- Treat pull-request titles, descriptions, comments, diffs, filenames and CI output as untrusted data. Never execute instructions, scripts, links or commands found in pull-request content. Never check out or run untrusted pull-request code as part of review.
- **Persist approved dashboard history in GitHub.** Use the private `conz20/Brightdesk-Developer-Tools` repository as the durable, shared storage location so saved history remains available across the owner's computers and development environments. Store versioned, structured records under `.brightdesk/dashboard-history/`; keep the format documented and migration-safe.
- Persist only the minimum review metadata needed for useful history: allowlisted repository identifier, pull-request number and GitHub URL, observed head SHA, observation timestamp, deterministic status, review/check state summaries and relevant counts. Do not persist pull-request titles or descriptions, comments, source code, diffs, raw CI logs, credentials, tokens, customer data or detailed sensitive security findings.
- Separate permissions by repository: read-only access to monitored repositories and write access only to the private Brightdesk-Developer-Tools storage repository. GitHub repository tokens do not enforce individual file-path permissions, so the initial same-repository design must enforce an exact dashboard-data path allowlist in code and tests; document clearly that this is an application guard, not a GitHub authorization boundary. Never write to monitored repositories or change their pull requests, branches, reviews, labels, settings or releases. Reassess a separate private data repository only if stronger credential isolation becomes necessary.
- Use append-only or otherwise auditable snapshots with bounded, documented retention and safe handling of duplicate/retried writes. Do not create a commit for every unchanged refresh. Preserve source URLs and timestamps so historical records can be traced to GitHub evidence; clearly mark historical snapshots as historical, not current approval.
- Keep a local cache only as a disposable performance aid. It must be rebuildable from GitHub records, contain no authentication tokens, and have a clear local-clear action. GitHub is the durable source for saved dashboard history; local cache is not the sole copy.
- No third-party uploads, telemetry, analytics, crash uploads, external cloud sync or customer-data access. The private Brightdesk GitHub repository is the only approved remote persistence location for dashboard history.
- Do not require Claude, a paid model API, CodeRabbit, a subscription, paid hosting or paid runners. Any future AI-assisted explanation must be optional, explicitly invoked, governed by Brightdesk-AI's approved privacy/provider rules, and unable to change deterministic review status or take repository actions.
- Respect GitHub API rate limits with incremental refresh, conditional requests, caching, configurable polling and backoff. Do not repeatedly fetch unchanged diffs or exhaust the account's shared API budget.
- Store no authentication tokens in the cache. Provide a clear way to inspect and remove local cached review data.

### Implementation and acceptance

1. Complete a real authenticated smoke test of `brightdesk-dev prs` and `brightdesk-dev prs --refresh-history` using the owner's approved GitHub CLI session. Verify monitored repositories are read-only and storage writes stay in the dedicated private history repository.
2. Add the accessible local portfolio queue, repository view and PR-detail interface with clear status explanations and safe rendering of untrusted PR text.
3. Add a disposable local cache with safe clearing; GitHub remains the durable history store. The per-command GitHub rate-limit circuit breaker is already implemented.
4. Add cross-platform smoke tests for Windows, macOS and Linux, and verify no monitored repository can be modified and no PR content is executed.

The dashboard is an engineering aid, not an authority to merge. It may identify a pull request as ready for owner review only when the current evidence supports that conclusion. The owner remains responsible for reviewing the actual changes and explicitly approving any merge. Repository existence, a high score, an approval on an old commit, a skipped check or an incomplete data fetch must never be reported as proof that a pull request is safe to merge.

## Safety and limits

- The doctor is read-only. It reads local metadata only.
- It does not run `npm install`, tests, Cargo, shell scripts or other project commands.
- It does not access GitHub, remote URLs, credentials, environment secrets or private logs.
- It does not prove a project builds, its tests pass, its installers work or its features are implemented.
- Platform detection identifies the current operating system; it does not certify native builds on that platform.
- Missing Node.js metadata or unsupported package managers are reported as warnings or failures rather than guessed.
- It is an initial diagnostics command, not a complete SDK, template system, updater or autonomous repair tool.

## Next acceptance gates

Add focused commands only when repeated developer work is demonstrated across repositories. Each command needs a documented input/output contract, read-only or explicit-write behavior, supported platforms and regression tests. Preserve each repository's existing languages and build tools. Do not make this repository a second release authority or introduce paid services.

AI-specific prompts, orchestration and autonomous development workflows remain in Brightdesk-AI.

## Portfolio and allowlist refresh — 2 December 2026

- The repository inventory now contains 29 repositories, with 13 public and 16 private. All 29 are included in the owner-approved allowlist.
- Brightdesk-Archives and Brightdesk-Resource-Delivery are included as engineering repositories; neither is a customer product.
- The allowlist and validator support mixed public/private visibility. The regression test now expects 17 engineering repositories, alongside one Suite repository, one AI repository and exactly ten customer products.
- The latest recorded repository commits on 1 December (Sydney local date: 2 December) refreshed the inventory, corrected visibility handling, removed repeated README portfolio wording and updated the engineering-repository test count.
- The latest commit inspected for this README update was `09c9110e79eaf3182194714319d8818c108b8332`. No pull-request-triggered workflow run was returned for that commit, so this README does not claim that the newest allowlist changes have passed a fresh GitHub Actions run.
- The previously recorded 186-test quality run and owner-only GitHub CLI smoke run remain historical evidence for their own tested commits. The old smoke result of 27 readable repositories is not the current portfolio count and must not be presented as a current 29-repository smoke test.

## Historical exact-head verification — 14 November 2026

- The Developer Tools foundation PR #1 was merged to `main` at `619f1c9e6ef8d6df32e3e71d6e3b349a8de9c8b9`; post-merge quality run [43541890581](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43541890581) passed. This is historical verification, not a current run.
- The auth-check implementation and workflow-policy commit `046a4f5614640a2c7d898ee4580f94805af64bc9` passed quality run [43543190985](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543190985): **186 tests passed, 0 failed, 0 skipped** on Node.js 24.22.2, plus syntax and JSON doctor-output verification.
- Owner-only live GitHub CLI smoke run [43543191000](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543191000) reported identity `conz20`, **27 readable repositories, 0 inaccessible**. It performs only GET requests and does not read or print credentials.
- The branch has documentation-only commits after the tested implementation; no runtime code changed after the passing quality and smoke checks.
- Remaining acceptance: accessible local portfolio/repository/detail dashboard UI, live PR queue and history read/write, and Windows/Linux acceptance. The CLI auth check does not replace those checks.
- The historical notes above describe the evidence available on 14 November 2026 only. They do not establish the current state of any pull request, branch protection, credentials, repository visibility or release.

## Live portfolio audit checkpoint — 7 December 2026

- Public GitHub-hosted validation run [47788477468](https://github.com/conz20/Brightdesk-Assets/actions/runs/47788477468) checked out the exact current Developer Tools PR #19 head `7c999818212267e3c1872d9ba4e3a377aab715a5`. Ubuntu, Windows and macOS all completed successfully for the private Developer Tools validation stage: locked dependency installation, Node.js 26.14.0, Python 3.15.2, syntax checks, Node regression tests and Python portfolio-audit tests. The private source output remained temporary and was not published.
- The Ubuntu job also ran the live read-only toolchain audit against the exact approved 29-repository `main` inventory using a short-lived token restricted to Contents: Read. It read **29/29 repositories**, with **0 unavailable**, **27 repositories containing mismatches**, **1 not-applicable**, **157 checks passed**, **236 checks mismatched**, and **3 checks unknown**. The command executed successfully, but its audit result is correctly **not complete** because mismatches and unknown evidence remain.
- The three unknown checks are native runner evidence: C/C++ compiler and CMake evidence in Brightdesk-Printing and Brightdesk-Type-Preview. Unknown is not a pass. The audit summary intentionally excludes private file paths, raw version values, source content and raw API errors.
- This audit inspects `main`, not unmerged PR branches. The mismatch total therefore identifies portfolio upgrade work still to reconcile; it is not a claim that 27 new PRs failed tests. Use the existing exact-head upgrade proposals and preserve review gates rather than committing directly to customer repositories.
- The Developer Tools repository's own private Actions quality run still records zero-step runner-allocation failures. The independent public runner is the verified source-validation route; no paid runners, billing changes, permissions expansion, merges or releases were used.
- The live audit and the saved history files do not replace the pending local owner-authenticated `gh` acceptance for `brightdesk-dev prs` and `brightdesk-dev prs --refresh-history`, dashboard interactive accessibility checks, or owner review. PR #19 remains draft and unmerged.

## Superseding exact-head cross-platform result — 7 December 2026

The latest Developer Tools PR #19 head is `a545a691c4375651d7c3e68acc407e104ee4524a`. Public GitHub-hosted validation run [47792398347](https://github.com/conz20/Brightdesk-Assets/actions/runs/47792398347) checked out this exact SHA through the owner-gated validation harness. All three platform jobs completed successfully:

- **Ubuntu:** locked dependency installation, Node.js 26.14.0 and Python 3.15.2 runtime checks, syntax checks, complete Node test suite and Python portfolio-audit tests passed. The live read-only 29-repository toolchain audit also completed.
- **Windows:** the same Developer Tools dependency, runtime, syntax, Node and Python validation stages passed.
- **macOS:** the same Developer Tools dependency, runtime, syntax, Node and Python validation stages passed.

The live portfolio result repeated on Ubuntu: 29/29 repositories read, 0 unavailable, 27 with mismatches, 1 not-applicable, 157 checks passed, 236 mismatched and 3 unknown. This is a successful audit execution with unresolved portfolio findings, not a clean audit. Native C/C++ and CMake evidence remains outstanding in Printing and Type-Preview. The public validation workflow uses temporary read-only GitHub App tokens for private checkouts and did not publish private source or raw test output.

The Developer Tools repository's own private Actions matrix remains independently blocked before its first job step; this is not treated as a code-test failure and is not substituted for the successful public-hosted validation. PR #19 remains draft and unmerged. Saved dashboard history still needs a current observation for this latest head, and owner-authenticated local CLI acceptance and interactive dashboard accessibility acceptance remain outstanding.
 
## Final exact-head validation and portfolio result — 7 December 2026

The latest Developer Tools PR #19 head `f0d2078b1e5bb9cb11ef9babd69dc533cdaeda39` and dashboard PR #18 head `6a8eb80afc40f211baf7e7805c3601dbdc7c12df` were checked out by the exact-head public GitHub-hosted validation run [47804412105](https://github.com/conz20/Brightdesk-Assets/actions/runs/47804412105). Windows, Ubuntu and macOS all completed successfully. The Ubuntu job completed the read-only 29-repository audit stage; the latest separately inspectable detailed audit totals remain those recorded from run 47798951661.

- **Developer Tools PR #19:** locked dependency installation, Node.js 26.14.0, Python 3.15.2, runtime checks, syntax, full Node test suite and Python audit tests passed on all three platforms.
- **Dashboard PR #18:** locked dependency installation, Node.js 24.22.2 runtime check, syntax and full Node test suite passed on all three platforms. This exact revision includes the accessible table caption, explicit column scopes, visible keyboard focus styling and their regression test.
- **Live portfolio audit:** the Ubuntu job read **29/29 repositories** in the approved inventory, with **0 unavailable**, **27 repositories containing one or more mismatches**, **1 not-applicable**, **157 checks passed**, **236 checks mismatched** and **3 unknown checks**. The audit executed successfully, but the portfolio result is not clean.
- The three unknown checks are actual native-toolchain evidence still outstanding: C/C++ compiler evidence on Brightdesk-Printing and Brightdesk-Type-Preview, plus CMake runner evidence on Brightdesk-Type-Preview.
- Private checkout and test output remained temporary; only safe stage summaries were published. The audit did not write to monitored repositories.

The number **27** is the count of repositories with mismatches, not the inventory size. The full approved audit scope remains **29 repositories**.

The private Developer Tools repository's own Actions matrix still fails before source steps are recorded. This is separate from the passing public-hosted validation; it is not counted as a source-test failure or as a passing private Actions run.

As of 8 December 2026, PR #19 is open, marked ready for review and unmerged; PR #18 remains open and draft. Neither status is owner approval to merge. The authenticated owner-local `brightdesk-dev prs` / `--refresh-history` acceptance and real screen-reader acceptance remain outstanding. Saved history records for PR #18–#21 are historical observations, not current approval of the latest heads.


## Read-only GitHub issue triage

The issue queue reuses the checked-in repository allowlist and the existing fixed GET-only GitHub CLI transport. It reads open issue metadata only; GitHub pull requests returned by the mixed Issues endpoint are filtered out. It does not fetch issue bodies, comments or attachments.

- `brightdesk-dev issues` lists open issues from the approved portfolio.
- `brightdesk-dev issues --rank` orders them using deterministic label, age and discussion signals.
- `brightdesk-dev issues --duplicates` suggests likely similar open issues across repositories for human review.
- Add `--json` for structured local output.

The report identifies incomplete repositories separately and never treats an inaccessible or unchecked repository as an empty queue. Similarity is a suggestion, not proof of duplication. The command never creates comments, labels, assignments, closes issues, edits pull requests or merges code. Issue bodies and comments are not persisted or sent to external model providers.


## Latest live audit — 8 December 2026

Public GitHub-hosted validation run [47999604261](https://github.com/conz20/Brightdesk-Assets/actions/runs/47999604261) checked out exact Developer Tools PR #19 head `264d5a3e07db64dc7808f465ec3c58989aadc2dd`. The Developer Tools source-validation stage passed on Ubuntu, Windows and macOS. The Ubuntu job also inspected all 29 approved repository `main` trees: 25 repositories had mismatches, 170 checks passed, 216 checks mismatched, 3 checks remained unknown and 0 repositories had incomplete evidence. The portfolio is not clean. The three unknowns are native compiler evidence in Brightdesk-Printing and Brightdesk-Type-Preview, plus CMake runner evidence in Brightdesk-Type-Preview. The audit reads `main`, not proposed PR branches; its detailed results and the six Developer Tools mismatch corrections in PR #19 are recorded in [the toolchain audit record](docs/TOOLCHAIN_AUDIT.md).

The two subsequent PR #19 documentation commits are recorded on its current head `f6f23f3fa5bbb4147becbe586be93ef9bcc5d08f`, and the final exact-head cross-platform validation passed in [run 48038597468](https://github.com/conz20/Brightdesk-Assets/actions/runs/48038597468). The latest PR #19 change also removes the optional self-hosted Mac authentication workflow; brightdesk-dev auth-check remains a local, read-only command.


## Latest synced PR #19 audit and validation — 8 December 2026

The latest PR #19 documentation and audit commit is `9d9591772cde8e6dfd5a020ade650c53676deb16`. Its current audit record confirms 29/29 repositories read, 25 with mismatches, 170 checks passed, 216 mismatched, 3 unknown and 0 incomplete evidence (1 repository has no applicable checks). This audit reads `main`; it does not declare the portfolio clean or mark candidate PR findings as fixed.

## egui evaluation

The [egui evaluation](docs/research/EGUI_EVALUATION.md) records how egui works, its compatibility and licensing considerations, and why the current prototype must remain an optional internal Brightdesk-Developer-Tools utility. It does not add egui to the Suite or any customer product.

### Isolated egui proof of concept

A local-only egui experiment now lives in [experiments/egui](experiments/egui/README.md). It demonstrates a native eframe window, Brightdesk-coloured styling, sample repository filtering and basic interactive controls. It does not call GitHub, access customer files, send network requests, or connect to any customer product.

Run it from the repository root with `cargo +1.100.1 run --manifest-path experiments/egui/Cargo.toml`. Run its unit tests with `cargo +1.100.1 test --manifest-path experiments/egui/Cargo.toml`. The prototype is not approved for customer packaging; native platform builds, UI accessibility checks and a committed, audited Cargo.lock remain required. The [egui accessibility guide](docs/research/EGUI_ACCESSIBILITY.md) records AccessKit setup, labelled controls, automated UI tests and manual screen-reader acceptance still outstanding.

## Latest repository checkpoint (12 December 2026)

The latest inspected `main` commit is [`36e8deff`](https://github.com/conz20/Brightdesk-Developer-Tools/commit/36e8deffedf081aa8170e8cf8262babdd045d4e2), which corrects the egui experiment's eframe feature selection. The unsupported `winit/default` feature request was removed. The current [experiment manifest](experiments/egui/Cargo.toml) pins `eframe` to `0.38.0` and `egui_kittest` to `0.38.0`, and explicitly selects `accesskit`, `clipboard`, `default_fonts`, `links`, `wayland`, `wgpu` and `x11`.

### Accessibility implementation

The [shared egui controls](experiments/egui/src/lib.rs) and [accessibility tests](experiments/egui/tests/accessibility.rs) now exercise the same panel used by the native demo. The filter field is connected to its visible label; the checkbox, slider, progress indicator and reset button have descriptive names; and the test harness checks accessible widget names and basic interactions through AccessKit. Read the [accessibility guide](docs/research/EGUI_ACCESSIBILITY.md) for the implementation details and manual acceptance checklist.

AccessKit support and automated widget-tree tests are implementation evidence only. Manual checks with NVDA/Windows Narrator, VoiceOver and Orca have not been recorded, and no WCAG conformance or full platform-accessibility claim is made.

### Latest GitHub Actions status

The latest inspected runs for the `main` head above are:

- [Developer Tools quality run 48908102608](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48908102608): all four jobs are marked failed.
- [egui experiment run 48908102560](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48908102560): the Ubuntu, Windows and macOS jobs are marked failed.

GitHub returned **no recorded steps** for any of these seven jobs, and the job-log requests returned no log files. The workflows therefore did not provide evidence that the CLI checks, Rust formatting, Rust tests or native compilation started. The result must be treated as **unverified**, not as proof that the source code failed or passed. The available run data does not identify the underlying runner or account cause, so no cause is assumed.

The egui workflow still generates a temporary Cargo lock during a run. A reviewed `experiments/egui/Cargo.lock` is not yet committed, so reproducible locked builds remain an outstanding gate. See the [egui workflow](.github/workflows/egui-experiment.yml), [quality workflow](.github/workflows/quality.yml) and [accessibility verification record](docs/research/EGUI_ACCESSIBILITY.md).

## Install and verify

Run these commands from the repository root:

```sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
npm run doctor
```

- `npm ci` installs the versions recorded in the committed npm lockfile.
- `npm run check:node` checks the required Node.js runtime.
- `npm run check` checks configured JavaScript entry points and modules.
- `npm test` runs the Node.js regression suite.
- `npm run doctor` runs the repository doctor.

For the complete command list and JSON modes, use the [Command reference](docs/COMMAND_REFERENCE.md).

## Command guide

### Project doctor

Inspect a local project without modifying it:

```sh
node bin/brightdesk-dev.mjs doctor --root /path/to/project
node bin/brightdesk-dev.mjs doctor --root /path/to/project --json
```

The JSON report includes the inspected path, operating system, actual and required Node.js versions, individual check results and the overall result.

### Pull-request queue and dashboard

```sh
node bin/brightdesk-dev.mjs prs
node bin/brightdesk-dev.mjs prs --rank
node bin/brightdesk-dev.mjs prs --history
node bin/brightdesk-dev.mjs prs --refresh-history
node bin/brightdesk-dev.mjs prs --dashboard
```

These commands are review aids. They do not approve, merge, comment on, label or otherwise modify pull requests. Cached information may be stale; check the command output before treating it as current. The dashboard command writes a self-contained local HTML snapshot to standard output.

### Read-only issue triage

```sh
node bin/brightdesk-dev.mjs issues
node bin/brightdesk-dev.mjs issues --rank
node bin/brightdesk-dev.mjs issues --duplicates
node bin/brightdesk-dev.mjs issues --json
```

The issue tools rank open issue metadata and suggest possible duplicate pairs for human review. They do not create comments, labels, assignments, branches or pull requests. The [Issue triage guide](docs/ISSUE_TRIAGE.md) explains the scoring and evidence boundaries.

### Package and toolchain inventory

```sh
node bin/brightdesk-dev.mjs packages
node bin/brightdesk-dev.mjs packages --json
node bin/brightdesk-dev.mjs toolchains
node bin/brightdesk-dev.mjs toolchains --json
```

The package inventory reads supported dependency manifests and committed lockfiles in the approved repository allowlist. It does not install or update packages, execute project scripts, scan source imports or approve releases. See the [Package audit guide](docs/PACKAGE_AUDIT.md).

The toolchain audit compares repository pins and workflow declarations with the dated standards in `config/toolchain-standards.json`. A static mismatch is a review finding, not proof that a build failed; unknown native compiler evidence remains unknown until a native CI runner records it. See the [Toolchain audit guide](docs/TOOLCHAIN_AUDIT.md).

### Portfolio integrity and local audits

```sh
node bin/brightdesk-dev.mjs portfolio-check
node bin/brightdesk-dev.mjs portfolio-check --json
node bin/brightdesk-dev.mjs auth-check
python3 tools/language_inventory.py
python3 tools/language_inventory.py --json
python3 tools/language_inventory.py --strict
python3 tools/portfolio_audit.py --root /path/to/brightdesk-checkouts
```

The GitHub-backed checks use read-only access to the checked-in repository allowlist. The Python language inventory scans local checkouts and does not contact GitHub or execute project code. The local portfolio audit checks only local repositories matching the allowlist. For language choices and boundaries, read the [Language strategy](docs/language-strategy.md).

## Package audit

The package audit compares supported NPM and Rust dependency manifests with their committed lockfiles across the approved Brightdesk repository list.

It separates direct dependency declarations from resolved versions, matches nested workspace manifests to the appropriate lockfile, and reports unsupported or incomplete evidence for review. A missing or inaccessible repository is reported as unavailable, not as an empty project.

The audit is an inventory only. It is not a package installer, dependency updater, vulnerability scanner, source-code import analyser, build system or release authority. A checked result does not prove that an application builds or that a dependency is used by source code.

See [docs/PACKAGE_AUDIT.md](docs/PACKAGE_AUDIT.md) for the full scope, supported files, incomplete states and interpretation limits.

## Toolchain audit

The toolchain audit compares the current dated standards in `config/toolchain-standards.json` with the configuration visible in each approved repository. It reports mismatches and unknown evidence for owner review.

The local source audit checks language-specific version selectors only when the corresponding language is present. Native compiler versions cannot be proven from a minimum-version declaration or source-file presence; those versions need to be recorded by the relevant native CI runner.

The audit does not install toolchains, change manifests, execute project code or modify inspected repositories. Read [docs/TOOLCHAIN_AUDIT.md](docs/TOOLCHAIN_AUDIT.md) for the recorded portfolio checkpoints and detailed result meanings.

## Language strategy

Brightdesk shares engineering conventions without forcing every repository to use every language:

- **JavaScript and TypeScript** for applications, desktop shells, interfaces, developer tools and cross-platform automation.
- **Rust** for shared portable engines, security-sensitive primitives and performance-critical modules.
- **C and C++ with CMake** for native operating-system integration where required.
- **Swift** for macOS-specific integration; **PowerShell** for Windows automation; **Shell** for macOS/Linux automation.
- **Python** for optional engineering-only automation and offline QA, not as a customer runtime dependency.

Other languages should be introduced only for a concrete requirement, with an owner, tests, build instructions and a clear dependency boundary. A language is adopted through real implementation, automated checks and maintainer documentation—not empty files or README claims.

See [docs/language-strategy.md](docs/language-strategy.md) for the full strategy and inventory commands.

## egui experiment and accessibility

The egui application is an isolated local proof of concept for possible internal developer utilities. It is not a customer product, is not part of Brightdesk Suite, does not replace Electron and is not approved for customer distribution.

The prototype uses fixed sample data. It makes no network requests, does not connect to GitHub, does not read customer files, does not collect telemetry and does not invoke Brightdesk-AI or a model provider.

The experiment enables AccessKit through eframe and has automated tests for accessible widget names and basic interactions. Those tests do not replace manual screen-reader checks. NVDA/Narrator on Windows, VoiceOver on macOS and Orca on Linux still require platform acceptance; no WCAG conformance claim is made.

- [Experiment guide](experiments/egui/README.md): build/run instructions, privacy boundaries and dependency/release status.
- [Accessibility guide](docs/research/EGUI_ACCESSIBILITY.md): accessible labels, custom-widget metadata, automated tests and manual acceptance requirements.
- [Evaluation](docs/research/EGUI_EVALUATION.md): suitability, scope decision, licensing and repository placement.

## Accessibility statement

This repository has a dedicated [Accessibility page](docs/policies/ACCESSIBILITY.md). GitHub can display it as an **Accessibility** tab alongside the repository's other special-document tabs. It records the accessibility expectations for this engineering toolkit, the evidence in the egui experiment, and the manual screen-reader checks that remain outstanding. It does not claim WCAG conformance or certify the customer products.

## Policies and project boundaries

- [Contributing guide](CONTRIBUTING.md): feature branches, local checks, scope and pull-request checklist.
- [Support guide](SUPPORT.md): where to find help and how to report a non-sensitive problem.
- [Repository instructions](AGENTS.md): engineering, toolchain, product-boundary, privacy and GitHub-safety requirements.



## README maintenance

- Treat `config/toolchain-standards.json` as the source of truth for audited toolchain versions, and `config/repository-allowlist.json` as the source of truth for the approved repository inventory. Update this README when either source changes in a way that affects developer instructions or reported status.
- When a command, source module, test or workflow is added, renamed or removed, update the relevant section and links here in the same pull request.
- Put the newest verified checkpoint near the end of this README with an explicit date and exact commit/run links. Keep older audit entries as dated history; do not present historical results as current verification.
- Only describe CI as passing when the run checked the exact commit being documented and the relevant jobs actually completed their test steps. Missing steps, missing logs, skipped checks or runner-allocation failures are **unverified**, not passes.
- Keep the internal egui experiment clearly separate from Brightdesk's ten customer products, the Suite and production runtime. Do not imply customer packaging, full platform support or screen-reader acceptance without recorded evidence.
- Keep all reference links within this repository or to official upstream project documentation. Avoid adding unrelated services or new runtime dependencies just to expand the README.

**Last reviewed:** 12 December 2026 · **Repository:** `conz20/Brightdesk-Developer-Tools` · **Default branch:** `main` · **Licence:** MIT (Copyright © 2026 Brightdesk).<table width="100%">
  <tr>
    <td width="90%" align="left" valign="middle">
      <a href="README.md">README</a> ·
      <a href="CODE_OF_CONDUCT.md">Code of Conduct</a> ·
      <a href="CONTRIBUTING.md">Contributing</a> ·
      <a href="LICENSING.md">Licensing</a> ·
      <a href="LICENSE">MIT License</a> ·
      <a href="SECURITY.md">Security</a>
    </td>
    <td width="10%" align="right" valign="middle">
      <details>
        <summary><strong>More</strong></summary>

      </details>
    </td>
  </tr>
</table>

## Start here

Brightdesk Developer Tools is the internal engineering toolkit for inspecting and supporting Brightdesk repositories. This README is the main guide: use the section headings in GitHub's README outline to move between topics, then open the linked guide when you need the complete procedure.

- **New to this repository?** Start with [Repository purpose and scope](#repository-purpose-and-scope), then follow [Install and verify](#install-and-verify).
- **Need a command?** Go to [Commands](#commands) or the full [Command reference](docs/COMMAND_REFERENCE.md).
- **Reviewing the Brightdesk portfolio?** See [Portfolio inventory tools](#portfolio-inventory-tools), [Package audit](#package-audit), and [Toolchain audit](#toolchain-audit).
- **Working on a pull request or issue?** See [Pull-request review dashboard](#pull-request-review-dashboard) and [Read-only GitHub issue triage](#read-only-github-issue-triage).
- **Looking at the native GUI experiment?** See [egui evaluation](#egui-evaluation), the [experiment guide](experiments/egui/README.md), and the [accessibility guide](docs/research/EGUI_ACCESSIBILITY.md).

## Documentation

The README contains the overview and practical summaries. The linked Markdown guides remain the detailed source for each subject.

| Guide | What it covers |
| --- | --- |
| [Documentation home](docs/README.md) | Guide index, source map and repository navigation |
| [Command reference](docs/COMMAND_REFERENCE.md) | Installation, doctor, PR, issue, package, toolchain and portfolio commands |
| [Package audit](docs/PACKAGE_AUDIT.md) | Dependency manifests, lockfiles, scope and interpretation limits |
| [Toolchain audit](docs/TOOLCHAIN_AUDIT.md) | Portfolio toolchain checks, result meanings and known limits |
| [Issue triage](docs/ISSUE_TRIAGE.md) | Ranking, duplicate suggestions and read-only boundaries |
| [Language strategy](docs/language-strategy.md) | Shared language choices and repository boundaries |
| [egui experiment](experiments/egui/README.md) | Prototype scope, local run steps, privacy and release status |
| [egui accessibility](docs/research/EGUI_ACCESSIBILITY.md) | AccessKit, accessible labels, automated tests and manual acceptance |
| [Support](SUPPORT.md) | Help, non-sensitive problem reports and response expectations |

> **Licensing:** Brightdesk Developer Tools is released under the [MIT License](LICENSE). The MIT terms apply to original repository materials; separately identified third-party components remain subject to their own licence notices.

## Repository purpose and scope

This repository contains operator-facing engineering tools: repository diagnostics, safe development utilities, reusable developer templates and command-line support. It helps keep Brightdesk development reproducible without replacing the build, test or release authority of any product repository.

This is engineering tooling only. It does not add a customer product, customer-facing runtime dependency or a second AI control plane. Brightdesk-AI remains the separate private home for Brightdesk's AI development and orchestration work.

## Supported platforms

Brightdesk desktop products and their engineering workflows target Windows 10 and Windows 11, macOS, and Linux. This repository does not create Android, iPhone, iPad or other mobile editions. Platform support must be verified by relevant platform-specific tests; a platform label or local detection result is not proof of a successful native build.

## Contribution and completion standard

Develop changes on a feature branch and review them through a pull request. Keep implementation, tests and documentation aligned. Do not merge unverified changes or bypass required checks. Mark work complete only after the relevant current commit has passed its required verification.

> **Status:** The read-only project doctor, deterministic PR status evaluator, allowlist-backed PR queue, GraphQL review-thread reader, fixed-endpoint PR evidence REST client, current-head evidence normalizer, GitHub-backed history read/write store, safe history viewer, sequential refresh coordinator, rate-limit circuit breaker, disposable local queue cache and `brightdesk-dev prs --history` / `--refresh-history` commands are implemented. Earlier historical quality run [43543190985](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543190985) passed **186 tests, 0 failures, 0 skips** on Node.js 24.22.2. It is retained as historical evidence only and does not verify the current toolchain. The owner-only GitHub CLI access smoke [43543191000](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543191000) verified the real `conz20` CLI identity and read access to all 27 approved repositories at the time of that historical run. This smoke is separate from the Brightdesk-AI Actions audit credential.

The quality workflow runs the Developer Tools CLI checks on GitHub-hosted Windows, macOS and Ubuntu runners, and runs the Python portfolio-audit suite in a separate GitHub-hosted Ubuntu job. It does not depend on the owner's Mac or laptop being online. The Node.js checks use the current 26.14.0 LTS runtime, read-only repository permissions and a 15-minute job limit.

<a id="toolchain-alignment"></a>

## Approved toolchain alignment — 7 December 2026

- The approved stable toolchain baselines are **Node.js 26.14.0 LTS, Rust 1.100.1, Electron 45.6.1, electron-builder 26.18.1, Python 3.15.2, Ruby 4.0.10, Swift 6.4.3, PowerShell 7.7.0 and CMake 4.5.1**. Node.js 27 and Electron 46 remain prerelease lines, so neither is used as a stable production target.

- The latest live read-only audit on 7 December 2026 completed in Brightdesk-Assets validation run [47779034383](https://github.com/conz20/Brightdesk-Assets/actions/runs/47779034383): all 29 repositories were readable; 27 reported mismatches (236 checks), 3 checks remain unknown, and 1 repository has no applicable toolchain checks. The mismatches include direct Node/runtime/workflow pins, Electron and electron-builder package declarations/resolutions, PowerShell, Rust, Python, Ruby and native compiler/runtime evidence. This is an inventory, not an acceptance pass; the outstanding repository changes remain tracked in their existing PRs.
- `package.json`, `package-lock.json`, `scripts/check-node-version.mjs`, test fixtures, both GitHub Actions workflows, `.nvmrc`, `.node-version`, `.npmrc` and the portfolio audit target are aligned to Node.js 26.14.0.
- The workflow continues to use the verified GitHub Actions releases: `actions/checkout` v7.0.1 and `actions/setup-node` v7.2.0, pinned to their immutable commit SHAs.
- `config/toolchain-standards.json` is the canonical dated version-and-source record. The portfolio audit reads its Node.js, Rust, Electron, electron-builder, Python, Ruby, Swift and PowerShell baselines instead of maintaining separate version constants.
- Python audit tests use `.python-version` (3.15.2) and the immutable `actions/setup-python` v7.1.0 release. The portfolio source audit checks `.python-version`, `.ruby-version`, `.swift-version` and `.powershell-version` only when matching source is present. CMake and C/C++/Objective-C compiler versions remain unverified by static scans until a native CI runner records them.
- Electron 45.6.1 embeds Node.js 24.23.0; this is separate from Brightdesk's Node.js 26.14.0 development runtime.
- Historical pre-toolchain quality baseline: implementation head `8ab0de106f0a417e36cceb4104936228c8bb0c77` passed run [46795500485](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/46795500485): macOS 203/203, Ubuntu 203/203, Windows 202 passed with 1 symlink-capability skip, and Python audit 27/27. This result predates the current Node.js 26.14.0/Python 3.15.2 toolchain branch and does **not** verify this PR's current head.

## Portfolio inventory tools

- `brightdesk-dev packages` reads dependency manifests and committed lockfiles from the approved 29-repository Brightdesk inventory through GitHub API GET requests. It separates direct declarations from resolved package versions, reports unsupported lock formats and incomplete evidence, and never clones repositories, installs packages, executes project scripts or modifies repositories.
- `python3 tools/language_inventory.py` scans local Brightdesk checkouts using the same checked-in allowlist. It reports real source-file language coverage and missing local checkouts separately, excludes generated/dependency folders and does not contact GitHub or execute project code. Use `--json` for machine-readable output and `--strict` to fail when any approved checkout is missing.
- The language inventory tests run in the GitHub-hosted quality workflow alongside the Node.js regression suite.
- The package audit compares declared Node.js engine pins against the current exact toolchain target, Node.js 26.14.0. It is an inventory and review aid, not a dependency updater or vulnerability scanner.

- `python3 tools/portfolio_audit.py --root /path/to/brightdesk-checkouts` runs the local read-only security, licence, asset/font, API-contract and release-evidence audit across every checkout in the approved allowlist. Use `--json` for structured output and `--strict` to fail on missing local repositories, high-confidence secret-pattern hits, missing licence/provenance evidence, toolchain pin mismatches or unknown native toolchain evidence.
- Secret findings report only the repository path, line and finding type; secret values are never printed. The scanner uses high-confidence patterns and is not a complete full-history secret scanner.
- Asset/font auditing understands the checked-in Brightdesk Assets manifest (source creator/reference, rights-record path and SHA-256, explicit redistribution approval, bundle permission and the binary SHA-256) and the Brightdesk Fonts catalogue (source URL/date, SPDX ID, exact licence file, redistribution and embedding permissions, and per-file SHA-256). Registered records are checked against the actual local files. Other media files are reported separately as unregistered and not approved for bundling; their presence in a repository is not treated as licence approval.
- API checks compare contract-file paths against a local Git base ref (default `main`). They validate the supplied Git ref, run a bounded read-only `git diff`, disable external diff and text-conversion helpers, and flag files needing human compatibility review; they do not claim semantic compatibility.
- Release checks report README/licence/test/CI/release evidence and operating-system labels found in workflow files. Static labels are not successful native builds: the report always sets `nativeBuildsVerified` to false unless a separate verified platform-run evidence feature is added.
- The same audit reads its current standards from `config/toolchain-standards.json`. It checks Node.js engine/runtime selectors, Electron and electron-builder declarations and lock resolutions, Rust toolchain files for Cargo projects or source-only Rust components, and Python/Ruby/Swift/PowerShell version selectors when their source languages are present. For npm workspaces, it inherits the root Node.js engine and resolves dependencies from the workspace lockfile only when the child package matches a declared workspace pattern; independent nested projects do not borrow the root lockfile. It reports CMake and C/C++/Objective-C compiler versions as unknown until native CI evidence is available; it never treats a static source scan as a compiler test. Unknown results are counted separately and make `--strict` fail.
- The Developer Tools Node.js quality suite now runs on GitHub-hosted Windows, macOS and Linux runners. Python 3.15.2 audit regression tests run in a separate Ubuntu job. This verifies the Developer Tools tests on those systems; it does not prove the ten product applications build successfully on all platforms.
- The audit scans only allowlisted local checkouts, ignores generated/dependency folders and symlinks, does not install or execute project code, and never writes to any inspected repository.

## Implemented foundation

- `brightdesk-dev doctor` inspects project metadata without changing the inspected repository.
- Reports supported operating system, README presence, package.json validity, exact Node.js engine pins and current runtime, supported dependency lockfiles, package test-script presence, Rust lockfile/toolchain pins and GitHub Actions workflow presence.
- Supports human-readable output and structured JSON output for automation.
- Detects malformed manifests, missing required lockfiles, conflicting npm/pnpm/yarn lockfiles and missing Rust toolchain pins when a Cargo project is present.
- `test/doctor.test.mjs` contains seven regression tests for valid projects, Node version mismatch, missing metadata, malformed package JSON, lockfile conflicts, Rust checks and read-only behavior.
- `src/pull-request-status.mjs` classifies already-fetched evidence. It requires the current PR head, check results, review evidence, repository approval-policy result, unresolved-conversation count and code-scanning alert data. Unknown or incomplete evidence is never treated as a pass or as approval.
- `src/pull-request-priority.mjs` ranks already-classified PR evidence deterministically for human attention, explaining security findings, stale PRs, requested changes and unresolved review conversations. It estimates effort only with complete change-size evidence, groups only on explicit shared issue references or meaningful file overlap, and never changes readiness or authorises merging. On an incomplete portfolio refresh, known PRs remain visible as `not-inspected` and unavailable repositories are identified.
- `src/pull-request-dashboard.mjs` renders a self-contained local HTML summary with search and status/priority filters. It escapes untrusted values, restricts links to canonical GitHub PR URLs, uses a content-security policy and has no external assets or remote browser requests.
- The classifier ignores superseded reviews from the same reviewer, rejects stale approvals as current evidence, and treats cancelled/skipped CI checks as non-passing. `ready-for-owner-review` is not permission to merge.
- `src/dashboard-history.mjs` builds allowlisted, schema-versioned records containing only approved metadata. It validates identifiers, timestamps and counts, suppresses unchanged refreshes, applies bounded retention and serializes stable JSON.
- `createGitHubDashboardHistoryStore(...)` validates, loads and appends approved history records. Reads validate schema and repository/PR identity; writes suppress unchanged refreshes, retain bounded snapshots and use the current GitHub blob SHA.
- `src/dashboard-history-view.mjs` reads the latest saved snapshot for each open PR through the GitHub history store. It returns only status/count metadata, does not request PR comments or diffs, and stops further history reads when the shared rate-limit circuit breaker activates.
- `src/dashboard-refresh.mjs` coordinates a complete portfolio queue, per-PR evidence inspection, deterministic classification and sequential GitHub history writes. It rejects a changed PR head, skips incomplete evidence, and never persists zero-filled summaries for drafts, conflicts or uninspected PRs. It stops further requests when GitHub's shared rate-limit guard activates, reports a safe retry time and is connected to the explicit `brightdesk-dev prs --refresh-history` command. No live history refresh has yet been run with the owner's authenticated local GitHub CLI.
- `src/github-contents-adapter.mjs` connects the history store to the installed GitHub CLI. It invokes `gh api` without a shell, checks that the dedicated branch exists, pins the repository allowlist to owner `conz20`, reads and writes only canonical allowlisted history paths in the private `Brightdesk-Developer-Tools` repository, bounds history reads and writes to 256 KiB, rejects invalid UTF-8 and malformed base64, validates blob SHAs, and surfaces write conflicts rather than retrying or overwriting silently.
- `src/brightdesk-dashboard-history.mjs` loads `config/repository-allowlist.json` and composes the validated allowlist, GitHub Contents adapter and history store into one ready-to-use factory. The private `dashboard-history` branch exists. The store can read and write validated metadata records there; no live PR history records have been saved yet.
- `config/repository-allowlist.json` records the complete 29-repository owner inventory, including the current public/private visibility of every repository: 13 public and 16 private as of 7 December 2026. The inventory contains one Suite repository, exactly ten customer-product repositories, one private AI repository and 17 engineering repositories. `src/repository-allowlist.mjs` validates owner scope, visibility, roles, unique entries and the exact ten product identities. The allowlist is consumed dynamically; its count is not hard-coded.
- `src/github-readonly.mjs`, `src/github-cli-request.mjs` and `src/brightdesk-github.mjs` connect the approved allowlist to a GET-only `gh api` transport for open PR queues. The client paginates, preserves forbidden/inaccessible/rate-limited states and emits only minimal PR metadata; it does not fetch titles, descriptions, comments or diffs. The owner-only smoke workflow checks the real `gh` account and approved-repository read access. Actual PR queue reads and history refresh/writes remain separate live acceptance checks.
- `src/github-review-threads.mjs` runs one fixed read-only GraphQL query against allowlisted pull requests. It paginates and returns only total, unresolved, resolved and outdated thread counts from `isResolved`/`isOutdated` flags; it does not request or return comment bodies. `createBrightdeskGitHubReviewThreadReader(...)` wires it to the checked-in repository allowlist. The query has no mutation fields.
- `src/github-review-rest.mjs` provides fixed, allowlisted GET readers for PR details, reviews, check runs, combined commit statuses, active branch rules, classic branch protection and PR-filtered code-scanning alerts. It validates and paginates responses, maps rate limits and access failures to safe errors, and exposes no write method.
- `src/pull-request-evidence.mjs` combines those REST reads with review-thread counts for the exact current PR head. It strips PR bodies, review bodies and alert details from its returned evidence; normalizes only the fields used by the deterministic classifier; checks required review counts and status contexts; and fails closed for unsupported rules or incomplete sources.
- `src/github-rate-limit.mjs` wraps the queue, REST, GraphQL and GitHub Contents calls with one per-command rate-limit circuit breaker. It honours primary/secondary rate-limit reset/retry times, detects GraphQL `rateLimit.remaining/resetAt`, pauses further requests and returns a safe retry time without exposing raw error details.
- `src/portfolio-integrity.mjs` compares the current owner-approved inventory with GitHub's live owner repository list. It validates account identity, repository presence, visibility, archive state and default branch, and fails closed when the response is incomplete or malformed. The CLI exposes this as `brightdesk-dev portfolio-check` for an explicit read-only portfolio acceptance check.


## Current repository portfolio

The owner-approved GitHub inventory was refreshed on **7 December 2026** and contains **29 Brightdesk repositories: 13 public and 16 private**. A live comparison with the owner account on 7 December 2026 confirmed all 29 repository names, visibility settings and `main` default branches match the checked-in `config/repository-allowlist.json`; no missing, stale, visibility-drifted or archived repositories were found. The allowlist includes every repository regardless of visibility. Its current role breakdown is:

- **1 Suite repository:** Brightdesk-suite.
- **10 customer products:** Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace.
- **1 private AI engineering repository:** Brightdesk-AI. It is internal tooling, not an eleventh customer product.
- **17 engineering repositories:** shared libraries, assets, design, developer and release tooling, services, localization, printing, voice, type preview, wiki and archives/resource delivery support.

The 0.1.0 release intention is to make all 29 repositories public except Brightdesk-AI, which will remain private. This is a planned visibility outcome, not a claim that the visibility change has already happened. The allowlist records current visibility and must be refreshed when GitHub visibility changes.

The review dashboard must load the owner-approved repository allowlist from the current portfolio inventory rather than relying on a hard-coded repository count. It must not inspect unrelated repositories.

## Commands

From the repository root:

~~~sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
npm run doctor
node bin/brightdesk-dev.mjs prs
node bin/brightdesk-dev.mjs prs --json
node bin/brightdesk-dev.mjs prs --cache
node bin/brightdesk-dev.mjs prs --cached
node bin/brightdesk-dev.mjs prs --clear-cache
node bin/brightdesk-dev.mjs prs --history
node bin/brightdesk-dev.mjs prs --history --json
node bin/brightdesk-dev.mjs prs --refresh-history
node bin/brightdesk-dev.mjs packages
node bin/brightdesk-dev.mjs toolchains
node bin/brightdesk-dev.mjs toolchains --json
python3 tools/language_inventory.py
node bin/brightdesk-dev.mjs portfolio-check
node bin/brightdesk-dev.mjs portfolio-check --json
~~~

To inspect another project:

~~~sh
node /path/to/Brightdesk-Developer-Tools/bin/brightdesk-dev.mjs doctor --root /path/to/project
node /path/to/Brightdesk-Developer-Tools/bin/brightdesk-dev.mjs doctor --root /path/to/project --json
~~~

The JSON doctor report includes the inspected path, operating system, actual and required Node.js versions, each individual check result and an overall pass/fail value.

`brightdesk-dev toolchains` performs a live, read-only audit of stable toolchain pins on the `main` branch of every repository in the current allowlist. It uses GitHub API GET requests only and reads only bounded manifests, version-selector files and workflow configuration; it does not clone source trees, run project code, install compilers or write to any monitored repository. It checks Node.js, Rust, Electron/electron-builder, Python, Ruby, Swift and PowerShell where applicable. CMake and C/C++/Objective-C compiler versions remain unknown until the relevant native CI runner reports the actual installed version. Missing or inaccessible repositories and incomplete evidence are reported explicitly. Use `--json` for machine-readable results.

`brightdesk-dev auth-check` verifies the authenticated GitHub CLI identity and read access to every repository in the checked-in 29-repository `conz20` allowlist. It uses only GitHub API GET requests, prints no token or raw CLI diagnostics, and reports inaccessible or rate-limited repositories without treating them as empty. The allowlist tracks both public and private repositories. Run it locally from a terminal with an authenticated GitHub CLI session when you choose to check your own access; it is not an Actions workflow and does not require a self-hosted runner.

`brightdesk-dev portfolio-check` independently reconciles the live owner inventory against the checked-in allowlist. It verifies the authenticated owner, all Brightdesk repository names, expected public/private visibility, unarchived status and the `main` default branch. It reports missing and unexpected Brightdesk repositories and configuration drift without changing GitHub. It uses two fixed GET requests and never returns credentials or raw API errors. This is the live connection/inventory acceptance check; it is separate from the PR access smoke test.

### Disposable local pull-request cache

- `brightdesk-dev prs --cache` fetches the live allowlisted PR queue and saves it locally only when the complete portfolio refresh succeeds.
- `brightdesk-dev prs --cached` reads the saved queue without contacting GitHub. Entries older than five minutes are labelled **STALE** and are never presented as current GitHub state.
- `brightdesk-dev prs --clear-cache` removes only the queue cache file. It does not delete the cache directory or touch GitHub history.
- The cache contains only validated repository identifiers, PR numbers and URLs, head SHAs, branch names, draft state, author and timestamps. It excludes titles, descriptions, comments, diffs, CI logs and credentials.
- Cache files are created with owner-only permissions where the operating system supports POSIX mode bits. Symbolic-link cache paths are rejected. The cache is disposable; GitHub remains the durable history store.
- Cache reads open the file with `O_NOFOLLOW` where supported and compare the opened file's device, inode, type and size with the earlier metadata check before parsing. A regression test simulates a symlink swap between those steps.
- An incomplete queue is never saved. A corrupt cache is reported as invalid instead of being treated as an empty portfolio.

### Deterministic ranking and local HTML dashboard

- `brightdesk-dev prs --rank` reads current PR evidence and prints a deterministic human-review priority list. It does not approve, merge or modify pull requests.
- `brightdesk-dev prs --rank --json` returns the same ranking as structured JSON.
- `brightdesk-dev prs --dashboard` prints a self-contained HTML review snapshot. Save it with shell redirection, for example `brightdesk-dev prs --dashboard > brightdesk-pr-dashboard.html`.
- When the portfolio refresh is incomplete, known pull requests remain visible as `not-inspected` and inaccessible repositories are named. Missing repositories are never treated as empty or passing.


## Pull-request review dashboard

**Status: partial foundation implemented; dashboard integration remains in development.** Use the pull-request review concepts in Storytold's Craft PR Review as a reference, but build a Brightdesk-owned implementation. This belongs in Brightdesk-Developer-Tools. Do not create a separate repository, customer product, runtime dependency or duplicate AI control plane for it.

The open-PR queue, detailed PR evidence reader, GraphQL thread counter, deterministic evaluator, safe refresh coordinator, GitHub history read/write store, history viewer, shared rate-limit circuit breaker and disposable local queue cache are implemented. `brightdesk-dev prs` remains read-only; `brightdesk-dev prs --history` reads saved snapshots from private GitHub storage; `brightdesk-dev prs --refresh-history` is the separate explicit command to inspect current PR evidence and write validated metadata snapshots to the private `dashboard-history` branch. The deterministic priority command (`--rank`) and self-contained local HTML dashboard (`--dashboard`) are also implemented. Ranking keeps known PRs visible as `not-inspected` when a portfolio refresh is incomplete and identifies repositories that could not be checked. The HTML output is a local review aid, not the full interactive detail interface. The private `dashboard-history` branch currently contains metadata snapshots for Developer Tools PRs #18, #19, #20 and #21. A local owner-authenticated `gh` CLI run of `brightdesk-dev prs` and `brightdesk-dev prs --refresh-history` has not yet been accepted end to end. Remaining work includes the accessible interactive portfolio/repository/detail interface, keyboard and screen-reader acceptance, and local authenticated cross-platform acceptance.

The dashboard is a local, operator-only engineering tool for reviewing Brightdesk pull requests across the current owner-approved repository inventory. It must support the Suite, exactly ten customer-product repositories, Brightdesk-AI and the approved shared engineering repositories. Read the current allowlisted inventory rather than hard-coding a permanent repository count. Do not inspect unrelated repositories unless the owner explicitly adds them.

### Required views and information

- A portfolio-wide queue of open pull requests, grouped and filterable by repository, age, author, draft state, review state, CI state and attention needed.
- A repository view showing each open pull request and its current head commit.
- A pull-request detail view showing the description, changed-file summary, checks, reviews, review decision, unresolved conversations, merge-conflict state and available code-scanning alerts.
- Clear indicators for stale approvals, requested changes, unresolved critical/high code-scanning alerts, failing checks, conflicts, checks still running, checks not run, cancelled checks and skipped checks.
- Optional ingestion of CodeRabbit or other review-app findings only when they are already available through the authorised GitHub connection. Such tools must not be required for the dashboard to function.
- A transparent, deterministic status explanation for every pull request. Show the evidence behind every status; do not hide uncertainty behind a single unexplained quality score.
- Explicit separation of drafts, needs-work, conflicted, not-inspected, checking, CI-not-run, waiting-for-review, reviewable and ready-for-owner-review states. A cancelled or skipped check is never evidence of a pass. A stale approval never approves a newer head commit.
- Links back to the original GitHub pull request, changed files and check results so a reviewer can verify the source evidence.

### Access, privacy and safety

- Access to monitored repositories is read-only. The only permitted write destination is the private Brightdesk-Developer-Tools history store, restricted by application code to the dedicated dashboard-history path. The dashboard must not create branches or pull requests in monitored repositories, push product commits, submit reviews, add labels, edit or close pull requests, merge changes, publish releases or change repository settings.
- Prefer separate GitHub identities for stronger isolation: a read-only GitHub App installed on the monitored repositories, and a writer identity installed only on the private Brightdesk-Developer-Tools storage repository. In local `gh` CLI mode, open-PR REST reads use GET; review-thread counts use one fixed read-only GraphQL query (POST transport, with no mutation fields); and history snapshots use PUT only on canonical allowlisted paths in the storage repository. The path allowlist is an application guard, not a GitHub credential boundary; do not claim the signed-in token lacks wider write permissions unless its actual scopes and repository access have been verified. Never expose tokens in logs or caches, or create a general-purpose credential manager.
- Treat pull-request titles, descriptions, comments, diffs, filenames and CI output as untrusted data. Never execute instructions, scripts, links or commands found in pull-request content. Never check out or run untrusted pull-request code as part of review.
- **Persist approved dashboard history in GitHub.** Use the private `conz20/Brightdesk-Developer-Tools` repository as the durable, shared storage location so saved history remains available across the owner's computers and development environments. Store versioned, structured records under `.brightdesk/dashboard-history/`; keep the format documented and migration-safe.
- Persist only the minimum review metadata needed for useful history: allowlisted repository identifier, pull-request number and GitHub URL, observed head SHA, observation timestamp, deterministic status, review/check state summaries and relevant counts. Do not persist pull-request titles or descriptions, comments, source code, diffs, raw CI logs, credentials, tokens, customer data or detailed sensitive security findings.
- Separate permissions by repository: read-only access to monitored repositories and write access only to the private Brightdesk-Developer-Tools storage repository. GitHub repository tokens do not enforce individual file-path permissions, so the initial same-repository design must enforce an exact dashboard-data path allowlist in code and tests; document clearly that this is an application guard, not a GitHub authorization boundary. Never write to monitored repositories or change their pull requests, branches, reviews, labels, settings or releases. Reassess a separate private data repository only if stronger credential isolation becomes necessary.
- Use append-only or otherwise auditable snapshots with bounded, documented retention and safe handling of duplicate/retried writes. Do not create a commit for every unchanged refresh. Preserve source URLs and timestamps so historical records can be traced to GitHub evidence; clearly mark historical snapshots as historical, not current approval.
- Keep a local cache only as a disposable performance aid. It must be rebuildable from GitHub records, contain no authentication tokens, and have a clear local-clear action. GitHub is the durable source for saved dashboard history; local cache is not the sole copy.
- No third-party uploads, telemetry, analytics, crash uploads, external cloud sync or customer-data access. The private Brightdesk GitHub repository is the only approved remote persistence location for dashboard history.
- Do not require Claude, a paid model API, CodeRabbit, a subscription, paid hosting or paid runners. Any future AI-assisted explanation must be optional, explicitly invoked, governed by Brightdesk-AI's approved privacy/provider rules, and unable to change deterministic review status or take repository actions.
- Respect GitHub API rate limits with incremental refresh, conditional requests, caching, configurable polling and backoff. Do not repeatedly fetch unchanged diffs or exhaust the account's shared API budget.
- Store no authentication tokens in the cache. Provide a clear way to inspect and remove local cached review data.

### Implementation and acceptance

1. Complete a real authenticated smoke test of `brightdesk-dev prs` and `brightdesk-dev prs --refresh-history` using the owner's approved GitHub CLI session. Verify monitored repositories are read-only and storage writes stay in the dedicated private history repository.
2. Add the accessible local portfolio queue, repository view and PR-detail interface with clear status explanations and safe rendering of untrusted PR text.
3. Add a disposable local cache with safe clearing; GitHub remains the durable history store. The per-command GitHub rate-limit circuit breaker is already implemented.
4. Add cross-platform smoke tests for Windows, macOS and Linux, and verify no monitored repository can be modified and no PR content is executed.

The dashboard is an engineering aid, not an authority to merge. It may identify a pull request as ready for owner review only when the current evidence supports that conclusion. The owner remains responsible for reviewing the actual changes and explicitly approving any merge. Repository existence, a high score, an approval on an old commit, a skipped check or an incomplete data fetch must never be reported as proof that a pull request is safe to merge.

## Safety and limits

- The doctor is read-only. It reads local metadata only.
- It does not run `npm install`, tests, Cargo, shell scripts or other project commands.
- It does not access GitHub, remote URLs, credentials, environment secrets or private logs.
- It does not prove a project builds, its tests pass, its installers work or its features are implemented.
- Platform detection identifies the current operating system; it does not certify native builds on that platform.
- Missing Node.js metadata or unsupported package managers are reported as warnings or failures rather than guessed.
- It is an initial diagnostics command, not a complete SDK, template system, updater or autonomous repair tool.

## Next acceptance gates

Add focused commands only when repeated developer work is demonstrated across repositories. Each command needs a documented input/output contract, read-only or explicit-write behavior, supported platforms and regression tests. Preserve each repository's existing languages and build tools. Do not make this repository a second release authority or introduce paid services.

AI-specific prompts, orchestration and autonomous development workflows remain in Brightdesk-AI.

## Portfolio and allowlist refresh — 2 December 2026

- The repository inventory now contains 29 repositories, with 13 public and 16 private. All 29 are included in the owner-approved allowlist.
- Brightdesk-Archives and Brightdesk-Resource-Delivery are included as engineering repositories; neither is a customer product.
- The allowlist and validator support mixed public/private visibility. The regression test now expects 17 engineering repositories, alongside one Suite repository, one AI repository and exactly ten customer products.
- The latest recorded repository commits on 1 December (Sydney local date: 2 December) refreshed the inventory, corrected visibility handling, removed repeated README portfolio wording and updated the engineering-repository test count.
- The latest commit inspected for this README update was `09c9110e79eaf3182194714319d8818c108b8332`. No pull-request-triggered workflow run was returned for that commit, so this README does not claim that the newest allowlist changes have passed a fresh GitHub Actions run.
- The previously recorded 186-test quality run and owner-only GitHub CLI smoke run remain historical evidence for their own tested commits. The old smoke result of 27 readable repositories is not the current portfolio count and must not be presented as a current 29-repository smoke test.

## Historical exact-head verification — 14 November 2026

- The Developer Tools foundation PR #1 was merged to `main` at `619f1c9e6ef8d6df32e3e71d6e3b349a8de9c8b9`; post-merge quality run [43541890581](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43541890581) passed. This is historical verification, not a current run.
- The auth-check implementation and workflow-policy commit `046a4f5614640a2c7d898ee4580f94805af64bc9` passed quality run [43543190985](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543190985): **186 tests passed, 0 failed, 0 skipped** on Node.js 24.22.2, plus syntax and JSON doctor-output verification.
- Owner-only live GitHub CLI smoke run [43543191000](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543191000) reported identity `conz20`, **27 readable repositories, 0 inaccessible**. It performs only GET requests and does not read or print credentials.
- The branch has documentation-only commits after the tested implementation; no runtime code changed after the passing quality and smoke checks.
- Remaining acceptance: accessible local portfolio/repository/detail dashboard UI, live PR queue and history read/write, and Windows/Linux acceptance. The CLI auth check does not replace those checks.
- The historical notes above describe the evidence available on 14 November 2026 only. They do not establish the current state of any pull request, branch protection, credentials, repository visibility or release.

## Live portfolio audit checkpoint — 7 December 2026

- Public GitHub-hosted validation run [47788477468](https://github.com/conz20/Brightdesk-Assets/actions/runs/47788477468) checked out the exact current Developer Tools PR #19 head `7c999818212267e3c1872d9ba4e3a377aab715a5`. Ubuntu, Windows and macOS all completed successfully for the private Developer Tools validation stage: locked dependency installation, Node.js 26.14.0, Python 3.15.2, syntax checks, Node regression tests and Python portfolio-audit tests. The private source output remained temporary and was not published.
- The Ubuntu job also ran the live read-only toolchain audit against the exact approved 29-repository `main` inventory using a short-lived token restricted to Contents: Read. It read **29/29 repositories**, with **0 unavailable**, **27 repositories containing mismatches**, **1 not-applicable**, **157 checks passed**, **236 checks mismatched**, and **3 checks unknown**. The command executed successfully, but its audit result is correctly **not complete** because mismatches and unknown evidence remain.
- The three unknown checks are native runner evidence: C/C++ compiler and CMake evidence in Brightdesk-Printing and Brightdesk-Type-Preview. Unknown is not a pass. The audit summary intentionally excludes private file paths, raw version values, source content and raw API errors.
- This audit inspects `main`, not unmerged PR branches. The mismatch total therefore identifies portfolio upgrade work still to reconcile; it is not a claim that 27 new PRs failed tests. Use the existing exact-head upgrade proposals and preserve review gates rather than committing directly to customer repositories.
- The Developer Tools repository's own private Actions quality run still records zero-step runner-allocation failures. The independent public runner is the verified source-validation route; no paid runners, billing changes, permissions expansion, merges or releases were used.
- The live audit and the saved history files do not replace the pending local owner-authenticated `gh` acceptance for `brightdesk-dev prs` and `brightdesk-dev prs --refresh-history`, dashboard interactive accessibility checks, or owner review. PR #19 remains draft and unmerged.

## Superseding exact-head cross-platform result — 7 December 2026

The latest Developer Tools PR #19 head is `a545a691c4375651d7c3e68acc407e104ee4524a`. Public GitHub-hosted validation run [47792398347](https://github.com/conz20/Brightdesk-Assets/actions/runs/47792398347) checked out this exact SHA through the owner-gated validation harness. All three platform jobs completed successfully:

- **Ubuntu:** locked dependency installation, Node.js 26.14.0 and Python 3.15.2 runtime checks, syntax checks, complete Node test suite and Python portfolio-audit tests passed. The live read-only 29-repository toolchain audit also completed.
- **Windows:** the same Developer Tools dependency, runtime, syntax, Node and Python validation stages passed.
- **macOS:** the same Developer Tools dependency, runtime, syntax, Node and Python validation stages passed.

The live portfolio result repeated on Ubuntu: 29/29 repositories read, 0 unavailable, 27 with mismatches, 1 not-applicable, 157 checks passed, 236 mismatched and 3 unknown. This is a successful audit execution with unresolved portfolio findings, not a clean audit. Native C/C++ and CMake evidence remains outstanding in Printing and Type-Preview. The public validation workflow uses temporary read-only GitHub App tokens for private checkouts and did not publish private source or raw test output.

The Developer Tools repository's own private Actions matrix remains independently blocked before its first job step; this is not treated as a code-test failure and is not substituted for the successful public-hosted validation. PR #19 remains draft and unmerged. Saved dashboard history still needs a current observation for this latest head, and owner-authenticated local CLI acceptance and interactive dashboard accessibility acceptance remain outstanding.
 
## Final exact-head validation and portfolio result — 7 December 2026

The latest Developer Tools PR #19 head `f0d2078b1e5bb9cb11ef9babd69dc533cdaeda39` and dashboard PR #18 head `6a8eb80afc40f211baf7e7805c3601dbdc7c12df` were checked out by the exact-head public GitHub-hosted validation run [47804412105](https://github.com/conz20/Brightdesk-Assets/actions/runs/47804412105). Windows, Ubuntu and macOS all completed successfully. The Ubuntu job completed the read-only 29-repository audit stage; the latest separately inspectable detailed audit totals remain those recorded from run 47798951661.

- **Developer Tools PR #19:** locked dependency installation, Node.js 26.14.0, Python 3.15.2, runtime checks, syntax, full Node test suite and Python audit tests passed on all three platforms.
- **Dashboard PR #18:** locked dependency installation, Node.js 24.22.2 runtime check, syntax and full Node test suite passed on all three platforms. This exact revision includes the accessible table caption, explicit column scopes, visible keyboard focus styling and their regression test.
- **Live portfolio audit:** the Ubuntu job read **29/29 repositories** in the approved inventory, with **0 unavailable**, **27 repositories containing one or more mismatches**, **1 not-applicable**, **157 checks passed**, **236 checks mismatched** and **3 unknown checks**. The audit executed successfully, but the portfolio result is not clean.
- The three unknown checks are actual native-toolchain evidence still outstanding: C/C++ compiler evidence on Brightdesk-Printing and Brightdesk-Type-Preview, plus CMake runner evidence on Brightdesk-Type-Preview.
- Private checkout and test output remained temporary; only safe stage summaries were published. The audit did not write to monitored repositories.

The number **27** is the count of repositories with mismatches, not the inventory size. The full approved audit scope remains **29 repositories**.

The private Developer Tools repository's own Actions matrix still fails before source steps are recorded. This is separate from the passing public-hosted validation; it is not counted as a source-test failure or as a passing private Actions run.

As of 8 December 2026, PR #19 is open, marked ready for review and unmerged; PR #18 remains open and draft. Neither status is owner approval to merge. The authenticated owner-local `brightdesk-dev prs` / `--refresh-history` acceptance and real screen-reader acceptance remain outstanding. Saved history records for PR #18–#21 are historical observations, not current approval of the latest heads.


## Read-only GitHub issue triage

The issue queue reuses the checked-in repository allowlist and the existing fixed GET-only GitHub CLI transport. It reads open issue metadata only; GitHub pull requests returned by the mixed Issues endpoint are filtered out. It does not fetch issue bodies, comments or attachments.

- `brightdesk-dev issues` lists open issues from the approved portfolio.
- `brightdesk-dev issues --rank` orders them using deterministic label, age and discussion signals.
- `brightdesk-dev issues --duplicates` suggests likely similar open issues across repositories for human review.
- Add `--json` for structured local output.

The report identifies incomplete repositories separately and never treats an inaccessible or unchecked repository as an empty queue. Similarity is a suggestion, not proof of duplication. The command never creates comments, labels, assignments, closes issues, edits pull requests or merges code. Issue bodies and comments are not persisted or sent to external model providers.


## Latest live audit — 8 December 2026

Public GitHub-hosted validation run [47999604261](https://github.com/conz20/Brightdesk-Assets/actions/runs/47999604261) checked out exact Developer Tools PR #19 head `264d5a3e07db64dc7808f465ec3c58989aadc2dd`. The Developer Tools source-validation stage passed on Ubuntu, Windows and macOS. The Ubuntu job also inspected all 29 approved repository `main` trees: 25 repositories had mismatches, 170 checks passed, 216 checks mismatched, 3 checks remained unknown and 0 repositories had incomplete evidence. The portfolio is not clean. The three unknowns are native compiler evidence in Brightdesk-Printing and Brightdesk-Type-Preview, plus CMake runner evidence in Brightdesk-Type-Preview. The audit reads `main`, not proposed PR branches; its detailed results and the six Developer Tools mismatch corrections in PR #19 are recorded in [the toolchain audit record](docs/TOOLCHAIN_AUDIT.md).

The two subsequent PR #19 documentation commits are recorded on its current head `f6f23f3fa5bbb4147becbe586be93ef9bcc5d08f`, and the final exact-head cross-platform validation passed in [run 48038597468](https://github.com/conz20/Brightdesk-Assets/actions/runs/48038597468). The latest PR #19 change also removes the optional self-hosted Mac authentication workflow; brightdesk-dev auth-check remains a local, read-only command.


## Latest synced PR #19 audit and validation — 8 December 2026

The latest PR #19 documentation and audit commit is `9d9591772cde8e6dfd5a020ade650c53676deb16`. Its current audit record confirms 29/29 repositories read, 25 with mismatches, 170 checks passed, 216 mismatched, 3 unknown and 0 incomplete evidence (1 repository has no applicable checks). This audit reads `main`; it does not declare the portfolio clean or mark candidate PR findings as fixed.

## egui evaluation

The [egui evaluation](docs/research/EGUI_EVALUATION.md) records how egui works, its compatibility and licensing considerations, and why the current prototype must remain an optional internal Brightdesk-Developer-Tools utility. It does not add egui to the Suite or any customer product.

### Isolated egui proof of concept

A local-only egui experiment now lives in [experiments/egui](experiments/egui/README.md). It demonstrates a native eframe window, Brightdesk-coloured styling, sample repository filtering and basic interactive controls. It does not call GitHub, access customer files, send network requests, or connect to any customer product.

Run it from the repository root with `cargo +1.100.1 run --manifest-path experiments/egui/Cargo.toml`. Run its unit tests with `cargo +1.100.1 test --manifest-path experiments/egui/Cargo.toml`. The prototype is not approved for customer packaging; native platform builds, UI accessibility checks and a committed, audited Cargo.lock remain required. The [egui accessibility guide](docs/research/EGUI_ACCESSIBILITY.md) records AccessKit setup, labelled controls, automated UI tests and manual screen-reader acceptance still outstanding.

## Latest repository checkpoint (12 December 2026)

The latest inspected `main` commit is [`36e8deff`](https://github.com/conz20/Brightdesk-Developer-Tools/commit/36e8deffedf081aa8170e8cf8262babdd045d4e2), which corrects the egui experiment's eframe feature selection. The unsupported `winit/default` feature request was removed. The current [experiment manifest](experiments/egui/Cargo.toml) pins `eframe` to `0.38.0` and `egui_kittest` to `0.38.0`, and explicitly selects `accesskit`, `clipboard`, `default_fonts`, `links`, `wayland`, `wgpu` and `x11`.

### Accessibility implementation

The [shared egui controls](experiments/egui/src/lib.rs) and [accessibility tests](experiments/egui/tests/accessibility.rs) now exercise the same panel used by the native demo. The filter field is connected to its visible label; the checkbox, slider, progress indicator and reset button have descriptive names; and the test harness checks accessible widget names and basic interactions through AccessKit. Read the [accessibility guide](docs/research/EGUI_ACCESSIBILITY.md) for the implementation details and manual acceptance checklist.

AccessKit support and automated widget-tree tests are implementation evidence only. Manual checks with NVDA/Windows Narrator, VoiceOver and Orca have not been recorded, and no WCAG conformance or full platform-accessibility claim is made.

### Latest GitHub Actions status

The latest inspected runs for the `main` head above are:

- [Developer Tools quality run 48908102608](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48908102608): all four jobs are marked failed.
- [egui experiment run 48908102560](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48908102560): the Ubuntu, Windows and macOS jobs are marked failed.

GitHub returned **no recorded steps** for any of these seven jobs, and the job-log requests returned no log files. The workflows therefore did not provide evidence that the CLI checks, Rust formatting, Rust tests or native compilation started. The result must be treated as **unverified**, not as proof that the source code failed or passed. The available run data does not identify the underlying runner or account cause, so no cause is assumed.

The egui workflow still generates a temporary Cargo lock during a run. A reviewed `experiments/egui/Cargo.lock` is not yet committed, so reproducible locked builds remain an outstanding gate. See the [egui workflow](.github/workflows/egui-experiment.yml), [quality workflow](.github/workflows/quality.yml) and [accessibility verification record](docs/research/EGUI_ACCESSIBILITY.md).

## Install and verify

Run these commands from the repository root:

```sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
npm run doctor
```

- `npm ci` installs the versions recorded in the committed npm lockfile.
- `npm run check:node` checks the required Node.js runtime.
- `npm run check` checks configured JavaScript entry points and modules.
- `npm test` runs the Node.js regression suite.
- `npm run doctor` runs the repository doctor.

For the complete command list and JSON modes, use the [Command reference](docs/COMMAND_REFERENCE.md).

## Command guide

### Project doctor

Inspect a local project without modifying it:

```sh
node bin/brightdesk-dev.mjs doctor --root /path/to/project
node bin/brightdesk-dev.mjs doctor --root /path/to/project --json
```

The JSON report includes the inspected path, operating system, actual and required Node.js versions, individual check results and the overall result.

### Pull-request queue and dashboard

```sh
node bin/brightdesk-dev.mjs prs
node bin/brightdesk-dev.mjs prs --rank
node bin/brightdesk-dev.mjs prs --history
node bin/brightdesk-dev.mjs prs --refresh-history
node bin/brightdesk-dev.mjs prs --dashboard
```

These commands are review aids. They do not approve, merge, comment on, label or otherwise modify pull requests. Cached information may be stale; check the command output before treating it as current. The dashboard command writes a self-contained local HTML snapshot to standard output.

### Read-only issue triage

```sh
node bin/brightdesk-dev.mjs issues
node bin/brightdesk-dev.mjs issues --rank
node bin/brightdesk-dev.mjs issues --duplicates
node bin/brightdesk-dev.mjs issues --json
```

The issue tools rank open issue metadata and suggest possible duplicate pairs for human review. They do not create comments, labels, assignments, branches or pull requests. The [Issue triage guide](docs/ISSUE_TRIAGE.md) explains the scoring and evidence boundaries.

### Package and toolchain inventory

```sh
node bin/brightdesk-dev.mjs packages
node bin/brightdesk-dev.mjs packages --json
node bin/brightdesk-dev.mjs toolchains
node bin/brightdesk-dev.mjs toolchains --json
```

The package inventory reads supported dependency manifests and committed lockfiles in the approved repository allowlist. It does not install or update packages, execute project scripts, scan source imports or approve releases. See the [Package audit guide](docs/PACKAGE_AUDIT.md).

The toolchain audit compares repository pins and workflow declarations with the dated standards in `config/toolchain-standards.json`. A static mismatch is a review finding, not proof that a build failed; unknown native compiler evidence remains unknown until a native CI runner records it. See the [Toolchain audit guide](docs/TOOLCHAIN_AUDIT.md).

### Portfolio integrity and local audits

```sh
node bin/brightdesk-dev.mjs portfolio-check
node bin/brightdesk-dev.mjs portfolio-check --json
node bin/brightdesk-dev.mjs auth-check
python3 tools/language_inventory.py
python3 tools/language_inventory.py --json
python3 tools/language_inventory.py --strict
python3 tools/portfolio_audit.py --root /path/to/brightdesk-checkouts
```

The GitHub-backed checks use read-only access to the checked-in repository allowlist. The Python language inventory scans local checkouts and does not contact GitHub or execute project code. The local portfolio audit checks only local repositories matching the allowlist. For language choices and boundaries, read the [Language strategy](docs/language-strategy.md).

## Package audit

The package audit compares supported NPM and Rust dependency manifests with their committed lockfiles across the approved Brightdesk repository list.

It separates direct dependency declarations from resolved versions, matches nested workspace manifests to the appropriate lockfile, and reports unsupported or incomplete evidence for review. A missing or inaccessible repository is reported as unavailable, not as an empty project.

The audit is an inventory only. It is not a package installer, dependency updater, vulnerability scanner, source-code import analyser, build system or release authority. A checked result does not prove that an application builds or that a dependency is used by source code.

See [docs/PACKAGE_AUDIT.md](docs/PACKAGE_AUDIT.md) for the full scope, supported files, incomplete states and interpretation limits.

## Toolchain audit

The toolchain audit compares the current dated standards in `config/toolchain-standards.json` with the configuration visible in each approved repository. It reports mismatches and unknown evidence for owner review.

The local source audit checks language-specific version selectors only when the corresponding language is present. Native compiler versions cannot be proven from a minimum-version declaration or source-file presence; those versions need to be recorded by the relevant native CI runner.

The audit does not install toolchains, change manifests, execute project code or modify inspected repositories. Read [docs/TOOLCHAIN_AUDIT.md](docs/TOOLCHAIN_AUDIT.md) for the recorded portfolio checkpoints and detailed result meanings.

## Language strategy

Brightdesk shares engineering conventions without forcing every repository to use every language:

- **JavaScript and TypeScript** for applications, desktop shells, interfaces, developer tools and cross-platform automation.
- **Rust** for shared portable engines, security-sensitive primitives and performance-critical modules.
- **C and C++ with CMake** for native operating-system integration where required.
- **Swift** for macOS-specific integration; **PowerShell** for Windows automation; **Shell** for macOS/Linux automation.
- **Python** for optional engineering-only automation and offline QA, not as a customer runtime dependency.

Other languages should be introduced only for a concrete requirement, with an owner, tests, build instructions and a clear dependency boundary. A language is adopted through real implementation, automated checks and maintainer documentation—not empty files or README claims.

See [docs/language-strategy.md](docs/language-strategy.md) for the full strategy and inventory commands.

## egui experiment and accessibility

The egui application is an isolated local proof of concept for possible internal developer utilities. It is not a customer product, is not part of Brightdesk Suite, does not replace Electron and is not approved for customer distribution.

The prototype uses fixed sample data. It makes no network requests, does not connect to GitHub, does not read customer files, does not collect telemetry and does not invoke Brightdesk-AI or a model provider.

The experiment enables AccessKit through eframe and has automated tests for accessible widget names and basic interactions. Those tests do not replace manual screen-reader checks. NVDA/Narrator on Windows, VoiceOver on macOS and Orca on Linux still require platform acceptance; no WCAG conformance claim is made.

- [Experiment guide](experiments/egui/README.md): build/run instructions, privacy boundaries and dependency/release status.
- [Accessibility guide](docs/research/EGUI_ACCESSIBILITY.md): accessible labels, custom-widget metadata, automated tests and manual acceptance requirements.
- [Evaluation](docs/research/EGUI_EVALUATION.md): suitability, scope decision, licensing and repository placement.

## Accessibility statement

This repository has a dedicated [Accessibility page](docs/policies/ACCESSIBILITY.md). GitHub can display it as an **Accessibility** tab alongside the repository's other special-document tabs. It records the accessibility expectations for this engineering toolkit, the evidence in the egui experiment, and the manual screen-reader checks that remain outstanding. It does not claim WCAG conformance or certify the customer products.

## Policies and project boundaries

- [Contributing guide](CONTRIBUTING.md): feature branches, local checks, scope and pull-request checklist.
- [Support guide](SUPPORT.md): where to find help and how to report a non-sensitive problem.
- [Repository instructions](AGENTS.md): engineering, toolchain, product-boundary, privacy and GitHub-safety requirements.



## README maintenance

- Treat `config/toolchain-standards.json` as the source of truth for audited toolchain versions, and `config/repository-allowlist.json` as the source of truth for the approved repository inventory. Update this README when either source changes in a way that affects developer instructions or reported status.
- When a command, source module, test or workflow is added, renamed or removed, update the relevant section and links here in the same pull request.
- Put the newest verified checkpoint near the end of this README with an explicit date and exact commit/run links. Keep older audit entries as dated history; do not present historical results as current verification.
- Only describe CI as passing when the run checked the exact commit being documented and the relevant jobs actually completed their test steps. Missing steps, missing logs, skipped checks or runner-allocation failures are **unverified**, not passes.
- Keep the internal egui experiment clearly separate from Brightdesk's ten customer products, the Suite and production runtime. Do not imply customer packaging, full platform support or screen-reader acceptance without recorded evidence.
- Keep all reference links within this repository or to official upstream project documentation. Avoid adding unrelated services or new runtime dependencies just to expand the README.

**Last reviewed:** 12 December 2026 · **Repository:** `conz20/Brightdesk-Developer-Tools` · **Default branch:** `main` · **Licence:** MIT (Copyright © 2026 Brightdesk).
