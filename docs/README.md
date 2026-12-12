# Brightdesk Developer Tools documentation

Welcome to the documentation home. Use this page to find the guide or
implementation area you need.

## Start here

| Area | Open |
| --- | --- |
| Overview and project status | [Repository README](../README.md) |
| Installation, checks and CLI usage | [Command reference](COMMAND_REFERENCE.md) |
| Contribution workflow | [Contributing guide](../CONTRIBUTING.md) |
| Security reporting and safe handling | [Security policy](../SECURITY.md) |
| Support and common questions | [Support guide](../SUPPORT.md) |
| Copyright and usage permissions | [Brightdesk licence notice](../LICENSE) |
| Collaboration expectations | [Code of Conduct](../CODE_OF_CONDUCT.md) |

## Developer tools

| Guide | What it covers |
| --- | --- |
| [Portfolio package audit](PACKAGE_AUDIT.md) | Dependency manifests, lockfiles, package inventory and audit limits. |
| [Live toolchain audit](TOOLCHAIN_AUDIT.md) | Approved toolchain standards, read-only checks and result meanings. |
| [Issue triage](ISSUE_TRIAGE.md) | Read-only issue listing, ranking and duplicate suggestions. |
| [Language strategy](language-strategy.md) | Language inventory and portfolio guidance. |
| [egui evaluation](research/EGUI_EVALUATION.md) | Suitability, architecture, compatibility, licensing and placement decision. |
| [egui accessibility](research/EGUI_ACCESSIBILITY.md) | AccessKit, accessible names, automated checks and manual screen-reader gates. |
| [Native egui integration](EGUI_INTEGRATION.md) | Architecture, reusable tool catalogue, launch instructions and safe extension points. |
| [egui application](../experiments/egui/README.md) | Native Developer Tools interface, connected CLI panels and data/accessibility boundaries. |
| [egui dependency and font licence review](research/EGUI_LICENSE_REVIEW.md) | Locked dependency licence metadata, embedded font inputs and distribution notice gates. |
| [egui desktop acceptance](testing/EGUI_DESKTOP_ACCEPTANCE.md) | Manual Windows, macOS and Linux launch/interaction record. |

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
| Native UI experiment | [egui experiment](../experiments/egui/) |

## Repository navigation

The GitHub repository's top-level tabs (such as Code, Issues, Pull requests,
Actions and Security) are controlled by GitHub and repository settings. This
documentation page provides additional destinations within the repository;
it does not create or rename GitHub's top-level tabs.
