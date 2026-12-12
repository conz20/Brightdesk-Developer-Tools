# egui accessibility in Brightdesk

**Upstream reference:** [emilk/egui accessibility documentation](https://github.com/emilk/egui/blob/0.38.0/docs/accessibility.md)  
**Related upstream test helper:** [egui_kittest 0.38.0](https://github.com/emilk/egui/tree/0.38.0/crates/egui_kittest)  
**Brightdesk implementation:** `experiments/egui/`  
**Scope:** Internal, local-only Developer Tools prototype. This is not a customer-product accessibility approval.

## What egui provides

egui can expose its widget tree through [AccessKit](https://accesskit.dev/). In eframe, native AccessKit support is enabled by default on platforms where a native adapter is available. A direct egui integration must enable AccessKit on its context itself.

The Brightdesk experiment explicitly enables eframe's `accesskit` feature:

```toml
eframe = { version = "=0.38.0", default-features = false, features = [
    "accesskit",
    "clipboard",
    "default_fonts",
    "links",
    "wayland",
    "wgpu",
    "x11",
] }
```

This exposes accessibility information; it does not by itself prove that every control works correctly with every screen reader or operating-system adapter.

## Accessible names and labels

The built-in widgets register accessible roles and names when used through their normal egui APIs. This includes buttons, checkboxes, radio buttons, sliders, combo boxes, text edits, links, windows, images and progress indicators.

For an input with a separate visible label, connect the two explicitly with `Response::labelled_by`:

```rust
let label = ui.label("Filter sample repositories");
ui.add(egui::TextEdit::singleline(&mut filter))
    .labelled_by(label.id);
```

The shared Brightdesk component panel in `experiments/egui/src/lib.rs` uses this pattern. Its checkbox, slider, progress indicator and reset button also have descriptive visible text so that the controls can be found by accessible name.

Avoid icon-only controls unless an accessible name is explicitly provided. Do not rely on placeholder text, colour, position or hover appearance as the only way to identify a control.

## Custom widgets

If a future component paints its own shapes or implements a custom interactive control, add widget metadata. Upstream egui provides `Response::widget_info` and `WidgetInfo::labeled` for this purpose.

Illustrative pattern from the upstream guidance:

```rust
use egui::{Role, Sense, WidgetInfo};

let (_rect, response) = ui.allocate_exact_size(size, Sense::click());
// Draw the component using ui.painter().
response.widget_info(|| {
    WidgetInfo::labeled(Role::Button, ui.is_enabled(), "Open colour picker")
});
```

Choose the closest semantic role. Provide a label or image role for non-interactive custom content where appropriate. A painted shape without semantic information may be visually present but unavailable to assistive technology.

## Automated accessibility tests

Brightdesk uses upstream `egui_kittest` as a development-only dependency. It builds on AccessKit so tests can query the same widget roles and names exposed to assistive technologies.

The tests in `experiments/egui/tests/accessibility.rs` use the same `show_accessibility_controls` function that the actual prototype window renders. They check that:

- the harness can build the component panel with its accessibility checks enabled;
- the linked filter label exposes the text editor under its accessible name;
- the filter updates visible sample rows using case-insensitive matches against repository names and descriptions, and shows a no-match message when there are no results;
- the checkbox, slider, progress indicator and reset button can be found by their names;
- the checkbox can be operated through the test harness and updates state;
- the reset button restores the sample controls to their documented defaults.

The harness checks interactive widgets for accessible names when it settles. A widget with no accessible name should fail the test rather than silently pass.

Run the tests from the repository root:

```sh
cargo +1.100.1 test --manifest-path experiments/egui/Cargo.toml
```

## Manual platform acceptance still required

Automated widget-tree tests are not a replacement for testing with real assistive technologies. Before claiming the prototype is accessible on a platform, carry out and record a manual check on that platform. Use the [Brightdesk screen-reader acceptance record](../testing/EGUI_SCREEN_READER_ACCEPTANCE.md) so Windows NVDA, Windows Narrator, macOS VoiceOver and Linux Orca are recorded separately.

| Platform | Suggested screen reader | Important checks |
| --- | --- | --- |
| Windows | NVDA and Windows Narrator | Window title, focus order, control names and roles, checkbox/slider values, text editing and keyboard activation |
| macOS | VoiceOver | Window navigation, labels, rotor/element navigation where applicable, focus movement, text editing and control state announcements |
| Linux | Orca | Accessible application tree, focus movement, control roles and values, text editing and keyboard operation |

Also verify keyboard-only operation, visible focus, sensible tab order, resizable layouts, high-DPI text readability and that no information is conveyed through colour alone. Check both the initial state and changed state of controls.

Record the operating system/version, screen-reader/version, egui commit/release, test result and any limitation. A build passing on an OS is not evidence that its screen-reader experience passed.

## Current status and boundaries

- Native AccessKit is enabled in the experiment's eframe feature list.
- The filter field has an explicit visible-label association.
- The interactive example controls use descriptive built-in egui labels.
- AccessKit-backed UI tests have been added for accessible names and basic interactions.
- The shared accessibility panel passed exact-head Rust formatting, AccessKit UI tests and native compile checks on Ubuntu, Windows and macOS in the PR #31 validation recorded below. The separate PR #32 CLI-connected GUI integration passed exact-head Rust formatting, Node.js checks, Rust tests and native compilation on all three platforms in validation run [48914594978](https://github.com/conz20/Brightdesk-Assets/actions/runs/48914594978), pinned to source commit `d870069186eae29443d928897fca0309de2f5c9e`. The PR branch later advanced to merge commit `b79e8b3d88435bf83b56a05f11c7246588cc5c73`; its only difference from the validated commit is the accessibility guide, with no Rust/Node source or test changes. A private Actions retry for that documentation merge did not reach any job steps, so it provides no additional source validation. PR #32 remains open and draft; it has not been merged.
- Manual NVDA/Narrator, VoiceOver and Orca acceptance has not yet been performed.
- The experiment does not claim WCAG conformance or full platform accessibility.
- Do not copy egui into the ten customer products based on this prototype. Their accessibility requirements and Electron UI implementation must be evaluated separately.

Keep accessibility as a release gate for any future native Brightdesk utility. Fix missing accessible names in the shared control implementation rather than disabling the test.


## Verification record — 12 December 2026

The accessibility changes were merged to `main` in [PR #26](https://github.com/conz20/Brightdesk-Developer-Tools/pull/26).

The post-merge egui workflow [run 48901731895](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48901731895) was retried once. The retry completed with all three platform jobs marked failed. GitHub returned no step records and no job log URLs for those jobs. The matching Developer Tools quality run [48901731857](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48901731857) also ended with all jobs failed and no recorded steps. The job log endpoint returned no log blobs.

These runs did not reach the Rust formatting, compilation or test commands. They therefore do not establish whether the source passes or fails. The available run metadata is insufficient to identify the underlying GitHub Actions runner/account cause, so no billing, permission or source-code cause is assumed here.

**Historical status at the initial PR #26 merge:** the EGUI implementation was present, but the later native integration and committed lockfile had not yet been completed. The current PR #32 verification is recorded in the latest section at the end of this document.


## Exact-head cross-platform verification — 12 December 2026

The accessibility test refinement was merged in [PR #31](https://github.com/conz20/Brightdesk-Developer-Tools/pull/31) after an exact-head public-runner validation of private Developer Tools commit `1aec450a87464c6a6cdd3d6d06775f22fcdbe89c`.

Validation run: [48909409821](https://github.com/conz20/Brightdesk-Assets/actions/runs/48909409821).

| Check | Ubuntu | Windows | macOS |
| --- | --- | --- | --- |
| Rust 1.100.1 setup | PASS | PASS | PASS |
| Rust formatting | PASS | PASS | PASS |
| Temporary Cargo.lock generation | PASS | PASS | PASS |
| Unit and AccessKit UI tests | PASS | PASS | PASS |
| Native eframe compile check | PASS | PASS | PASS |

The UI tests now query the accessible role and name separately for the text input, slider, progress indicator, checkbox and reset button. The same shared panel is used by the native app and tests.

The validation used standard GitHub-hosted public runners with a short-lived GitHub App token restricted to Contents: Read on Brightdesk-Developer-Tools. Private source stayed in temporary runner workspaces; no private code or build artifacts were copied into the public validation repository. The one-off workflow and its branch-only trigger were removed after the successful run. No billing or budget settings were changed.

**Historical status note:** at the time of this earlier checkpoint, the Cargo lockfile was only generated temporarily. The later committed-lock verification section below supersedes that status. Manual NVDA/Narrator, VoiceOver and Orca testing had not been performed, and no WCAG conformance claim was made.


## Draft native GUI integration verification — 12 December 2026

The separate [PR #32](https://github.com/conz20/Brightdesk-Developer-Tools/pull/32) adds a native egui window to the existing Developer Tools CLI. It remains **open and draft**; it has not been merged into `main`.

The public-runner validation checked private Developer Tools commit `34314979644f10b48a38128d240d9fda51256b3f` without publishing its source. See [validation run 48913684056](https://github.com/conz20/Brightdesk-Assets/actions/runs/48913684056).

| Check | Ubuntu | Windows | macOS |
| --- | --- | --- | --- |
| Exact private read-only checkout | PASS | PASS | PASS |
| Node.js 26.14.0 install and CLI checks | PASS | PASS | PASS |
| Node.js regression tests | PASS | PASS | PASS |
| Temporary Cargo.lock generation | PASS | PASS | PASS |
| Rust unit and AccessKit UI tests | PASS | PASS | PASS |
| Native eframe compile check | PASS | PASS | PASS |
| Rust formatting | FAIL | FAIL | FAIL |

The formatting check identified only `experiments/egui/src/app.rs` and `experiments/egui/tests/tool_catalog.rs`. The egui 0.38 panel API errors found in the earlier run were corrected by PR #32's subsequent commit, which uses `egui::Panel::top`, `egui::Panel::left` and `CentralPanel::show`.

Follow-up run [48914156868](https://github.com/conz20/Brightdesk-Assets/actions/runs/48914156868) completed with Node.js checks, temporary Cargo.lock generation, Rust tests and native compilation passing on all three platforms. Rustfmt still failed on `experiments/egui/src/app.rs` in the tested commit `358180d7bfea923ec50531e7c6e078394156bb32`. The import-order correction was committed in the exact PR #32 head `d870069186eae29443d928897fca0309de2f5c9e`.

The exact-head follow-up [validation run 48914594978](https://github.com/conz20/Brightdesk-Assets/actions/runs/48914594978) checked private source commit `d870069186eae29443d928897fca0309de2f5c9e` using standard GitHub-hosted Ubuntu, Windows and macOS runners. All three platform jobs confirmed the exact source checkout and reported **PASS** for Node.js installation/version/syntax/regression checks, Rust formatting, temporary Cargo.lock generation, Rust unit and AccessKit UI tests, and native eframe compilation. This resolves the previous formatting failure on `app.rs`; no application source change was needed after the import-order correction.

After that successful run, PR #32 advanced to merge commit `b79e8b3d88435bf83b56a05f11c7246588cc5c73`. The comparison with the validated commit shows a documentation-only change to `docs/research/EGUI_ACCESSIBILITY.md`; the Rust source, Node.js source and tests are unchanged. A private Actions run associated with the merge commit marked its jobs failed without recording any steps, so that attempt did not execute the source checks and is not treated as a code failure. The passing exact-source validation above therefore remains applicable to the unchanged implementation.

The private source was accessed with a short-lived GitHub App token restricted to Contents: Read and stayed in temporary runner workspaces. The one-off public validation workflow was not merged into Brightdesk-Assets; temporary PR #79 was closed without merging, and the workflow was removed from the Assets default branch. No private source or build artifacts were published, and no billing or budget settings were changed.

**Historical status note:** this paragraph describes the position before the Cargo lockfile was committed. The later committed-lock verification below supersedes the lockfile statement. PR #32 remains open, draft and unmerged. Manual NVDA/Narrator, VoiceOver and Orca acceptance has not been performed. The prototype does not claim WCAG conformance and has not been added to any of the ten customer products.


## Latest PR #32 exact-head verification — 12 December 2026

The current native EGUI integration source commit `124b5a700b0be70a37a396672897c78d90e1e5cc` passed its exact-source GitHub-hosted validation on Ubuntu, macOS and Windows in [run 48919196131](https://github.com/conz20/Brightdesk-Assets/actions/runs/48919196131).

| Check | Ubuntu | macOS | Windows |
| --- | --- | --- | --- |
| Private source checkout with Contents: Read token | PASS | PASS | PASS |
| Node.js checks and regression tests | PASS | PASS | PASS |
| Temporary Cargo.lock generation | PASS | PASS | PASS |
| Rust formatting | PASS | PASS | PASS |
| Complete Rust and AccessKit tests | PASS | PASS | PASS |
| Background repaint regression | PASS | PASS | PASS |
| Native eframe compilation | PASS | PASS | PASS |

The repaint regression test verifies that a background command completion invokes egui's repaint callback. It does not replace manual screen-reader checks.

**Still NOT RUN:** Windows NVDA, Windows Narrator, macOS VoiceOver and Linux Orca. Actual desktop launch/interaction testing and the dependency/font licence review also remain outstanding. The successful build and automated tests do not establish WCAG conformance or certify the platform screen-reader experience.


## Committed-lock cross-platform verification — 12 December 2026

The PR #32 native application source and committed `experiments/egui/Cargo.lock` passed exact-head validation on GitHub-hosted Ubuntu, Windows and macOS in [run 48920469708](https://github.com/conz20/Brightdesk-Assets/actions/runs/48920469708). The tested private source commit was `063c32b9ea69cebf7da0a63524b0322b1c44dc33`.

| Check | Ubuntu | macOS | Windows |
| --- | --- | --- | --- |
| Exact private read-only checkout | PASS | PASS | PASS |
| Committed Cargo.lock and `cargo metadata --locked` | PASS | PASS | PASS |
| Node.js 26.14.0 checks and regression tests | PASS | PASS | PASS |
| Rust 1.100.1 formatting | PASS | PASS | PASS |
| Complete Rust and AccessKit test suite with `--locked` | PASS | PASS | PASS |
| Background repaint regression test | PASS | PASS | PASS |
| Native eframe compilation with `--locked` | PASS | PASS | PASS |

The same committed dependency lock was used for tests and native compilation on all three operating systems. The normal private EGUI workflow now verifies the committed lock with `cargo metadata --locked` and no longer generates a new lockfile during ordinary CI.

The validation used short-lived private repository Contents: Read access. Private source, raw logs, Cargo.lock and build outputs were not uploaded to the public validation repository. The temporary validation PR was closed without merging and its one-off workflow file was removed.

**Still NOT RUN:** Windows NVDA, Windows Narrator, macOS VoiceOver and Linux Orca. Actual desktop launch/interaction checks and the transitive dependency, bundled-font and third-party-notice licence review also remain outstanding. Automated AccessKit tests and successful native builds do not establish WCAG conformance or certify the real platform screen-reader experience.


## Current PR #32 exact-head verification — 12 December 2026

The latest tested native egui source commit `004f7bc9269e967bca8e5d442191350601d51914` passed GitHub-hosted validation on Ubuntu, macOS and Windows. The current PR head `4e757cd64cb720856b48e1d4f06d16d27ef7a2aa` differs only by documentation updates in README and the EGUI accessibility/integration guides; the application code, tests, workflow, manifest and lockfile are unchanged:

- [EGUI workflow run 48953785941](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48953785941): all three platform jobs passed.
- [Developer Tools quality run 48953785943](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48953785943): all platform quality jobs and the Python portfolio-audit job passed.

The EGUI workflow checked Node.js 26.14.0 setup, committed Cargo.lock verification, Rust formatting, the complete Rust/AccessKit tests and native eframe compilation on all three platforms.

The automated tests cover:
- **Local Accessibility preview filter:** six fixed local example repositories, case-insensitive name and description matching, and a clear no-match message. The preview makes no GitHub requests and does not search the live portfolio.
- **Bridge argument and working-directory hand-off:** the Rust bridge starts Node against a temporary CLI fixture and verifies the fixed registered `doctor --json` arguments and repository working directory.
- **Real existing CLI command:** the Rust bridge starts the current `bin/brightdesk-dev.mjs doctor --json` command from the Developer Tools checkout and verifies that its JSON report is returned successfully.

| Check | Ubuntu | macOS | Windows |
| --- | --- | --- | --- |
| Node.js 26.14.0 available for bridge tests | PASS | PASS | PASS |
| Committed Cargo.lock verification | PASS | PASS | PASS |
| Rust formatting | PASS | PASS | PASS |
| Rust and AccessKit tests, including sample filter and both bridge tests | PASS | PASS | PASS |
| Native eframe compilation | PASS | PASS | PASS |
| Developer Tools Node/Python quality suite | PASS | PASS | PASS |

**Still NOT RUN:** actual desktop launch and interaction on Windows, macOS and Linux; Windows NVDA and Narrator; macOS VoiceOver; Linux Orca. The third-party dependency/font notice bundle and legal review remain incomplete. Automated tests and successful compilation do not establish WCAG conformance or customer-distribution approval.

