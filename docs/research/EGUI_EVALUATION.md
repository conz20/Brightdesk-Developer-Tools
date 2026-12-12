# egui evaluation for Brightdesk

**Reviewed:** 12 December 2026  
**Repository owner:** Brightdesk-Developer-Tools  
**Decision:** Keep egui as an optional, Brightdesk-only engineering experiment candidate. Do not add it to customer products or the production application runtime at this stage.  
**Repository scope:** This is one document in an existing Brightdesk repository. No new repository or customer product is required.

## Executive decision

[egui](https://github.com/emilk/egui) is a useful Rust graphical user-interface library. It could be useful for a small, local-only engineering utility or diagnostic interface. Its companion framework, [eframe](https://github.com/emilk/egui/tree/main/crates/eframe), supplies native desktop and WebAssembly application integration.

Brightdesk should **not** replace Electron, the existing HTML/CSS product interfaces, or the shared Brightdesk Design System with egui. The ten customer applications already use the Brightdesk Electron/Node.js architecture. egui is a separate immediate-mode rendering system, not a component library that can simply be dropped into those existing interfaces.

The best existing home for any future prototype is **this repository, Brightdesk-Developer-Tools**, because it contains internal operator-facing engineering tools and is not a customer product. If a prototype is approved later, keep it isolated in this repository (for example, under `experiments/egui/`). Do not create a new repository for it.

This evaluation records research and a possible next step. It does **not** add an egui dependency, copy upstream source, create a runnable prototype, change a product runtime, or approve customer distribution.

## What egui is

egui is an immediate-mode GUI library written in Rust. It provides interface building blocks such as:

- Buttons, labels, links, checkboxes, radio buttons, sliders and text editors.
- Horizontal, vertical, column and wrapping layouts.
- Panels, windows, scroll areas, collapsing sections, tooltips and menus.
- Text and shape painting, custom widgets and image display.
- Optional accessibility integration and a separate UI testing crate.

The application owns its business logic and calls egui to describe the interface on each UI frame. For example:

```rust
ui.heading("My Brightdesk tool");
if ui.button("Refresh").clicked() {
    refresh_local_diagnostics();
}
```

This differs from a traditional retained-mode UI. In retained-mode systems, an application creates a control and normally attaches an event handler to it. In egui, the application describes the controls again as the interface is processed. egui tracks interaction state it needs (such as which widget is being dragged) using widget identifiers.

### The frame pipeline

An egui integration is responsible for four jobs:

1. Gather keyboard, pointer, touch and window-size input from the operating system or host.
2. Pass that input to egui and run the application's UI code.
3. Handle platform output such as cursor changes, clipboard operations and texture updates.
4. Paint the shapes and textured triangles returned by egui.

The core egui crate does not itself own the operating-system window or graphics backend. The integration supplies those pieces.

## Main components

| Component | Responsibility |
| --- | --- |
| `egui` | UI controls, layout, interaction and UI state |
| `eframe` | Official application framework for native desktop and WebAssembly targets |
| `epaint` | Text, shapes and painting primitives |
| `emath` | Small 2D geometry and maths primitives |
| `egui-winit` | Connects window/input events from winit to egui |
| `egui-wgpu` | Paints egui output through wgpu |
| `egui_glow` | Alternative painting integration using glow |
| `egui_extras` | Optional additional widgets and utilities |
| `egui_kittest` | UI test support built around kittest and AccessKit |

The official eframe framework uses wgpu by default and can be configured to use glow. egui can also be integrated with other host environments, but those integrations must supply the input, platform-output and painting work.

Official architecture notes: [egui ARCHITECTURE.md](https://github.com/emilk/egui/blob/main/ARCHITECTURE.md).

## Current upstream version and compatibility

The latest GitHub release verified for this review is **egui 0.38.0**, published on **1 December 2026**.

- Release: [egui 0.38.0](https://github.com/emilk/egui/releases/tag/0.38.0)
- Source: [emilk/egui](https://github.com/emilk/egui)
- Framework: [eframe](https://github.com/emilk/egui/tree/main/crates/eframe)
- Rust workspace: [Cargo.toml](https://github.com/emilk/egui/blob/main/Cargo.toml)

The reviewed upstream workspace declares Rust edition 2024 and a minimum Rust version of 1.95. Brightdesk's documented Rust toolchain baseline is 1.100.1, so the compiler baseline is new enough. That does not by itself prove compatibility with every Brightdesk crate, build script, operating-system target or native dependency.

Brightdesk-Engine currently has its own Rust workspace and native Node-API responsibilities. It should not acquire a GUI framework merely because egui is written in Rust. A future UI experiment can use a self-contained Cargo project within Developer Tools without changing the Engine workspace or its product bindings.

## Where it could help Brightdesk

The most sensible potential use is an optional local engineering utility, not a customer-facing office interface.

Possible experiment ideas include:

- A compact local diagnostics viewer for structured, synthetic or already-approved local diagnostic data.
- Interactive charts, plots or visual summaries for engineering measurements.
- A small operator tool where custom-drawn controls or a standalone native window are genuinely useful.
- A demonstration project to assess egui's cross-platform rendering, keyboard use, accessibility and testability.

These are candidate ideas only. No current Brightdesk feature requires egui, and no need to introduce it has been established.

## Where it should not be introduced

Do not add egui as the main interface technology for Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do, Workspace or the Brightdesk Suite.

Reasons:

- **It is not a drop-in Electron component.** eframe creates and manages its own native or web application surface. Embedding an egui surface inside an Electron window would require a deliberate bridge or a separate window, not a simple dependency addition.
- **It creates a second UI system.** Brightdesk already has a shared HTML/CSS design system for its product windows. A second renderer would increase design, implementation, testing and maintenance work.
- **It is not aiming for native-looking controls.** egui explicitly lists a native-looking interface as a non-goal. Brightdesk would need substantial styling and platform-specific validation to retain its own product identity and interaction standards.
- **It adds graphics and platform integration responsibilities.** The chosen renderer, window integration, GPU support, clipboard, fonts and packaging all need to be tested on Windows, macOS and Linux.
- **Its API is still evolving.** The upstream project warns that interfaces may change and new releases can introduce breaking changes.
- **Accessibility needs real acceptance testing.** egui has AccessKit support for native accessibility integrations, while its web screen-reader support is experimental. Do not infer full screen-reader or keyboard accessibility from a feature flag or a successful build.
- **Large interfaces need care.** Immediate-mode layouts are processed repeatedly. Very large scroll regions or complex views can incur extra CPU work unless the UI is designed and tested for them.

The eframe web build uses WebAssembly and graphics APIs rather than behaving like a conventional HTML page. Its upstream documentation identifies limitations such as browser text search and web accessibility. This is another reason not to use it as a replacement for Brightdesk's existing Electron/HTML product interface.

## Design, fonts and branding

Any future egui experiment must remain recognisably Brightdesk:

- Use only original Brightdesk names, icons, colours and interface artwork.
- Follow the shared Brightdesk Design System for colours and visual intent where those concepts map cleanly to egui.
- Do not copy egui demo screenshots, third-party product branding or another application's interface.
- Do not bundle an upstream font merely because it is included in the egui repository. egui's embedded default-font crate has separate font licensing considerations. Review each font's provenance, redistribution and embedding permissions.
- Prefer the approved Brightdesk font resources only after checking their specific redistribution and embedding approval.

## Licensing and dependency controls

The egui repository publishes MIT and Apache-2.0 licence texts. Before adding any egui/eframe crate to a Brightdesk build:

1. Check the exact crate version and its Cargo licence expression.
2. Review the complete transitive dependency tree and each dependency's licence.
3. Review the separate licence terms for embedded fonts and any bundled assets.
4. Keep required third-party notices and licence texts with any distributed binary or source package.
5. Record the source repository, version, selected licence, required notices and dependency evidence in Brightdesk's licence records.
6. Run Brightdesk's dependency and licence checks against the exact lockfile.

Upstream licence references: [MIT](https://github.com/emilk/egui/blob/main/LICENSE-MIT) and [Apache-2.0](https://github.com/emilk/egui/blob/main/LICENSE-APACHE).

This evaluation does not grant approval to bundle the library, any transitive dependency, or any font in a customer installer.

## Recommended next step if an experiment is approved

If Brightdesk later decides that a small local developer utility would benefit from egui, create a **self-contained experiment in this existing repository**, for example:

```text
experiments/
  egui/
    Cargo.toml
    Cargo.lock
    README.md
    src/
      main.rs
```

Keep the experiment isolated from the Node.js CLI, Brightdesk-Engine, the Suite and the ten customer products. Pin the selected crate versions, commit the lockfile, use synthetic/local-only test data, and disable unnecessary optional features. Do not add credentials, network access, remote services, telemetry, customer documents or customer runtime integrations.

Before describing the experiment as usable, require:

- Successful locked build and tests on GitHub-hosted Windows, macOS and Ubuntu runners.
- A launch and basic interaction check on all three desktop operating systems.
- Keyboard-only navigation, focus visibility, text scaling and screen-reader review on supported platforms.
- Renderer and binary-size measurements, plus responsiveness tests for realistic diagnostic views.
- Dependency, licence, font and notice review.
- Confirmation that the experiment is not included in the customer Suite or product installers.

If these checks show no clear advantage over the existing local HTML interface, stop the experiment and retain only this evaluation document.

## Brightdesk repository placement

| Repository | Decision |
| --- | --- |
| Brightdesk-Developer-Tools | Owns this evaluation and is the only proposed home for a future internal egui prototype. |
| Brightdesk-Engine | No change. Keep the Rust engine focused on shared low-level and language capabilities. |
| Brightdesk-Design-System | No change. It remains the visual authority for the ten customer products. |
| Brightdesk-suite and the ten product repositories | No egui dependency or UI migration. Preserve the existing Electron and HTML/CSS architecture. |
| Brightdesk-AI | No runtime integration. It remains internal engineering infrastructure. |
| Other shared and supporting repositories | No change unless a later, specific dependency, licence or documentation task requires one. |

This keeps the work entirely within Brightdesk, creates no new repository, and does not change the approved ten-product catalogue.

## Review sources

- [egui GitHub repository](https://github.com/emilk/egui)
- [egui 0.38.0 release](https://github.com/emilk/egui/releases/tag/0.38.0)
- [egui architecture overview](https://github.com/emilk/egui/blob/main/ARCHITECTURE.md)
- [egui README and feature/limitation notes](https://github.com/emilk/egui/blob/main/README.md)
- [eframe README and platform notes](https://github.com/emilk/egui/blob/main/crates/eframe/README.md)
- [egui documentation](https://docs.rs/egui)
- [eframe documentation](https://docs.rs/eframe)


## Current implementation and verification update — 12 December 2026

The internal native EGUI interface is now connected to the existing Brightdesk Developer Tools CLI in this repository. It remains an internal engineering capability, not a customer product or an Electron integration.

### Architecture and scope

- Native Rust/eframe window using upstream egui 0.38.0.
- Launch through `node bin/brightdesk-dev.mjs gui` (or add `--release` for an optimised build).
- The native UI uses a fixed catalogue of 12 existing CLI operations.
- Commands run only after an operator selects **Run this tool**. The Rust bridge starts the existing Node.js CLI directly with static arguments and does not invoke a shell.
- GitHub-backed panels reuse the existing 29-repository Brightdesk allowlist and GET-only CLI transport. No second GitHub client, credential store or write-capable GitHub action was added.
- Local diagnostics stay local; the offline pull-request queue reads the local cache.
- No customer files or documents are read. No telemetry, advertising, analytics, crash reporting, remote AI, customer uploads, cloud sync or collaboration was introduced.
- No egui dependency was added to the Suite or any of the ten customer products.

### Available operator panels

1. Project doctor
2. Open pull requests
3. Pull-request priorities
4. Saved pull-request history
5. Offline cached pull-request queue
6. Open issues
7. Issue priorities
8. Similar-issue suggestions
9. Dependency inventory
10. Toolchain inventory
11. GitHub access check
12. Portfolio integrity

The background task runner requests an egui repaint when a command completes, so the result appears without requiring another click or window event. A dedicated regression test covers this behavior.

### Exact-head verification

The current PR #32 source commit is `124b5a700b0be70a37a396672897c78d90e1e5cc`. It passed all checks on standard GitHub-hosted Ubuntu, macOS and Windows runners in [Brightdesk-Assets run 48919196131](https://github.com/conz20/Brightdesk-Assets/actions/runs/48919196131):

| Check | Ubuntu | macOS | Windows |
| --- | --- | --- | --- |
| Short-lived read-only private checkout | PASS | PASS | PASS |
| Node.js 26.14.0 version, syntax and regression checks | PASS | PASS | PASS |
| Temporary Cargo.lock generation | PASS | PASS | PASS |
| Rust 1.100.1 formatting | PASS | PASS | PASS |
| Full Rust and AccessKit test suite | PASS | PASS | PASS |
| Background repaint regression test | PASS | PASS | PASS |
| Native eframe compilation | PASS | PASS | PASS |

The hosted validation checked the exact private commit. The private source, raw logs, temporary Cargo.lock and build outputs were kept in temporary runner workspaces; only success/failure summaries were emitted to the public validation log. The temporary validation PRs in Brightdesk-Assets were closed without merging, and their one-off workflow files were removed from their branches.

### Cargo.lock status

A genuine Cargo-generated `experiments/egui/Cargo.lock` was generated from the exact PR #32 manifest with Rust 1.100.1 and validated with `cargo metadata --locked`. It resolves 412 packages. The encrypted export was downloaded, and both its HMAC and plaintext SHA-256 were verified. The plaintext lockfile SHA-256 is `ddd7d50abea68935485d43bd4409bd7c8f8bf9bcfdeeeb106d705304e9589dfd`.

The exact generated lockfile is committed at `experiments/egui/Cargo.lock` in PR #32. Its Git blob SHA is `e0ae9faf13c314c93a855eddcbac63f922c2f096`; it resolves 412 packages. Locked validation passed with `cargo metadata --locked`, `cargo test --locked` and `cargo check --locked` on GitHub-hosted Ubuntu, Windows and macOS in [run 48920469708](https://github.com/conz20/Brightdesk-Assets/actions/runs/48920469708).

### Remaining acceptance gates

- Record actual desktop launch and basic interaction checks on Windows, macOS and Linux.
- Complete manual Windows NVDA and Narrator, macOS VoiceOver and Linux Orca testing using the screen-reader acceptance record.
- Complete the package-by-package notice and legal review before any binary distribution. The technical metadata and font inventory is recorded in [EGUI dependency and font licence review](EGUI_LICENSE_REVIEW.md); it is not legal sign-off or distribution approval.

Automated AccessKit tests and successful compilation do not replace manual assistive-technology acceptance. No WCAG conformance claim is made. Keep PR #32 open and draft until the remaining gates are complete.
