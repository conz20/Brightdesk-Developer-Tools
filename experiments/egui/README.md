# Brightdesk egui Developer Tools

**Status:** integrated internal native Developer Tools interface. Not a Brightdesk customer product and not approved for customer distribution.

This native desktop window brings the existing Brightdesk Developer Tools command-line operations into one interface. It uses upstream egui and eframe.

## Launch

From the repository root:

    node bin/brightdesk-dev.mjs gui

For an optimised build:

    node bin/brightdesk-dev.mjs gui --release

The development launcher uses the Rust toolchain pinned in this folder and starts the native app. It passes the running Node.js executable, CLI entry point and repository root to the application, so the GUI and terminal use the same Developer Tools implementation. A packaged native executable can also locate the adjacent bundled Node runtime and CLI automatically. On macOS the future app layout uses `Brightdesk Developer Tools.app/Contents/MacOS` for the executable and `Contents/Resources` for Node.js, the CLI, source and configuration; Windows uses a folder with a hidden `.vbs` double-click launcher and a `.cmd` troubleshooting fallback; Linux uses a shell launcher. The environment variables remain available as explicit overrides.

**Local prerequisite:** this launcher builds the native executable with Cargo on the computer that opens the window. It requires Rustup/Cargo with Rust 1.100.1, Node.js 26.14.0 and the platform's native build prerequisites. GitHub Actions checks the code on hosted runners but does not currently publish a prebuilt desktop app. A computer without Cargo cannot launch the GUI yet. Prebuilt binary distribution remains gated on the third-party notice bundle and legal review.

You can also run the Rust app directly from the repository root:

    cargo +1.100.1 run --manifest-path experiments/egui/Cargo.toml

Direct Cargo launch uses Node.js from PATH if no launcher environment is provided.

## What is connected

The GUI registers the existing CLI commands in src/catalog.rs. Panels are available for local diagnostics, pull requests and issues, dependency inventory, toolchain inventory, GitHub access and portfolio integrity.

The native application calls the existing bin/brightdesk-dev.mjs entry point with fixed arguments and displays its JSON result. Commands run only when the user selects Run this tool. They run on background threads so the window remains responsive. When a command completes, the worker requests an egui repaint so its result appears without another click or window event. Returned output is truncated to 512 KiB before display.

The GUI reuses the CLI's established repository allowlist and read-only GitHub access. It does not implement a separate GitHub API client or hold another set of credentials.

See the integration guide at ../../docs/EGUI_INTEGRATION.md for the command catalogue, architecture and instructions for adding another panel.

## Safety and data boundaries

- Local diagnostics stay on the current computer.
- GitHub-backed panels use the existing approved Brightdesk repository allowlist and GET-only access path.
- The GUI catalogue excludes remote writes, pull-request or issue changes, merges, approvals, releases, and local cache or history writes.
- The offline pull-request panel reads an existing local cache and makes no network request.
- No customer files, product data or document contents are read.
- No telemetry, analytics, advertising, crash reports, remote AI, customer uploads, accounts, credentials storage, cloud sync or collaboration is introduced.
- No panel runs automatically when the window opens.

## Accessibility

The native eframe application enables AccessKit through the explicit accesskit feature. The filter text field is connected to its visible label with Response::labelled_by. The checkbox, slider, progress indicator and reset button have descriptive visible names.

The shared component panel is rendered by both the application and its egui_kittest tests. Its filter searches six fixed local sample repositories by name or description, case-insensitively, and displays a no-match message when appropriate. The tests query the matching row by accessible name, check the filter rules, query controls by accessible role and name, exercise the checkbox and reset button, and keep the harness's AccessKit accessibility check enabled.

See the Brightdesk egui accessibility guide at ../../docs/research/EGUI_ACCESSIBILITY.md. The upstream egui accessibility documentation is also linked from that guide.

Use [the native desktop acceptance record](../../docs/testing/EGUI_DESKTOP_ACCEPTANCE.md) to record actual Windows, macOS and Linux launch and interaction checks.

Automated widget-tree tests do not replace real screen-reader checks. NVDA/Narrator on Windows, VoiceOver on macOS and Orca on Linux still need manual acceptance. No screen-reader acceptance or accessibility conformance claim has been made.

## Dependencies and verification

- Rust toolchain: 1.100.1, pinned in rust-toolchain.toml.
- GUI dependency: eframe 0.38.0.
- Accessibility test dependency: egui_kittest 0.38.0, development-only.
- The egui workflow checks formatting, tests, native compilation and a release-mode executable build on GitHub-hosted Ubuntu, Windows and macOS runners. It then stages a temporary bundle with the native app, Node.js 26.14.0 and the existing CLI/source/configuration, and smoke-tests the bundled Node plus `brightdesk-dev doctor --json`. The macOS output is structured as a Finder `.app`; Windows and Linux get their platform launch scripts. It records target architecture and SHA-256 hashes in `bundle-manifest.json`. The bundle is then archived as `brightdesk-developer-tools-<platform>-<architecture>.tar.gz`; CI validates its entry list and SHA-256, extracts it into a fresh directory and reruns the bundled CLI doctor. The staging folder and archive remain in `RUNNER_TEMP` and are not uploaded. On Linux, a separate Xvfb step starts the packaged native GUI briefly to check startup; it does not test interaction or replace desktop acceptance.
- The CI release executable is `target/release/brightdesk-egui-experiment` on macOS/Linux and `target/release/brightdesk-egui-experiment.exe` on Windows. CI checks that file exists; it remains on the temporary runner and is not a download.
- `Cargo.lock` is committed and generated with Cargo 1.100.1. CI validates the committed dependency resolution with `cargo metadata --locked`, `cargo test --locked` and `cargo check --locked`; ordinary CI does not regenerate the lockfile.
- The earlier PR #32 code/test checkpoint passed the native egui workflow on all three GitHub-hosted operating systems in [run 48954335752](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48954335752). The Developer Tools quality and portfolio-audit jobs also passed in [run 48954335786](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48954335786). The later release-executable and runtime-bundle checks are tracked by the current PR workflow.
- The locked dependency and bundled-font licence inventory is recorded in [the EGUI licence review](../../docs/research/EGUI_LICENSE_REVIEW.md). It is a technical inventory, not distribution approval; third-party notices and legal review remain required before any binary distribution.
- Native OS build prerequisites vary. Consult the upstream egui README and eframe documentation before installing platform libraries.

This is internal engineering software, not an installer or customer-product integration. Each platform must pass its own build and launch checks, and real screen-reader acceptance must be recorded before making stronger platform-accessibility claims.
