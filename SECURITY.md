# Brightdesk Security Policy

**Repository:** Brightdesk-Developer-Tools  
**Owner model:** Owner-controlled; repository access requires explicit approval for this repository and task.

## Supported versions

The Brightdesk 0.1.0 release is in preparation. Security fixes are assessed against the default `main` branch and the exact affected commit. Internal tools must record their source revision and compatible runtime/toolchain.

## Reporting a vulnerability

Do not publish vulnerability details, exploit steps, credentials, private data or unreleased security information in public issues, pull requests, discussions or commits.

- **Public repositories:** Use GitHub's **Security → Report a vulnerability** option only when it is visible and enabled. A `SECURITY.md` file alone does not enable private vulnerability reporting.
- **If private reporting is unavailable:** Request a private reporting route without technical details, exploit code, secrets or sensitive material.
- **Private repositories:** Use an owner-approved private channel. Do not copy private source, credentials or build output to an unapproved external service.

No bug bounty or fixed response-time commitment is offered. Use synthetic examples and never attach personal information, tokens, signing keys or recovery codes.

## Scope and tool safety

This policy covers developer scripts, code generators, repository setup tools, test harnesses, build helpers, release utilities, dependency tooling and generated output.

Treat repository paths, user-supplied names, archive contents, command arguments and environment variables as untrusted input. Avoid destructive defaults, broad token permissions, implicit writes to `main`, shell injection, path traversal and accidental disclosure of source or credentials. Generated changes should be reviewed through pull requests, not silently pushed to protected project branches.

## Response and handling

- Treat reports as confidential and share details only with people explicitly approved by the project owner.
- Preserve only the minimum non-sensitive evidence needed to reproduce the issue.
- Revoke or rotate exposed credentials; removing them from a later commit is not sufficient.
- Record the affected tool, input boundary, fix commit and verification.
- Coordinate public disclosure only after the issue and fix have been assessed.

## Repository access

A report, issue, pull request, fork or contribution does not grant repository access. CODEOWNERS requests review but does not enforce it unless a matching branch rule requires code-owner approval.

## Release and distribution

Developer tools must not implicitly publish software, widen repository permissions or alter customer settings. Keep credentials and signing keys outside Git. A checksum is not a digital signature, and a passing source test does not prove a published release is authentic.
