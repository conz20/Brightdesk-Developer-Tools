# Brightdesk Developer Tools documentation

Welcome to the documentation home. Use this page to find the guide or
implementation area you need.

## Start here

| Area | Open |
| --- | --- |
| Main document navigation and overview | [Repository README](../README.md) |
| Additional documents and project resources | [More](../MORE.md) |
| Collaboration expectations | [Code of Conduct](../CODE_OF_CONDUCT.md) |
| Contribution workflow | [Contributing guide](../CONTRIBUTING.md) |
| MIT licence terms | [MIT License](../LICENSE) |
| Licensing approach and third-party notices | [Licensing guide](../LICENSING.md) |
| Accessibility statement | [Accessibility](../ACCESSIBILITY.md) |
| Security reporting and safe handling | [Security policy](../SECURITY.md) |
| Installation, checks and CLI usage | [Command reference](COMMAND_REFERENCE.md) |
| Support and help | [Support guide](../SUPPORT.md) |

## Developer tools

| Guide | What it covers |
| --- | --- |
| [Portfolio package audit](PACKAGE_AUDIT.md) | Dependency manifests, lockfiles, package inventory and audit limits. |
| [Live toolchain audit](TOOLCHAIN_AUDIT.md) | Approved toolchain standards, read-only checks and result meanings. |
| [Issue triage](ISSUE_TRIAGE.md) | Read-only issue listing, ranking and duplicate suggestions. |
| [Language strategy](language-strategy.md) | Language inventory and guidance across the portfolio. |
| [Open-source source-reuse catalogue](research/OPEN_SOURCE_REUSE_CATALOG.md) | Microsoft-published code, other reusable open-source projects, licence boundaries and source destinations for all ten Brightdesk products. |
| [Microsoft-style interface parity baseline](research/MICROSOFT_INTERFACE_PARITY_BASELINE.md) | Product-by-product Microsoft desktop reference layouts, command structures, core workflows and first-release acceptance gates for all ten Brightdesk products. |
| [Supporting repository integration map](research/SUPPORTING_REPOSITORY_INTEGRATION_MAP.md) | Roles, current evidence, relationships and first-release integration requirements for 14 supporting Brightdesk repositories. |
| [29-repository source-copy tracker](research/PORTFOLIO_SOURCE_COPY_TRACKER.md) | Full 29-repository scope, existing Microsoft source-import PRs, shared-code duplication control and next import sequence. |
| [Source integration progress (12 Dec 2026)](research/SOURCE_INTEGRATION_PROGRESS_2026-12-12.md) | Current evidence and remaining runtime blockers for the To Do Fluent UI and Planner timeline imports. |
| [Shared runtime component reconciliation](research/SHARED_RUNTIME_COMPONENT_RECONCILIATION_2026-12-12.md) | Verifies exact Common-Libs consumers and the distinction between Design System motion primitives and product motion stylesheets. |
| [egui evaluation](research/EGUI_EVALUATION.md) | Suitability, architecture, compatibility, licensing and placement decision. |
| [egui accessibility](research/EGUI_ACCESSIBILITY.md) | AccessKit, accessible names, automated tests and manual screen-reader gates. |
| [egui experiment](../experiments/egui/README.md) | Local-only prototype, build instructions and data boundaries. |

## Source map

| Area | Open |
| --- | --- |
| CLI entry point | [bin/brightdesk-dev.mjs](../bin/brightdesk-dev.mjs) |
| Main implementation modules | [src/](../src/) |
| Configuration and allowlists | [config/](../config/) |
| Regression tests | [test/](../test/) |
| Audit and inventory tools | [tools/](../tools/) |
| GitHub Actions workflows | [Workflows](../.github/workflows/) |
| Research notes | [Research](research/) |
| Native UI experiment | [egui experiment](../experiments/egui/README.md) |

## Repository navigation

The GitHub repository's top-level tabs (such as Code, Issues, Pull requests,
Actions and Security) are controlled by GitHub and repository settings. This
documentation page provides additional destinations within the repository;
it does not create or rename GitHub's top-level tabs.
