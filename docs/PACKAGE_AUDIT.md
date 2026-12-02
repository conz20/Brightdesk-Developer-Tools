# Brightdesk portfolio package audit

## Purpose

The package audit is an operator-only inventory command in Brightdesk Developer Tools. It compares the dependency manifests and committed lockfiles of the approved Brightdesk repositories so shared packages, per-product requirements, and missing dependency records can be reviewed in one place.

It is not a package installer, dependency updater, vulnerability scanner, source-code import analyser, build system or release authority.

## Run

From the Brightdesk Developer Tools repository root, with GitHub CLI installed and authenticated:

```sh
node bin/brightdesk-dev.mjs packages
node bin/brightdesk-dev.mjs packages --json
```

The default output is Markdown. JSON output is intended for later spreadsheets and dashboards.

## Read scope and safety

- The repository list and roles are loaded from `config/repository-allowlist.json` and validated by the existing allowlist validator.
- Only the allowlisted `conz20` repositories' `main` trees are queried.
- The implementation uses GitHub API GET requests only through the existing no-shell `gh` runner.
- It does not clone repositories, download source archives, execute project scripts, install packages or write to GitHub.
- It skips generated/vendor directories such as `node_modules`, `target`, `dist`, `build`, `coverage` and `vendor`.
- It imposes bounds on dependency-file counts and sizes and fails closed for truncated trees or unreadable files.
- An inaccessible repository is reported as unavailable, never as an empty project.

## What is inventoried

NPM:
- `package.json` direct runtime, optional, development and peer dependencies.
- `package-lock.json` and `npm-shrinkwrap.json` resolved versions, including transitive packages. A lockfile is only required when an NPM manifest declares dependencies; an empty tooling manifest does not need one.

Rust:
- `Cargo.toml` direct runtime, development and build dependencies.
- `Cargo.lock` resolved crate versions. A lockfile is only required when a Cargo manifest declares dependencies.

Nested product workspace manifests are included. Each dependency manifest is matched to a lockfile in the same directory, or to the nearest ancestor lockfile only when that ancestor explicitly declares the manifest as an NPM or Cargo workspace member. Separate embedded products and independent Rust workspaces are not allowed to borrow one another's locked versions. Local `@brightdesk/*` references whose package names are also declared inside the same repository are reported separately as workspace links, not third-party dependencies. The Markdown inventory lists the repository, manifest path, dependency category, matched lockfile path and locked versions for each direct dependency.

Every declared Node.js engine pin is checked against the portfolio's exact Node.js target, `26.14.0`; a mismatch is reported as `review-needed`. The report separates direct-dependency coverage from resolved-package coverage. Direct dependency versions are sourced only from the lockfile matched to that manifest; the repository-level resolved inventory combines all supported lockfiles in that repository and is labelled separately. It does not interpret the same dependency repeated in separate independently installable products as unnecessary duplication. Each product still needs a reproducible dependency tree for its own build and installer.

## Toolchain standards

The current stable toolchain versions and their official release references are recorded in `config/toolchain-standards.json`. The date and source URL are stored with each version so the baseline can be reviewed before updates.

The local `tools/portfolio_audit.py` checks version selectors only when the corresponding project language is present:

- Node.js: `engines.node`, `.node-version`, `.nvmrc` and `actions/setup-node` workflow pins.
- Rust: `rust-toolchain` or `rust-toolchain.toml` for Cargo projects or source-only Rust components.
- Electron and electron-builder: declared package versions and their resolved npm lockfile entries.
- Python, Ruby, Swift and PowerShell: `.python-version`, `.ruby-version`, `.swift-version` and `.powershell-version` in repositories containing those source languages.
- CMake and C/C++/Objective-C compiler versions: reported as unknown by the static source audit. Their actual versions must be recorded from the relevant native CI runner; a minimum-version declaration or the presence of a source file is not proof that a compiler ran. Unknown native toolchain results are included in the summary and cause `--strict` to fail.

This audit does not install toolchains, change manifests, execute project code or modify any inspected repository. Missing or outdated language pins are reported for owner review.

## Incomplete states

- `unavailable`: a repository or required file could not be inspected, the Git tree was truncated, or a bounded input check failed.
- `review-needed`: a manifest declares dependencies but has no supported lockfile, a pnpm/yarn lockfile is present, or a declared Node.js engine pin differs from exactly `26.14.0`. Those unsupported lock formats are detected but not resolved by this version. Manifests with no declared dependencies do not require a lockfile.
- `checked`: supported files were read without those known gaps. It does not certify a build or test result.

The command exits non-zero when any repository is unavailable or needs review. A complete inventory requires every approved repository to have been read successfully and each discovered manifest/lockfile set to be supported and present.

## Interpretation limits

This is a manifest/lockfile inventory, not proof that a declared package is used by source code, that the application builds, that an installer works, that a platform is verified, or that a package version is the latest published version. Use source import analysis, project CI, security review and current registry metadata as separate evidence before changing package versions or removing a dependency.
