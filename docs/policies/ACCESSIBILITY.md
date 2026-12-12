# Accessibility

This page describes accessibility expectations and the current accessibility evidence for Brightdesk Developer Tools.

## Scope

Brightdesk Developer Tools is an internal engineering repository. This statement covers its documentation, command-line utilities, locally generated reports and the isolated egui experiment in `experiments/egui/`.

It does not certify the Brightdesk Suite or any of the ten customer products. Each customer product needs its own accessibility review and release evidence.

## Accessibility expectations

Changes to user-facing documentation or interfaces in this repository should:

- Use meaningful headings, descriptive link text and clear instructions.
- Keep important information available as text; do not communicate meaning through colour alone.
- Make interactive controls identifiable by accessible names and appropriate roles.
- Support keyboard navigation and a visible focus indicator wherever interaction is provided.
- Use clear labels for input fields rather than relying only on placeholder text.
- Avoid relying on hover, colour, animation or visual position as the only way to understand or operate a control.
- Keep terminal output readable and provide a structured output mode when the command supports one.
- Record platform-specific limitations rather than claiming universal support without testing.

## Current implementation evidence

The isolated egui experiment enables eframe's AccessKit support. Its filter field is associated with a visible label, and automated UI tests check accessible names and basic control interactions.

The experiment remains a local proof of concept. Automated widget-tree tests do not establish the quality of the real screen-reader experience on every operating system.

## Verification still required

Before claiming that the egui experiment is accessible on a platform, manual checks are required with that platform's assistive technology:

| Platform | Assistive technology to check |
| --- | --- |
| Windows | NVDA and Windows Narrator |
| macOS | VoiceOver |
| Linux | Orca |

The checks should cover the window title, control names and roles, keyboard focus order, text editing, state/value announcements and keyboard activation.

**Current limitation:** the manual screen-reader checks above have not been completed. This repository does not claim WCAG conformance or full platform accessibility for the egui prototype.

See the [egui accessibility guide](../research/EGUI_ACCESSIBILITY.md) for implementation details, automated checks and the recorded verification history.

## Report an accessibility barrier

For a non-sensitive accessibility problem in this repository, open a [bug report](https://github.com/conz20/Brightdesk-Developer-Tools/issues/new?template=bug_report.yml). Include the affected page or control, operating system, relevant assistive technology and the steps needed to reproduce the problem.

Do not include passwords, access tokens, private source, customer files, personal information or sensitive security details in a public issue. Use the process in [SECURITY.md](../../SECURITY.md) for security vulnerabilities.

## Keeping this statement current

Update this page when accessibility behavior, supported platforms, automated checks or manual verification status changes. Record what was actually tested and keep outstanding checks visible.
