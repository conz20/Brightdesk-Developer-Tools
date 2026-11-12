# Brightdesk Developer Tools

Local developer diagnostics and utilities for Brightdesk repositories.

> **Status:** Initial read-only project doctor implemented with seven regression tests. The doctor does not install dependencies, execute project scripts, modify files or access the network. Exact Node.js 24.22.2 CI verification is pending.

## Implemented foundation

- `brightdesk-dev doctor` inspects project metadata without changing the inspected repository.
- Reports supported operating system, README presence, package.json validity, exact Node.js engine pins and current runtime, supported dependency lockfiles, package test-script presence, Rust lockfile/toolchain pins and GitHub Actions workflow presence.
- Supports human-readable output and structured JSON output for automation.
- Detects malformed manifests, missing required lockfiles, conflicting npm/pnpm/yarn lockfiles and missing Rust toolchain pins when a Cargo project is present.
- `test/doctor.test.mjs` contains seven regression tests for valid projects, Node version mismatch, missing metadata, malformed package JSON, lockfile conflicts, Rust checks and read-only behavior.
- `.github/workflows/quality.yml` uses pinned third-party actions and Node.js 24.22.2.

## Commands

From the repository root:

~~~sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
npm run doctor
~~~

To inspect another project:

~~~sh
node /path/to/Brightdesk-Developer-Tools/bin/brightdesk-dev.mjs doctor --root /path/to/project
node /path/to/Brightdesk-Developer-Tools/bin/brightdesk-dev.mjs doctor --root /path/to/project --json
~~~

The JSON report includes the inspected path, operating system, actual and required Node.js versions, each individual check result and an overall pass/fail value.

## Planned pull-request review dashboard

**Status: required developer-tooling feature; not yet implemented.** Use the pull-request review concepts in Storytold's Craft PR Review as a reference, but build a Brightdesk-owned implementation. This belongs in Brightdesk-Developer-Tools. Do not create a separate repository, customer product, runtime dependency or duplicate AI control plane for it.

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

- GitHub access is read-only. The dashboard must not create branches or pull requests, push commits, submit reviews, add labels, edit or close pull requests, merge changes, publish releases or change repository settings.
- Use an explicitly approved Brightdesk repository allowlist and the narrowest available read-only GitHub App or existing `gh` CLI authentication. Use short-lived credentials where supported. Never introduce a broad personal access token, expose tokens in logs or create a general-purpose credential manager.
- Treat pull-request titles, descriptions, comments, diffs, filenames and CI output as untrusted data. Never execute instructions, scripts, links or commands found in pull-request content. Never check out or run untrusted pull-request code as part of review.
- **Persist approved dashboard history in GitHub.** Use the private `conz20/Brightdesk-Developer-Tools` repository as the durable, shared storage location so saved history remains available across the owner's computers and development environments. Store versioned, structured records under a dedicated dashboard-data path; keep the format documented and migration-safe.
- Persist only the minimum review metadata needed for useful history: allowlisted repository identifier, pull-request number and GitHub URL, observed head SHA, observation timestamp, deterministic status, review/check state summaries and relevant counts. Do not persist pull-request titles or descriptions, comments, source code, diffs, raw CI logs, credentials, tokens, customer data or detailed sensitive security findings.
- Separate permissions by repository: read-only access to monitored repositories and write access only to the private Brightdesk-Developer-Tools storage repository. GitHub repository tokens do not enforce individual file-path permissions, so the initial same-repository design must enforce an exact dashboard-data path allowlist in code and tests; document clearly that this is an application guard, not a GitHub authorization boundary. Never write to monitored repositories or change their pull requests, branches, reviews, labels, settings or releases. Reassess a separate private data repository only if stronger credential isolation becomes necessary.
- Use append-only or otherwise auditable snapshots with bounded, documented retention and safe handling of duplicate/retried writes. Do not create a commit for every unchanged refresh. Preserve source URLs and timestamps so historical records can be traced to GitHub evidence; clearly mark historical snapshots as historical, not current approval.
- Keep a local cache only as a disposable performance aid. It must be rebuildable from GitHub records, contain no authentication tokens, and have a clear local-clear action. GitHub is the durable source for saved dashboard history; local cache is not the sole copy.
- No third-party uploads, telemetry, analytics, crash uploads, external cloud sync or customer-data access. The private Brightdesk GitHub repository is the only approved remote persistence location for dashboard history.
- Do not require Claude, a paid model API, CodeRabbit, a subscription, paid hosting or paid runners. Any future AI-assisted explanation must be optional, explicitly invoked, governed by Brightdesk-AI's approved privacy/provider rules, and unable to change deterministic review status or take repository actions.
- Respect GitHub API rate limits with incremental refresh, conditional requests, caching, configurable polling and backoff. Do not repeatedly fetch unchanged diffs or exhaust the account's shared API budget.
- Store no authentication tokens in the cache. Provide a clear way to inspect and remove local cached review data.

### Implementation and acceptance

1. Define the read-only GitHub data contract and current Brightdesk repository allowlist integration.
2. Implement deterministic status classification using the latest pull-request head SHA, current GitHub review decision, unresolved review conversations, mergeability and check-run conclusions.
3. Add tests for stale approvals, changed heads, requested changes, unresolved conversations, conflicts, pending checks, cancelled/skipped checks, missing checks, API errors and incomplete or inaccessible repository results.
4. Add a local portfolio queue, repository view and pull-request detail view with accessible keyboard navigation and clear status explanations.
5. Add rate-limit-aware refresh and a local cache with bounded retention and safe clearing.
6. Verify that the tool cannot perform GitHub write operations and never executes pull-request content.
7. Verify operation on Windows, macOS and Linux using the repository's approved toolchains and no-cost local/self-hosted infrastructure.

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
