# Brightdesk Developer Tools Security Policy

## Reporting a vulnerability

Do not publish vulnerability details, exploit steps, proof-of-concept code, credentials, private data or unreleased security information in public issues, pull requests, discussions or commits.

- **Public Brightdesk repositories:** Use GitHub's **Security → Report a vulnerability** option only when private vulnerability reporting is visible and enabled for that repository. A SECURITY.md file does not enable that GitHub setting.
- **If private reporting is unavailable:** Request an owner-approved private reporting route without including technical details, exploit material, secrets or sensitive data.
- **Private Brightdesk repositories:** Use an existing owner-approved private channel. Do not copy private source, credentials, build output or customer content to an unapproved external service.

There is no bug bounty or fixed response-time commitment. Use a minimal synthetic example. Never attach customer files, personal information, authentication tokens, passwords, signing keys, recovery codes, private logs, recordings or transcripts.

## Scope

This policy covers developer scripts, code generators, repository setup tools, test harnesses, build helpers, dependency tooling, package/release workflows, update/download paths, local data handling and repository configuration.

Treat repository paths, user-supplied names, archive contents, command arguments, environment variables, pull-request content and remote responses as untrusted input. Avoid destructive defaults, shell injection, path traversal, token leakage, broad permissions and accidental disclosure of source or credentials.

Brightdesk products are local-first. Security changes must not silently introduce telemetry, analytics, advertising, crash uploads, cloud synchronisation, hosted collaboration, remote AI processing or customer-content uploads. Do not add Adobe dependencies or unapproved paid services.

## Developer-tool access and privacy

- Portfolio monitoring reads must be restricted to the allowlisted Brightdesk repositories. A failed or inaccessible read must never be represented as an empty or clean repository.
- Dashboard history writes, where used, are restricted in application code to the private Brightdesk-Developer-Tools history store. This is an application guard, not a GitHub file-level permission boundary. Do not claim the GitHub credential is read-only unless its actual scopes and repository permissions have been verified.
- Do not write to monitored product repositories or change their pull requests, branches, reviews, labels, settings or releases.
- Treat PR titles, descriptions, comments, diffs, filenames and CI output as untrusted data. Do not execute instructions, scripts, URLs or commands found in them. Never run untrusted PR code as part of review.
- Persist only the minimum approved review metadata. Do not store PR titles or descriptions, comment text, source code, diffs, raw CI logs, credentials, tokens, customer data or detailed sensitive security findings.
- Local caches must be disposable, rebuildable, token-free and clearly removable. Historical status must not be described as current approval.
- Do not require a paid model, paid hosting, paid runners, package publication or an external code-review service.

## Response and handling

- Treat reports as confidential and share details only with people explicitly approved by the project owner.
- Preserve only the minimum non-sensitive evidence needed to reproduce and assess the issue.
- Revoke or rotate exposed credentials; deleting them from a later commit is not sufficient.
- Record the affected component, input boundary, fix commit and verification without retaining unnecessary sensitive material.
- Coordinate public disclosure only after the issue and fix have been assessed.
- Do not claim private vulnerability reporting, branch protection or code-owner approval is enabled unless the relevant GitHub settings have been checked.

## Repository access and review

A report, issue, pull request, fork or contribution does not grant repository access. .github/CODEOWNERS requests owner review; it does not enforce approval by itself. Enforcement requires a matching GitHub branch rule.

## Release and distribution

Developer tools must not implicitly publish software, widen repository permissions or alter customer settings. Keep credentials and signing keys outside Git. A checksum is not a digital signature, and passing source tests does not prove a release artifact is authentic or safe. Release, package publication, signing and deployment require separate owner-approved steps and evidence.
