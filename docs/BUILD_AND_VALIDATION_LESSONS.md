# Build and validation review: external creative desktop source

**Source snapshot:** `storytold/artcraft`, tag `artcraft-v0.41.1`, commit `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`.

## Compatibility finding

The tagged project is a mixed Rust and web frontend creative IDE. Its native desktop UI is built around egui/eframe, while Brightdesk customer applications use Electron and the shared Rust/N-API Engine. The ArtCraft native shell is therefore not a drop-in Brightdesk shell, and its workspace cannot be imported wholesale without changing Brightdesk's runtime, build and platform boundaries.

## Useful engineering observations

The source is structured as a large Cargo workspace with focused internal crates, a distinct native desktop application and a substantial frontend component library. This demonstrates useful separation of concerns, but those package boundaries are coupled to ArtCraft's own service and application architecture.

The selected Brightdesk transfers are intentionally smaller:
- a framework-neutral command-history adaptation in Common-Libs PR #24 (open, not merged);
- a dependency-free media dimension planner in Engine PR #25 (open, not merged);
- the already-present local font files, with per-family licence records in Brightdesk-Fonts.

These PRs must not be represented as passing the Brightdesk 26.14.0/1.100.1 target toolchain until their exact-head CI is successful.

## Validation rules for future intake

Before porting any upstream crate, package or script:

1. Identify all workspace and transitive dependencies, their exact versions and licence terms.
2. Check whether the code relies on a different async runtime, UI framework, service contract, filesystem model or platform-specific API.
3. Keep the Brightdesk-approved Node, Rust and Electron pins; do not lower a toolchain pin to accommodate an upstream package.
4. Add tests before implementation, then run syntax, unit, integration, dependency, security and target-platform checks.
5. Record exact source commit, source file path, blob identity, destination path, licence option and any modifications.
6. Keep generated files, vendor code, secrets, customer content, remote API clients and build outputs out of the source transfer unless separately approved.

## Explicit exclusions

Do not copy the ArtCraft egui/eframe application shell, service session clients, provider API clients, remote job processors, provider credentials, hosted media cache or release credentials. Do not rename Brightdesk products or replace the Electron runtime with the upstream UI stack.

## Status

This is a build-compatibility review, not a build pipeline transfer. No ArtCraft Cargo workspace, CI workflow or desktop shell has been added to Brightdesk-Developer-Tools.