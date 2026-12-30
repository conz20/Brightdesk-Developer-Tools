# More — Brightdesk Developer Tools

This page is the central index for supporting documentation and repository resources. The links below also provide direct access to the main repository documents, including the separate MIT License and Licensing guide.

**Main documentation:** [README](README.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Contributing](CONTRIBUTING.md) · [MIT License](LICENSE) · [Licensing](LICENSING.md) · [Security](SECURITY.md)

## Accessibility

- [Accessibility statement](ACCESSIBILITY.md) — the GitHub-recognised repository accessibility page, including scope, current implementation, known limitations and how to report a barrier.
- [Accessibility policy and verification status](docs/policies/ACCESSIBILITY.md) — expectations, current evidence, known limitations and manual testing still required.
- [egui accessibility guide](docs/research/EGUI_ACCESSIBILITY.md) — AccessKit, accessible names, automated tests and screen-reader acceptance.
- [Native egui integration guide](docs/EGUI_INTEGRATION.md) — how the desktop window invokes the existing Developer Tools CLI and displays results.
- [Native egui application guide](experiments/egui/README.md) — launch instructions, the 12 connected read-only panels and data boundaries.
- [egui desktop acceptance record](docs/testing/EGUI_DESKTOP_ACCEPTANCE.md) — manual launch and interaction checks for Windows, macOS and Linux.
- [egui screen-reader acceptance record](docs/testing/EGUI_SCREEN_READER_ACCEPTANCE.md) — manual NVDA/Narrator, VoiceOver and Orca checks.

Automated accessibility tests do not replace manual checks with real assistive technologies. The policy records what has and has not been verified.

## Documentation and help

- [Documentation home](docs/README.md) — index of the technical guides and source areas.
- [Command reference](docs/COMMAND_REFERENCE.md) — CLI installation, commands, options and examples.
- [Support and help](SUPPORT.md) — finding help and reporting non-sensitive problems.
- [Issue triage guide](docs/ISSUE_TRIAGE.md) — read-only issue listing, prioritisation and duplicate suggestions.
- [Repository instructions](AGENTS.md) — engineering rules, approved scope, safety boundaries and completion requirements.

## Development and engineering guides

- [Package audit guide](docs/PACKAGE_AUDIT.md) — dependency declarations, lockfiles, package inventory and audit limits.
- [Toolchain audit guide](docs/TOOLCHAIN_AUDIT.md) — approved toolchain standards, read-only checks and result meanings.
- [Language strategy](docs/language-strategy.md) — language inventory and guidance across the approved Brightdesk repository scope.
- [Source code](src/) — implementation modules.
- [Command-line entry points](bin/) — executable developer-tool commands.
- [Configuration](config/) — repository allowlist and canonical toolchain standards.
- [Regression tests](test/) — automated tests and fixtures.
- [GitHub Actions workflows](.github/workflows/) — repository CI and automation definitions.

## Licensing, dependencies and third-party materials

The main navigation keeps the legal documents separate:

- [MIT License](LICENSE) contains the complete MIT licence text for original repository materials.
- [Licensing guide](LICENSING.md) explains the repository's licensing approach and the treatment of separately licensed third-party materials.

For related technical checks and research, see:

- [Package audit guide](docs/PACKAGE_AUDIT.md) for dependency and lockfile inventory.
- [egui evaluation](docs/research/EGUI_EVALUATION.md) for the reviewed framework, dependency and font-licensing considerations.

Third-party software, fonts, images, icons and other materials must keep their own required notices and comply with their applicable terms. A dependency or asset must not be treated as approved for redistribution solely because it is publicly available.

## Research and experiments

- [egui evaluation](docs/research/EGUI_EVALUATION.md) — research, suitability, compatibility, placement and licensing considerations.
- [egui accessibility research](docs/research/EGUI_ACCESSIBILITY.md) — implementation details and platform acceptance requirements.
- [Native egui integration guide](docs/EGUI_INTEGRATION.md) — the GUI-to-CLI bridge and reusable tool catalogue.
- [egui dependency and font licence review](docs/research/EGUI_LICENSE_REVIEW.md) — exact locked dependency expressions, bundled font inputs and distribution notice requirements.
- [egui desktop acceptance](docs/testing/EGUI_DESKTOP_ACCEPTANCE.md) — native desktop launch/interaction record.
- [egui screen-reader acceptance](docs/testing/EGUI_SCREEN_READER_ACCEPTANCE.md) — manual platform acceptance record.
- [egui experiment README](experiments/egui/README.md) — how to run the native CLI-connected window and its current limitations.

The egui work is an internal engineering interface in this repository. It is not a customer product, is not part of the Brightdesk Suite and is not approved for customer distribution.

## Suggestions, problem reports and contributions

- [Bug report template](.github/ISSUE_TEMPLATE/bug_report.yml) — report a reproducible, non-sensitive problem.
- [Feature request template](.github/ISSUE_TEMPLATE/feature_request.yml) — suggest a focused improvement.
- [Contributing guide](CONTRIBUTING.md) — contribution workflow, checks and pull-request expectations.
- [Open repository issues](https://github.com/conz20/Brightdesk-Developer-Tools/issues) — view reported work and discussions.

Do not put credentials, private repository content, customer files or confidential security details in public issues. Follow [Security](SECURITY.md) for vulnerability reporting.

## Repository activity

- [Source tree](https://github.com/conz20/Brightdesk-Developer-Tools/tree/main) — browse repository files.
- [Commits](https://github.com/conz20/Brightdesk-Developer-Tools/commits/main) — inspect the main-branch history.
- [Pull requests](https://github.com/conz20/Brightdesk-Developer-Tools/pulls) — review proposed changes.
- [GitHub Actions](https://github.com/conz20/Brightdesk-Developer-Tools/actions) — view workflow runs.
- [Releases](https://github.com/conz20/Brightdesk-Developer-Tools/releases) — view published releases, if any.

## README section shortcuts

Use these links to jump directly to important areas of the main README:

- [Start here](README.md#start-here)
- [Documentation](README.md#documentation)
- [Repository purpose and scope](README.md#repository-purpose-and-scope)
- [Supported platforms](README.md#supported-platforms)
- [Contribution and completion standard](README.md#contribution-and-completion-standard)
- [Approved toolchain alignment](README.md#approved-toolchain-alignment-7-december-2026)
- [Portfolio inventory tools](README.md#portfolio-inventory-tools)
- [Implemented foundation](README.md#implemented-foundation)
- [Current repository portfolio](README.md#current-repository-portfolio)
- [Commands](README.md#commands)
- [Pull-request review dashboard](README.md#pull-request-review-dashboard)
- [Safety and limits](README.md#safety-and-limits)
- [Next acceptance gates](README.md#next-acceptance-gates)
- [Read-only GitHub issue triage](README.md#read-only-github-issue-triage)
- [egui evaluation](README.md#egui-evaluation)
- [Install and verify](README.md#install-and-verify)
- [Command guide](README.md#command-guide)
- [Package audit](README.md#package-audit)
- [Toolchain audit](README.md#toolchain-audit)
- [Language strategy](README.md#language-strategy)
- [egui experiment and accessibility](README.md#egui-experiment-and-accessibility)
- [Accessibility statement](README.md#accessibility-statement)
- [Policies and project boundaries](README.md#policies-and-project-boundaries)
- [README maintenance](README.md#readme-maintenance)

## Audit history and dated checkpoints

These links take you to the dated verification history in the main README. Historical runs are not current verification of today's code:

- [Portfolio and allowlist refresh](README.md#portfolio-and-allowlist-refresh-2-december-2026)
- [Historical exact-head verification](README.md#historical-exact-head-verification-14-november-2026)
- [Live portfolio audit checkpoint](README.md#live-portfolio-audit-checkpoint-7-december-2026)
- [Superseding exact-head cross-platform result](README.md#superseding-exact-head-cross-platform-result-7-december-2026)
- [Final exact-head validation and portfolio result](README.md#final-exact-head-validation-and-portfolio-result-7-december-2026)
- [Latest live audit](README.md#latest-live-audit-8-december-2026)
- [Latest synced PR #19 audit and validation](README.md#latest-synced-pr-19-audit-and-validation-8-december-2026)
- [Latest repository checkpoint](README.md#latest-repository-checkpoint-12-december-2026)

---

[Back to the main README](README.md).
