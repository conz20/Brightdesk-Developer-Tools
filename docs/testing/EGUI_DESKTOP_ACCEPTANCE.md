# Brightdesk EGUI native desktop acceptance

**Current status: NOT RUN on all three desktop operating systems.**

This record is for actual native application launch and basic interaction. A successful Cargo compile, automated widget test or temporary CI runtime-bundle smoke test does not satisfy these manual desktop checks.

## Test matrix

| Platform | Result | Date | OS version | Tested commit | Notes / issue |
| --- | --- | --- | --- | --- | --- |
| Windows | NOT RUN | — | — | — | — |
| macOS | NOT RUN | — | — | — | — |
| Linux | NOT RUN | — | — | — | — |

Use **PASS**, **FAIL** or **NOT RUN**. If a test fails, record the observed behaviour and link an issue; do not change the result to PASS until the failure is resolved and retested.

## Test setup

Use a clean checkout of the PR #32 branch after the committed `experiments/egui/Cargo.lock` is present. Confirm the selected commit and toolchains:

- Node.js 26.14.0.
- Rust 1.100.1.
- The platform-native build prerequisites recorded in the experiment guide.
- The committed EGUI dependency lockfile; do not regenerate it during the check.

From the repository root, run:

```sh
npm ci --no-audit --no-fund
node bin/brightdesk-dev.mjs gui
```

To test an optimised build, use:

```sh
node bin/brightdesk-dev.mjs gui --release
```

## Basic launch and interaction checklist

On each operating system, record each check:

1. The GUI opens as a native desktop window and shows its expected title and Brightdesk styling.
2. The window can be moved, resized, minimised and closed using normal OS window controls.
3. Navigation between the available panels works and the current panel is visibly identified.
4. Open **Accessibility preview**. The **Filter sample repositories** field accepts and clears text, then updates the six fixed local sample rows using case-insensitive name or description matching. Confirm that a no-match message appears when nothing matches. This preview uses local example records only; it does not search GitHub or filter the live Brightdesk portfolio.
5. Selecting a panel does not run a tool automatically. The selected read-only tool runs only after the operator chooses **Run this tool**.
6. While a tool is running, the window remains responsive and the operator can still move or resize it.
7. When a background tool completes, its result appears without requiring another click, key press or window event. Confirm this with the background repaint regression scenario.
8. The result panel displays readable output, handles an empty result and visibly truncates output beyond the documented 512 KiB display cap.
9. The window closes cleanly and does not leave a child Node process running.
10. Confirm that no customer documents are opened, modified or uploaded. GitHub-backed panels should use only the existing Brightdesk allowlist and read-only access path, and only when explicitly run.

## Accessibility checks during launch testing

This is not a substitute for the dedicated [screen-reader acceptance record](EGUI_SCREEN_READER_ACCEPTANCE.md). At minimum, confirm keyboard-only navigation, visible focus, a usable tab order, legible text at normal/high-DPI scaling and sensible resize behaviour. Record the OS version and any limitation.

The dedicated screen-reader record separately tracks Windows NVDA, Windows Narrator, macOS VoiceOver and Linux Orca. All four are currently NOT RUN.

## Evidence to record

For each operating system, record:

- OS name and exact version.
- Tested repository commit SHA.
- Node.js and Rust versions.
- Whether the normal and `--release` launch paths were tested.
- PASS/FAIL for every checklist item above.
- A short description of any failure and the linked issue.
- Whether the test was a real desktop session or a headless CI smoke check. A headless check must never be described as a manual desktop pass.

## Scope

This is internal engineering tooling in Brightdesk-Developer-Tools only. It is not a customer product, is not part of Brightdesk Suite, does not replace Electron and is not approved for any customer installer. No customer product repository receives an EGUI dependency.
