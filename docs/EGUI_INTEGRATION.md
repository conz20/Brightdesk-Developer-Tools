# Native egui integration

**Status:** integrated internal Developer Tools interface. Not a Brightdesk customer product and not approved for customer distribution.

## How the two parts work together

The native Rust/egui application is launched by the existing Node.js command-line entry point:

    node bin/brightdesk-dev.mjs gui


### Local launch prerequisite

The current launcher starts Cargo and compiles the native executable on the computer that opens the window. It therefore requires Rustup/Cargo with the pinned Rust 1.100.1 toolchain, Node.js 26.14.0 and the operating system's native build prerequisites. GitHub Actions verifies the source on hosted runners, but this workflow does not publish a prebuilt desktop application. A checkout on a computer without Cargo cannot launch the GUI yet. Prebuilt binary distribution remains gated on the third-party notice bundle and legal review.

The CLI launches Cargo with the repository's pinned Rust toolchain and the experiments/egui/Cargo.toml manifest. It passes three local paths to the native process:

- BRIGHTDESK_DEV_NODE: the exact Node.js executable already running the CLI.
- BRIGHTDESK_DEV_ENTRY: the existing bin/brightdesk-dev.mjs entry point.
- BRIGHTDESK_DEV_ROOT: the Developer Tools checkout root.

Each GUI panel calls the same Node.js CLI command that already powers the terminal interface. The Rust bridge starts the fixed Node executable and entry point directly with static arguments; it does not invoke a shell, construct commands from user-entered text, implement a second GitHub client or store credentials.

The UI runs commands on background threads so a slow repository check does not freeze the window. When a command completes, its worker calls egui's thread-safe repaint request so the selected panel updates without requiring another click or window event. Returned output is truncated to 512 KiB before it is shown in the result panel.

## Available panels

The catalog in experiments/egui/src/catalog.rs exposes the existing read-only CLI operations:

| Panel | Existing CLI command |
| --- | --- |
| Project doctor | doctor --json |
| Open pull requests | prs --json |
| Pull-request priorities | prs --rank --json |
| Saved pull-request history | prs --history --json |
| Offline pull-request queue | prs --cached --json |
| Open issues | issues --json |
| Issue priorities | issues --rank --json |
| Similar issue suggestions | issues --duplicates --json |
| Dependency inventory | packages --json |
| Toolchain inventory | toolchains --json |
| GitHub access check | auth-check --json |
| Portfolio integrity | portfolio-check --json |

GitHub-backed panels continue to use the approved repository allowlist and the existing GET-only GitHub CLI transport. The offline queue reads a local cache and does not contact GitHub.

The GUI intentionally does not expose commands that write remote history, change local caches, modify issues or pull requests, approve or merge work, create releases, or change repository settings. In particular, prs --refresh-history, prs --cache and prs --clear-cache remain outside the GUI catalog.

## Add another panel later

For an operation that already exists in the CLI:

1. Add one ToolDefinition entry to TOOL_CATALOG in experiments/egui/src/catalog.rs.
2. Assign it to an existing category, provide its visible title and explanation, set its access label, and list the exact static CLI arguments ending in --json.
3. Add or extend a catalog test in experiments/egui/tests/tool_catalog.rs to prove that the panel exists and does not include write-capable arguments.

The navigation and result view are generated from the catalog. A new read-only CLI command therefore does not need a new navigation widget, a new output renderer or a new process-launch path.

For a brand-new CLI capability, implement and test it in the existing Node.js CLI first. Then register it in the catalog. Keep GitHub access inside the existing allowlist-backed read-only modules; do not add direct network calls to the egui application.

Commands that intentionally write data require a separate design, clear user-facing confirmation and dedicated tests. Do not add them to this read-only catalog by default.

## Run and test

From the repository root:

    node bin/brightdesk-dev.mjs gui
    node bin/brightdesk-dev.mjs gui --release

Or run the Rust application directly:

    cargo +1.100.1 run --manifest-path experiments/egui/Cargo.toml

Run Node.js integration tests:

    node --test test/egui-launch.test.mjs test/egui-cli.test.mjs
    npm run check

Run Rust formatting and tests:

    cargo +1.100.1 fmt --manifest-path experiments/egui/Cargo.toml --all -- --check
    cargo +1.100.1 test --manifest-path experiments/egui/Cargo.toml --locked
    cargo +1.100.1 check --manifest-path experiments/egui/Cargo.toml --locked
    cargo +1.100.1 build --release --manifest-path experiments/egui/Cargo.toml --locked

The Rust suite covers local sample filtering, a fixture-based Node process invocation with fixed CLI arguments and the repository working directory, and a real `brightdesk-dev doctor --json` invocation through the Rust bridge. The real doctor test runs locally against this checkout and does not contact GitHub or inspect customer projects. The GitHub-hosted EGUI workflow installs Node.js 26.14.0 before running these tests on Ubuntu, Windows and macOS.

The native experiment workflow covers GitHub-hosted Ubuntu, Windows and macOS runners. It verifies the committed lockfile, runs the bundle-layout tests, builds the native release executable (`cargo build --release --locked`), checks the executable under `experiments/egui/target/release/`, then stages a temporary bundle containing the executable, the exact Node.js 26.14.0 runtime, the existing CLI entry point, all `src/` modules and `config/` files. The smoke test launches the copied Node runtime and invokes the packaged `brightdesk-dev doctor --json` from the staged folder. On macOS the staging layout is a Finder-style `Brightdesk Developer Tools.app` with its executable in `Contents/MacOS` and the runtime, CLI, source and configuration in `Contents/Resources`; Windows uses a folder with a hidden `.vbs` double-click launcher and a `.cmd` troubleshooting fallback; Linux uses a shell launcher. The workflow writes and verifies a SHA-256 manifest for the native executable and Node runtime, records target architecture and source commit, and checks each platform layout. The native executable can discover the bundled runtime automatically from either layout; explicit environment variables still take precedence. On macOS, the bridge also preserves the inherited PATH and appends the standard Homebrew binary directories when they exist, so a Finder-launched app can locate an operator-installed `gh` CLI. The workflow then creates a platform `.tar.gz` archive in `RUNNER_TEMP`, lists and validates the required archive entries, records the archive SHA-256, extracts the archive into a second fresh temporary folder and reruns the packaged CLI doctor from the extracted copy. Both the staging folder and archive stay on the hosted runner; neither is uploaded as an Actions artifact or published as a release.

## Requirements for a future downloadable bundle

A native executable by itself is not a complete user-ready application. The current Rust bridge starts the existing Node.js CLI, so a build that is intended to run without local Rust or a local Node.js installation must include:

- The native EGUI executable compiled for the target operating system and CPU architecture.
- The approved Node.js 26.14.0 runtime for that operating system.
- The CLI entry point and its matching `src/` modules and `config/` files, arranged so the existing imports continue to work.
- A small platform launcher that sets `BRIGHTDESK_DEV_NODE`, `BRIGHTDESK_DEV_ENTRY` and `BRIGHTDESK_DEV_ROOT` to the bundled paths before starting the GUI.
- Brightdesk licence information and a complete, reviewed third-party notices bundle for the native dependencies, embedded fonts and the bundled Node.js runtime.

GitHub-backed panels continue to depend on the official GitHub CLI (`gh`) being installed and authenticated by the operator. The bundle must not copy, request or package the operator's GitHub credentials. Local diagnostics can still run without GitHub access.

The current workflow only builds and verifies the native executable on its runner. It does **not** yet stage or validate this complete bundle, sign/notarise platform packages, create installers, or publish downloads. Those remain separate tasks after the third-party notice bundle and legal review are completed. macOS notarisation, Windows signing and Linux packaging/dependency checks must be assessed separately before claiming a ready-to-install application.

## Privacy and platform limits

- No panel runs automatically on application launch.
- Local diagnostics stay local. GitHub panels use the existing approved read-only CLI path only when the user selects Run.
- The GUI adds no telemetry, analytics, advertising, crash reporting, remote AI, customer document access, cloud sync or collaboration.
- No tokens or credentials are included in the UI result by design.
- The prototype remains internal engineering tooling and does not change the ten customer products or their runtime.
- The hosted CI bundle is only a temporary layout/CLI smoke test. It is not a downloadable application, installer or approved release.
- AccessKit is enabled and the shared accessibility preview remains covered by egui_kittest. Real NVDA/Narrator, VoiceOver and Orca acceptance is still a separate manual requirement.
- Use [the screen-reader acceptance record](testing/EGUI_SCREEN_READER_ACCEPTANCE.md) to test and record Windows NVDA, Windows Narrator, macOS VoiceOver and Linux Orca separately. The initial status for each is NOT RUN.
- `experiments/egui/Cargo.lock` is committed and generated by Cargo 1.100.1. The repository EGUI workflow verifies the committed resolution and runs tests/build checks with `--locked`; do not regenerate the lockfile as part of ordinary CI.
- Review the exact locked dependency expressions and bundled font notices in [the EGUI licence inventory](research/EGUI_LICENSE_REVIEW.md). This is not legal sign-off or customer distribution approval.
- The earlier code/test checkpoint passed the native egui workflow on Ubuntu, Windows and macOS in [run 48954335752](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48954335752), including committed-lock verification, Rust formatting, the complete Rust/AccessKit test suite and native compilation. The newer release executable and bundle smoke checks are being validated separately. The Developer Tools quality workflow also passed on all three platforms, with the Python portfolio audit passing, in [run 48954335786](https://github.com/conz20/Brightdesk-Developer-Tools/actions/runs/48954335786).
