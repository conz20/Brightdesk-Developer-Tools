# Accessibility

## Our commitment

Brightdesk Developer Tools should be usable by people with different access needs. We aim to make its documentation, command-line tools, locally generated reports and internal desktop experiment clear and understandable with keyboards and assistive technology.

We record limitations honestly. Automated checks are useful evidence, but they do not replace testing with the assistive technologies people use.

## Scope

This statement covers this internal engineering repository only. It does not certify Brightdesk Suite or any of the ten customer products. Each customer product requires its own accessibility work and verification.

## Current implementation

- Documentation uses headings and descriptive links to make information easier to navigate.
- Command-line tools provide readable text output and structured output modes where supported.
- The isolated egui experiment enables AccessKit and includes automated checks for accessible widget names and basic control interactions.

The egui application is an engineering experiment, not a customer product or a finished accessible application.

## Known limitations and verification

Manual screen-reader acceptance for the egui experiment has not been completed. The outstanding checks are recorded for:

- Windows: NVDA and Windows Narrator
- macOS: VoiceOver
- Linux: Orca

The manual checks need to cover the window title, control names and roles, focus order, text editing, state and value announcements, and keyboard activation.

No WCAG conformance, complete screen-reader support or universal platform accessibility is claimed. The detailed evidence, acceptance requirements and known limitations are maintained in the [Accessibility policy](docs/policies/ACCESSIBILITY.md) and [egui accessibility guide](docs/research/EGUI_ACCESSIBILITY.md).

## Report an accessibility barrier

For a non-sensitive accessibility problem in this repository, open a [bug report](https://github.com/conz20/Brightdesk-Developer-Tools/issues/new?template=bug_report.yml). Include the affected page or control, operating system, relevant assistive technology and steps to reproduce the problem.

Do not include passwords, access tokens, private source, customer files, personal information or sensitive security details in a public issue. Use the process in [SECURITY.md](SECURITY.md) for security vulnerabilities.

## Related information

- [Accessibility policy and verification status](docs/policies/ACCESSIBILITY.md)
- [egui accessibility research](docs/research/EGUI_ACCESSIBILITY.md)
- [More documentation index](MORE.md)
