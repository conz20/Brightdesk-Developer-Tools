# Brightdesk Developer Tools

Local developer diagnostics and utilities for Brightdesk repositories.

## Repository purpose and scope

This repository contains operator-facing engineering tools: repository diagnostics, safe development utilities, reusable developer templates and command-line support. It helps keep Brightdesk development reproducible without replacing the build, test or release authority of any product repository.

This is engineering tooling only. It does not add a customer product, customer-facing runtime dependency or a second AI control plane. Brightdesk-AI remains the separate private home for Brightdesk's AI development and orchestration work.

## Supported platforms

Brightdesk desktop products and their engineering workflows target Windows 10 and Windows 11, macOS, and Linux. This repository does not create Android, iPhone, iPad or other mobile editions. Platform support must be verified by relevant platform-specific tests; a platform label or local detection result is not proof of a successful native build.

## Contribution and completion standard

Develop changes on a feature branch and review them through a pull request. Keep implementation, tests and documentation aligned. Do not merge unverified changes or bypass required checks. Mark work complete only after the relevant current commit has passed its required verification.

> **Status:** The read-only project doctor, deterministic PR status evaluator, allowlist-backed PR queue, GraphQL review-thread reader, fixed-endpoint PR evidence REST client, current-head evidence normalizer, GitHub-backed history read/write store, safe history viewer, sequential refresh coordinator, rate-limit circuit breaker, disposable local queue cache and `brightdesk-dev prs --history` / `--refresh-history` commands are implemented. Latest feature-branch quality run [43543190985](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543190985) passed **186 tests, 0 failures, 0 skips** on Node.js 24.22.2, including syntax and JSON doctor-output verification. The owner-only GitHub CLI access smoke [43543191000](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543191000) verified the real `conz20` CLI identity and read access to all 27 approved repositories. This smoke is separate from the Brightdesk-AI Actions audit credential.

The private self-hosted quality workflow runs only when the triggering GitHub actor is the repository owner. Contributor-controlled pull-request code from other authors is not executed on the private Mac runner.

## Implemented foundation

- `brightdesk-dev doctor` inspects project metadata without changing the inspected repository.
- Reports supported operating system, README presence, package.json validity, exact Node.js engine pins and current runtime, supported dependency lockfiles, package test-script presence, Rust lockfile/toolchain pins and GitHub Actions workflow presence.
- Supports human-readable output and structured JSON output for automation.
- Detects malformed manifests, missing required lockfiles, conflicting npm/pnpm/yarn lockfiles and missing Rust toolchain pins when a Cargo project is present.
- `test/doctor.test.mjs` contains seven regression tests for valid projects, Node version mismatch, missing metadata, malformed package JSON, lockfile conflicts, Rust checks and read-only behavior.
- `src/pull-request-status.mjs` classifies already-fetched evidence. It requires the current PR head, check results, review evidence, repository approval-policy result, unresolved-conversation count and security-finding data. Unknown or incomplete evidence is never treated as a pass or as approval.
- The classifier ignores superseded reviews from the same reviewer, rejects stale approvals as current evidence, and treats cancelled/skipped CI checks as non-passing. `ready-for-owner-review` is not permission to merge.
- `src/dashboard-history.mjs` builds allowlisted, schema-versioned records containing only approved metadata. It validates identifiers, timestamps and counts, suppresses unchanged refreshes, applies bounded retention and serializes stable JSON.
- `createGitHubDashboardHistoryStore(...)` validates, loads and appends approved history records. Reads validate schema and repository/PR identity; writes suppress unchanged refreshes, retain bounded snapshots and use the current GitHub blob SHA.
- `src/dashboard-history-view.mjs` reads the latest saved snapshot for each open PR through the GitHub history store. It returns only status/count metadata, does not request PR comments or diffs, and stops further history reads when the shared rate-limit circuit breaker activates.
- `src/dashboard-refresh.mjs` coordinates a complete portfolio queue, per-PR evidence inspection, deterministic classification and sequential GitHub history writes. It rejects a changed PR head, skips incomplete evidence, and never persists zero-filled summaries for drafts, conflicts or uninspected PRs. It stops further requests when GitHub's shared rate-limit guard activates, reports a safe retry time and is connected to the explicit `brightdesk-dev prs --refresh-history` command. No live history refresh has yet been run with the owner's authenticated local GitHub CLI.
- `src/github-contents-adapter.mjs` connects the history store to the installed GitHub CLI. It invokes `gh api` without a shell, checks that the dedicated branch exists, pins the repository allowlist to owner `conz20`, reads and writes only canonical allowlisted history paths in the private `Brightdesk-Developer-Tools` repository, bounds history reads and writes to 256 KiB, rejects invalid UTF-8 and malformed base64, validates blob SHAs, and surfaces write conflicts rather than retrying or overwriting silently.
- `src/brightdesk-dashboard-history.mjs` loads `config/repository-allowlist.json` and composes the validated allowlist, GitHub Contents adapter and history store into one ready-to-use factory. The private `dashboard-history` branch exists. The store can read and write validated metadata records there; no live PR history records have been saved yet.
- `config/repository-allowlist.json` records all 29 owner-approved repositories, including Brightdesk-Archives and Brightdesk-Resource-Delivery, with their verified public/private visibility. `src/repository-allowlist.mjs` validates owner scope, visibility, roles, unique entries and the exact ten product identities. The allowlist is consumed dynamically; its count is not hard-coded.
- `src/github-readonly.mjs`, `src/github-cli-request.mjs` and `src/brightdesk-github.mjs` connect the approved allowlist to a GET-only `gh api` transport for open PR queues. The client paginates, preserves forbidden/inaccessible/rate-limited states and emits only minimal PR metadata; it does not fetch titles, descriptions, comments or diffs. The owner-only smoke workflow checks the real `gh` account and approved-repository read access. Actual PR queue reads and history refresh/writes remain separate live acceptance checks.
- `src/github-review-threads.mjs` runs one fixed read-only GraphQL query against allowlisted pull requests. It paginates and returns only total, unresolved, resolved and outdated thread counts from `isResolved`/`isOutdated` flags; it does not request or return comment bodies. `createBrightdeskGitHubReviewThreadReader(...)` wires it to the checked-in repository allowlist. The query has no mutation fields.
- `src/github-review-rest.mjs` provides fixed, allowlisted GET readers for PR details, reviews, check runs, combined commit statuses, active branch rules, classic branch protection and PR-filtered code-scanning alerts. It validates and paginates responses, maps rate limits and access failures to safe errors, and exposes no write method.
- `src/pull-request-evidence.mjs` combines those REST reads with review-thread counts for the exact current PR head. It strips PR bodies, review bodies and alert details from its returned evidence; normalizes only the fields used by the deterministic classifier; checks required review counts and status contexts; and fails closed for unsupported rules or incomplete sources.
- `src/github-rate-limit.mjs` wraps the queue, REST, GraphQL and GitHub Contents calls with one per-command rate-limit circuit breaker. It honours primary/secondary rate-limit reset/retry times, detects GraphQL `rateLimit.remaining/resetAt`, pauses further requests and returns a safe retry time without exposing raw error details.


## Current repository portfolio

The connected GitHub inventory was checked on 28 November 2026 and contains **29 Brightdesk repositories** across public and private visibility: Brightdesk-suite, the ten approved customer products, Brightdesk-AI, and 16 shared/support engineering repositories. This is the current inventory count, not a permanent product count. The customer product set remains exactly ten: Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do, and Workspace. Brightdesk-AI and engineering repositories are not customer products.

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
node bin/brightdesk-dev.mjs packages --json
~~~

To inspect another project:

~~~sh
node /path/to/Brightdesk-Developer-Tools/bin/brightdesk-dev.mjs doctor --root /path/to/project
node /path/to/Brightdesk-Developer-Tools/bin/brightdesk-dev.mjs doctor --root /path/to/project --json
~~~

The JSON doctor report includes the inspected path, operating system, actual and required Node.js versions, each individual check result and an overall pass/fail value.\n\n`brightdesk-dev auth-check` verifies the authenticated GitHub CLI identity and read access to every repository in the checked-in `conz20` allowlist. It uses only GitHub API GET requests, prints no token or raw CLI diagnostics, and reports inaccessible or rate-limited repositories without treating them as empty.

### Portfolio package inventory

Run `brightdesk-dev packages` from this repository after the GitHub CLI (`gh`) is installed and authenticated as an owner with read access to the approved Brightdesk repositories.

- Reads only the current `main` branch of repositories in `config/repository-allowlist.json`. It does not search or inspect unrelated repositories.
- Uses GitHub API GET requests only. It does not clone repositories, run their scripts, change files, or install packages.
- Finds NPM `package.json` / `package-lock.json` / `npm-shrinkwrap.json` files and Rust `Cargo.toml` / `Cargo.lock` files, including nested product workspaces.
- Reports direct dependencies separately from resolved/locked packages, including which repositories declare or resolve each package and the versions found.
- Shows each dependency's repository, manifest path, dependency type, declared range and locked version. Internal `@brightdesk/*` workspace links are listed separately from third-party packages.
- Checks each declared Node.js engine pin against the exact portfolio target `24.22.3` and flags mismatches for review.
- Detects pnpm/yarn lockfiles but this version does not resolve their package trees. A repo with an unsupported lockfile, a manifest that declares dependencies but has no supported lockfile, an incomplete tree, or an inaccessible file is reported as needing review or unavailable; a package manifest with no dependencies does not require a lockfile and is not treated as a dependency gap.
- The output is a manifest and lockfile inventory, not proof that a package is imported in source code, that a build succeeds, or that a version is the latest available. Use product CI and a separate import/build review before changing dependencies.
- Repeated dependencies across independently installed products are expected when each product needs its own complete, locked installer dependency tree. The report helps compare them; it does not automatically remove or centralise them.

Use `--json` for machine-readable results or the default Markdown output for a readable report. A non-zero exit code indicates that at least one repository needs review or could not be fully inspected.

### Disposable local pull-request cache

- `brightdesk-dev prs --cache` fetches the live allowlisted PR queue and saves it locally only when the complete portfolio refresh succeeds.
- `brightdesk-dev prs --cached` reads the saved queue without contacting GitHub. Entries older than five minutes are labelled **STALE** and are never presented as current GitHub state.
- `brightdesk-dev prs --clear-cache` removes only the queue cache file. It does not delete the cache directory or touch GitHub history.
- The cache contains only validated repository identifiers, PR numbers and URLs, head SHAs, branch names, draft state, author and timestamps. It excludes titles, descriptions, comments, diffs, CI logs and credentials.
- Cache files are created with owner-only permissions where the operating system supports POSIX mode bits. Symbolic-link cache paths are rejected. The cache is disposable; GitHub remains the durable history store.
- Cache reads open the file with `O_NOFOLLOW` where supported and compare the opened file's device, inode, type and size with the earlier metadata check before parsing. A regression test simulates a symlink swap between those steps.
- An incomplete queue is never saved. A corrupt cache is reported as invalid instead of being treated as an empty portfolio.


## Pull-request review dashboard

**Status: partial foundation implemented; dashboard integration remains in development.** Use the pull-request review concepts in Storytold's Craft PR Review as a reference, but build a Brightdesk-owned implementation. This belongs in Brightdesk-Developer-Tools. Do not create a separate repository, customer product, runtime dependency or duplicate AI control plane for it.

The open-PR queue, detailed PR evidence reader, GraphQL thread counter, deterministic evaluator, safe refresh coordinator, GitHub history read/write store, history viewer and shared rate-limit circuit breaker are implemented. `brightdesk-dev prs` remains read-only; `brightdesk-dev prs --history` reads saved snapshots from private GitHub storage; `brightdesk-dev prs --refresh-history` is the separate explicit command to inspect PR evidence and write validated metadata snapshots to the private `dashboard-history` branch. Both history paths are covered by tests, but live authenticated `gh` reads/writes have not yet been performed. No live PR history records have been saved. The disposable local queue cache is implemented and tested. Remaining work is the accessible local portfolio/repository/detail interface and live/cross-platform authentication smoke tests.

The dashboard is a local, operator-only engineering tool for reviewing Brightdesk pull requests across the current owner-approved repository inventory. It must support the Suite, exactly ten customer-product repositories, Brightdesk-AI and the approved shared engineering repositories. Read the current allowlisted inventory rather than hard-coding a permanent repository count. Do not inspect unrelated repositories unless the owner explicitly adds them.

### Required views and information

- A portfolio-wide queue of open pull requests, grouped and filterable by repository, age, author, draft state, review state, CI state and attention needed.
- A repository view showing each open pull request and its current head commit.
- A pull-request detail view showing the description, changed-file summary, checks, reviews, review decision, unresolved conversations, merge-conflict state and available security findings.
- Clear indicators for stale approvals, requested changes, unresolved critical/high findings, failing checks, conflicts, checks still running, checks not run, cancelled checks and skipped checks.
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

## Latest exact-head verification — 14 November 2026

- The Developer Tools foundation PR #1 has been merged to `main` at `619f1c9e6ef8d6df32e3e71d6e3b349a8de9c8b9`; post-merge quality run [43541890581](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43541890581) passed.
- The auth-check implementation and workflow-policy commit `046a4f5614640a2c7d898ee4580f94805af64bc9` passed quality run [43543190985](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543190985): **186 tests passed, 0 failed, 0 skipped** on Node.js 24.22.2, plus syntax and JSON doctor-output verification.
- Owner-only live GitHub CLI smoke run [43543191000](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/43543191000) reported identity `conz20`, **27 readable repositories, 0 inaccessible**. It performs only GET requests and does not read or print credentials.
- The branch has documentation-only commits after the tested implementation; no runtime code changed after the passing quality and smoke checks.
- Remaining acceptance: accessible local portfolio/repository/detail dashboard UI, live PR queue and history read/write, and Windows/Linux acceptance. The CLI auth check does not replace those checks.
- Keep PR #4 open and draft until owner review. No monitored repository has been written to, and no branch settings, credentials, visibility or releases were changed.