# Brightdesk Developer Tools — contributor instructions

## Repository purpose and Brightdesk boundaries

This repository contains internal engineering tools for Brightdesk: diagnostics, safe development utilities, repository inventory and review support. It is not a customer product and must not become a customer runtime dependency.

The customer portfolio contains exactly ten products: Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace. Brightdesk Office Suite is the shared desktop suite, not an additional product. Brightdesk-AI is private engineering tooling, not product eleven. Do not add Outlook, OneDrive, Teams or other unapproved products.

Use the checked-in config/repository-allowlist.json as the authoritative repository scope for portfolio-aware tools. It includes public and private repositories. Do not hard-code a permanent portfolio count, silently omit inaccessible repositories, or inspect unrelated repositories. Report inaccessible, rate-limited, missing and incomplete evidence separately from a confirmed empty result.

## Approved toolchains

Use the latest official stable, non-prerelease release for each supported toolchain. The checked and approved baselines as of 31 December 2026 are:
- Node.js 26.15.1 LTS
- Rust 1.101.0
- Electron 45.8.3 (bundled Node.js 24.24.0)
- electron-builder 26.18.1
- Python 3.15.3
- Ruby 4.1.0
- Swift 6.4.4
- PowerShell 7.7.1 (stable)
- CMake 4.5.1
- C/C++/Objective-C compilers: use and record the actual compiler supplied by the relevant native OS runner; do not force one cross-platform compiler pin.

Alpha, Beta, Release Candidate, Nightly and other prerelease builds are not stable production targets. Before each toolchain update, verify the latest official stable release for that tool and refresh every aligned manifest, lockfile, runtime selector, script, test, audit target, workflow and document together. Do not retain an older pin merely because it was approved in an earlier update. Keep the exact versions aligned across all affected files. Use `config/toolchain-standards.json` as the canonical version/source record and update tests, scripts, audit rules and CI from that record. Electron 45.8.3 embeds Node.js 24.24.0; that bundled runtime is distinct from the Node.js 26.15.1 development runtime. Require Python, Ruby, Swift and PowerShell version selectors only in repositories that actually contain the corresponding source or manifests. Require Electron and electron-builder only in projects that use them, Rust pins in Cargo projects or source-only Rust components, and CMake/compiler evidence only where native source requires it.

Do not downgrade, use older versions as workarounds, or change the current stable pins without owner approval. Check the latest accepted repository state and its documentation before changing code. Do not copy older code or API guidance into the current implementation without checking compatibility.

## Product, privacy and service boundaries

Brightdesk is free forever. Do not introduce subscriptions, trials, paid tiers, billing, customer accounts, sign-in, passwords, customer profiles, licence servers or activation systems.

Do not add telemetry, analytics, advertising, crash reporting, remote AI processing of customer content, customer document/text uploads, hosted collaboration, cloud storage or cloud synchronisation. Do not introduce paid hosting, paid runners or an unapproved third-party service.

Customer-product internet access remains restricted to official Brightdesk updates and Brightdesk-controlled language-resource discovery, download and update. Offline dictionaries remain the primary language-resource source. Do not add runtime third-party dictionary downloads.

## Brand, fonts and third-party assets

Brightdesk names, code, interfaces, logos, icons, fonts and artwork must be original or properly licensed for the intended use. Microsoft is a product/workflow reference only; do not copy its branding, code or assets. Adobe may be used as a capability reference only; never install, bundle, depend on, integrate with or require an Adobe application or service.

Never assume that a font or image is redistributable because it is free to download. Record the original source, SPDX licence, SHA-256 and explicit redistribution/embedding permissions. Respect reserved font names and upstream notices. Do not overwrite distinct typefaces or styles with near-duplicates.

## Safe engineering and GitHub access

- Work on a dedicated feature branch and use a pull request. Do not commit routine changes directly to main.
- Keep repository reads within the owner-approved allowlist. Treat repository paths, branch names, archives, filenames, environment variables and remote responses as untrusted input.
- Use fixed API endpoints, validated paths, minimal permissions, pagination and rate-limit backoff. Do not place credentials in source files, generated reports, caches, logs or test fixtures.
- Do not execute code, scripts, links or commands taken from pull-request content. Do not check out or run untrusted pull-request code as part of review.
- Keep automated diagnostics read-only against monitored repositories. Any approved write path must be narrowly scoped, explicitly documented and tested. An application path allowlist is not a GitHub credential permission boundary.
- No tool may approve, merge, close, label, edit or publish another repository's pull requests unless a separately approved task explicitly requires that action.
- Protect private source, customer information, personal data, signing keys, tokens and unreleased security details. Use synthetic examples in tests.
- Add or update regression tests for behaviour changes. Run the relevant tests and verify the exact current commit; do not weaken tests to make them pass.
- Keep implementation, tests, CI and documentation aligned. Do not claim a build, integration, release, platform or repository audit passed without exact evidence from the relevant commit and environment.
- Do not change repository visibility, collaborators, branch rules, secrets, billing or production settings without explicit owner approval.
- Do not publish packages, release artifacts or deploy production as an incidental side effect of a quality check.

## Platform and release claims

Brightdesk customer applications are desktop software for Windows, macOS and Linux. A workflow label or OS detection result is not proof of a successful native build. Report exact platform-run evidence separately. Do not claim installer, uninstaller, signing, update or release lifecycle verification unless it was actually performed on the relevant artifact and platform.

## Completion standard

A task is complete only when its scope, changed files, tests, limitations and remaining risks are recorded. Keep the change small enough to review. Leave unresolved or inaccessible work explicitly marked as pending rather than treating it as complete.
