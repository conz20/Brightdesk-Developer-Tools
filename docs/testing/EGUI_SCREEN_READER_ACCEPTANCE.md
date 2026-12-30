# egui screen-reader acceptance record

**Scope:** Brightdesk Developer Tools native egui experiment only. This is a manual test record, not a customer-product approval or a WCAG conformance claim.

Do not mark a configuration as passed based on a successful build or automated AccessKit test. Run the application on the named operating system with the named screen reader. Record the actual versions and the commit tested.

## Test configurations

| Platform | Screen reader | Result | Date | OS and screen-reader versions | Tested commit | Notes / issue links |
| --- | --- | --- | --- | --- | --- | --- |
| Windows | NVDA | NOT RUN | — | — | — | — |
| Windows | Windows Narrator | NOT RUN | — | — | — | — |
| macOS | VoiceOver | NOT RUN | — | — | — | — |
| Linux | Orca | NOT RUN | — | — | — | — |

Use **PASS**, **FAIL** or **NOT RUN** only. A failed check must include a short description and a linked issue before it can be treated as resolved.

## Test procedure

Run from a clean checkout using the documented CLI launcher:

```sh
node bin/brightdesk-dev.mjs gui
```

With the screen reader enabled, complete each check using the keyboard wherever possible:

1. **Launch and window identity**
   - Confirm the application opens and the screen reader announces the Brightdesk Developer Tools window.
   - Confirm the window can be focused, moved/resized using normal platform controls, and closed without a keyboard trap.

2. **Navigation**
   - Move through the category headers and tool list with the keyboard.
   - Confirm category expand/collapse state and the selected tool are understandable.
   - Confirm focus is visible and focus order is predictable in both directions.
   - Visit every catalogue entry; verify the tool names can be distinguished without relying on colour or position.

3. **Tool details and activation**
   - Select a tool without activating it. Confirm selection alone does not run a command.
   - Check that the panel title, description, access label, command text and **Run this tool** control can be reached and understood.
   - Activate the button from the keyboard. Confirm the running state is perceivable, and the completed or failed status and returned output can be reached and read.
   - Confirm the output is not announced as an editable field when it is read-only, and that long output can be navigated without trapping focus.

4. **Accessibility preview**
   - Open **Accessibility preview**.
   - Verify the filter field's visible label and that the matching sample repository rows and no-match message are announced meaningfully. It searches six fixed local example records only.
   - Verify the checkbox name and state, slider name and value, progress indicator, and reset button.
   - Change the checkbox and slider, then activate Reset. Confirm the changed and restored states are announced meaningfully.

5. **Layout and resilience**
   - Repeat navigation after resizing the window and at the platform's normal high-DPI/display scaling.
   - Check that text remains readable, controls do not overlap, and the selected control remains identifiable.
   - Confirm no information is conveyed by colour alone and there is no keyboard trap.

## Acceptance criteria

A platform/screen-reader combination passes only when all applicable checks above work in the actual native application. Record any control that is silent, ambiguously named, announced with the wrong role/value, skipped in navigation, or impossible to operate. Fix issues in the shared implementation and repeat the failed checks.

A successful compile, unit test, AccessKit widget-tree test, or check on another operating system does not satisfy this manual acceptance requirement.

## Current status

All four configurations are **NOT RUN** in this record. Automated AccessKit widget tests and cross-platform compile checks are tracked separately in [the egui accessibility research guide](../research/EGUI_ACCESSIBILITY.md). No real screen-reader acceptance or WCAG conformance is claimed.
