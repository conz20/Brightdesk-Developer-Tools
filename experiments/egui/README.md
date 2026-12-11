# Brightdesk egui experiment

**Status:** isolated proof of concept; not approved for customer distribution.

This folder contains a small standalone Rust desktop application using upstream [egui](https://github.com/emilk/egui) and [eframe](https://github.com/emilk/egui/tree/main/crates/eframe).

It exists to test whether egui is useful for selected **internal Brightdesk developer utilities**. It does not replace Electron, does not change the ten customer products, and is not part of the Brightdesk Suite.

## What the prototype demonstrates

- A standalone native eframe window.
- A small Brightdesk-coloured theme using egui styling.
- Three simple views with selectable navigation.
- An example repository list with case-insensitive local filtering.
- Buttons, checkbox, slider, progress indicator and keyboard-focusable built-in widgets.
- AccessKit support enabled through eframe's native accessibility feature.

## Privacy and data boundaries

All visible repository rows are fixed examples compiled into the program. The prototype:

- makes no network requests and does not connect to GitHub;
- does not read or write customer files or repository checkouts;
- does not collect telemetry, analytics or crash reports;
- does not invoke Brightdesk-AI or any model provider;
- stores no account, credential or user data.

The overview's repository and product counts are explanatory labels, not a live portfolio report. The component progress bar is a user-adjustable demonstration value, not CI or release status.

## Run locally

The project pins the approved Brightdesk Rust toolchain in `rust-toolchain.toml`:

```sh
cd experiments/egui
cargo +1.100.1 run
```

Run the example's unit tests with:

```sh
cargo +1.100.1 test
```

Native build prerequisites vary by operating system and graphics backend. Consult the [egui README](https://github.com/emilk/egui#demo) and [eframe documentation](https://docs.rs/eframe) before installing platform development libraries.

## Accessibility

The native eframe application enables AccessKit through the explicit `accesskit` feature. The filter text field is connected to its visible label with `Response::labelled_by`, and the checkbox, slider, progress indicator and reset button have descriptive visible names.

The shared panel is rendered by both the app and its `egui_kittest` tests. The tests query controls by accessible name, exercise the checkbox and reset button, and keep the harness's AccessKit accessibility check enabled.

See the [Brightdesk egui accessibility guide](../../docs/research/EGUI_ACCESSIBILITY.md) and the [upstream egui accessibility documentation](https://github.com/emilk/egui/blob/0.38.0/docs/accessibility.md).

Automated widget-tree tests are not a replacement for real screen-reader checks. NVDA/Narrator on Windows, VoiceOver on macOS and Orca on Linux still need manual acceptance. No screen-reader acceptance or accessibility conformance claim has been made.

## Dependency and release status

- Direct GUI dependency is pinned to `eframe = 0.38.0`.
- The `accesskit`, `clipboard`, `default_fonts`, `links`, `wayland`, `wgpu`, `winit/default` and `x11` features are selected explicitly.
- `egui_kittest = 0.38.0` is a development-only dependency used to query AccessKit names and test keyboard/screen-reader-facing widget state. It is not linked into the application binary.
- The CI workflow creates a temporary Cargo.lock per run because this environment could not generate one; that lockfile still needs to be generated, reviewed and committed before this experiment is relied on as a reproducible build.
- Default fonts and all transitive dependencies still require an exact licence review before this experiment is used in any distributed Brightdesk binary.
- There is no approved installer or customer-product integration.
- This prototype should remain isolated in Brightdesk-Developer-Tools unless a later, evidence-backed decision changes its role.

The prototype is an experiment, not proof of full Windows, macOS or Linux runtime/accessibility support. Each platform must pass its own build and launch checks before any stronger claim is made.
