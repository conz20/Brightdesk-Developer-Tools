# Brightdesk live toolchain audit

## Purpose

The live toolchain audit compares the current Brightdesk stable toolchain standards with the checked-in configuration on the `main` branch of every approved Brightdesk repository. It makes cross-repository drift visible without cloning or executing the repositories.

The canonical versions, release channels, verification date and official sources are stored in `config/toolchain-standards.json`.

## Run

From the Brightdesk Developer Tools repository root, with the GitHub CLI installed and authenticated:

```sh
node bin/brightdesk-dev.mjs toolchains
node bin/brightdesk-dev.mjs toolchains --json
```

Markdown is the default output. JSON is suitable for later reporting and dashboards. The command returns a non-zero exit code when a repository is unavailable, a required pin differs, or native toolchain evidence remains unknown.

## Scope and safety

- The command loads the current approved repository identities and roles from `config/repository-allowlist.json`; it does not hard-code a portfolio count.
- It inspects only the allowlisted `conz20` repositories' `main` Git trees.
- Remote access uses fixed GitHub API GET endpoints only: recursive Git tree reads and content-addressed blob reads for bounded configuration and manifest files.
- It does not clone repositories, download source archives, install packages or compilers, invoke project scripts, build products, check out pull requests, write to GitHub or change repository settings.
- Source paths are used only to determine which language-specific version selectors apply. Source file contents are not fetched or executed.
- File paths, blob identifiers, file sizes, symlinks, JSON responses and UTF-8 contents are validated. Truncated trees, malformed blobs, unavailable repositories and API failures remain visible as incomplete or unavailable evidence.
- The audit uses a bounded worker pool and the existing GitHub rate-limit circuit breaker.

## Checks

| Area | Evidence checked |
|---|---|
| Node.js | Exact `engines.node`, nearest `.node-version` / `.nvmrc`, and literal or file-based `actions/setup-node` workflow pins |
| Rust | `rust-toolchain` / `rust-toolchain.toml` when a `Cargo.toml` or source-only `.rs` component is present |
| Electron | Declared version and resolved npm lockfile version when declared |
| electron-builder | Declared version and resolved npm lockfile version when declared |
| Python | `.python-version` and literal or file-based `actions/setup-python` pins when Python source is present |
| Ruby | `.ruby-version` when Ruby source is present |
| Swift | `.swift-version` when Swift source is present |
| PowerShell | `.powershell-version` when PowerShell source is present |
| CMake | Reports unknown until the native runner's actual CMake version is captured |
| C/C++/Objective-C | Reports unknown until the native runner's actual compiler version is captured |

Electron 45.6.0 embeds Node.js 24.23.0. That embedded runtime is distinct from the Brightdesk Node.js 26.14.0 development runtime.

Nested Electron projects first use a lockfile in their own directory. When a nested package has no local lockfile, the audit may use an ancestor npm lockfile only when the package is declared as a member of that ancestor's npm workspace. It recognises both the `workspaces: []` form and the `workspaces: { packages: [] }` form, including single-segment `*` / `?` patterns, recursive `**` patterns and `!` exclusions. A nested package's explicit `engines.node` takes precedence; otherwise, a declared workspace member inherits the root workspace's Node.js engine pin. An independent nested Electron application must still have its own lockfile and must not borrow an unrelated root lock. pnpm and Yarn workspace/lockfile semantics are not inferred by this audit.

## Result meanings

- `consistent`: every applicable check returned a matching pin.
- `mismatch`: one or more explicit pins or resolved versions do not match the canonical stable baseline, or a required selector is missing.
- `incomplete`: a source tree uses CMake or C/C++/Objective-C without an actual native runner version record, or a workflow's toolchain version cannot be established.
- `unavailable`: GitHub access or a bounded read failed, the tree was truncated, or a required blob could not be validated.
- `not-applicable`: no supported toolchain or workflow configuration was found in that repository.

A repository with a CMake or C/C++/Objective-C unknown result is not described as passing. A successful source inventory does not prove that a native compiler ran or that an application built.

## Limits

This tool reports current checked-in version declarations and available resolved package versions. It does not update dependencies, install toolchains, certify package security, prove the newest registry release, run tests or verify product installers. Verify official upstream releases before changing the central standard; then update the canonical standards file and all aligned manifests, lockfiles, runtime selectors, audit expectations, tests, workflows and documentation together.
