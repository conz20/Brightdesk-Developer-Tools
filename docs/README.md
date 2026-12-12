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
| Support and common questions | [Support guide](../SUPPORT.md) |

## Developer tools

| Guide | What it covers |
| --- | --- |
| [Portfolio package audit](PACKAGE_AUDIT.md) | Dependency manifests, lockfiles, package inventory and audit limits. |
| [Live toolchain audit](TOOLCHAIN_AUDIT.md) | Approved toolchain standards, read-only checks and result meanings. |
| [Issue triage](ISSUE_TRIAGE.md) | Read-only issue listing, ranking and duplicate suggestions. |
| [Language strategy](language-strategy.md) | Language inventory and portfolio guidance. |
| [egui evaluation](research/EGUI_EVALUATION.md) | Suitability, architecture, compatibility, licensing and placement decision. |
| [Native egui integration](EGUI_INTEGRATION.md) | How the native GUI calls the existing CLI, tool catalogue and safe extension points. |
| [egui application](../experiments/egui/README.md) | Native Developer Tools interface, connected CLI panels and data boundaries. |
| [egui accessibility](research/EGUI_ACCESSIBILITY.md) | AccessKit, accessible names, automated checks and manual screen-reader gates. |
| [egui licence review](research/EGUI_LICENSE_REVIEW.md) | Locked dependency metadata, bundled font inputs and distribution notice gates. |
| [egui desktop acceptance](testing/EGUI_DESKTOP_ACCEPTANCE.md) | Manual Windows, macOS and Linux launch/interaction record. |
| [egui screen-reader acceptance](testing/EGUI_SCREEN_READER_ACCEPTANCE.md) | Manual Windows NVDA/Narrator, macOS VoiceOver and Linux Orca record. |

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
| Native UI launcher | [src/egui-launch.mjs](../src/egui-launch.mjs) |
| Native UI bridge and application | [egui experiment](../experiments/egui/) |

## Repository navigation

The GitHub repository's top-level tabs (such as Code, Issues, Pull requests,
Actions and Security) are controlled by GitHub and repository settings. This
documentation page provides additional destinations within the repository;
it does not create or rename GitHub's top-level tabs.
