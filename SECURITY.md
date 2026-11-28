# Bright Desk Security Policy

## Reporting a vulnerability

- **Public repositories:** Use the repository's **Security → Report a vulnerability** option only when GitHub private vulnerability reporting is enabled.
- If that private reporting option is unavailable, do not publish exploit details in a public issue, pull request, discussion, or commit. Request a private reporting route without including technical details.
- **Private repositories:** Keep reports within the repository's existing owner-approved private channel. Do not copy source code, credentials, customer content, or private build output to an external service.
- Use a minimal synthetic example. Never attach real customer files, personal information, authentication tokens, passwords, signing keys, recovery codes, private logs, recordings, transcripts, or other sensitive data.

## Scope

This policy covers source code, dependencies, build and release workflows, installers, update/download paths, local data handling, and repository configuration.

Bright Desk software is intended to remain local-first. Security changes must not silently introduce telemetry, advertising, cloud synchronisation, remote AI processing, or customer-content uploads.

## Response and handling

- Treat reports as confidential and share details only with people explicitly approved by Bright Desk.
- Preserve the minimum non-sensitive evidence needed to investigate and reproduce the issue.
- Revoke or rotate any credential that may have been exposed.
- Record the affected component, fix, and verification without retaining unnecessary sensitive material.
- Do not claim that a vulnerability-reporting feature is enabled unless its GitHub setting has been checked.

## Repository access

A report, issue, pull request, fork, or contribution does not grant repository access. Collaboration permissions remain repository-specific and require explicit Bright Desk owner approval.


## Pull-request dashboard access and privacy controls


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


## Tool behaviour and limits


- The doctor is read-only. It reads local metadata only.
- It does not run `npm install`, tests, Cargo, shell scripts or other project commands.
- It does not access GitHub, remote URLs, credentials, environment secrets or private logs.
- It does not prove a project builds, its tests pass, its installers work or its features are implemented.
- Platform detection identifies the current operating system; it does not certify native builds on that platform.
- Missing Node.js metadata or unsupported package managers are reported as warnings or failures rather than guessed.
- It is an initial diagnostics command, not a complete SDK, template system, updater or autonomous repair tool.
