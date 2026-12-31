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

The current stable baseline is recorded in `config/toolchain-standards.json` (verified 31 December 2026). Electron 45.8.3 embeds Node.js 24.24.0; that embedded runtime is distinct from the Brightdesk Node.js 26.15.1 development runtime.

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

## Live portfolio checkpoint — 7 December 2026

The audit was executed from the exact Developer Tools PR #19 revision `7c999818212267e3c1872d9ba4e3a377aab715a5` by the owner-gated public GitHub-hosted validation workflow [run 47788477468](https://github.com/conz20/Brightdesk-Assets/actions/runs/47788477468). The Ubuntu job created a short-lived GitHub App token restricted to Contents: Read for the approved 29 repositories and ran the normal `brightdesk-dev toolchains --json` command against their `main` trees. No repository writes were performed by the audit.

The redacted result was:

| Result | Count |
|---|---:|
| Approved repositories read | 29 / 29 |
| Unavailable repositories | 0 |
| Repositories with one or more mismatches | 27 |
| Repositories with incomplete evidence | 0 |
| Repositories with no applicable toolchains | 1 |
| Checks passed | 157 |
| Checks mismatched | 236 |
| Checks unknown | 3 |

The command completed and validated that the full approved repository set was inspected. The portfolio result is **not clean**: mismatches remain and the audit correctly returns a non-zero result. The three unknown checks are actual native-runner evidence still to capture: C/C++ compiler evidence on Brightdesk-Printing and Brightdesk-Type-Preview, plus CMake runner evidence on Brightdesk-Type-Preview. Unknown values must not be reported as passing.

This is a `main`-branch baseline, not a check of proposed pull-request branches. Existing PR candidates must be reconciled and checked independently before their changes are merged. The workflow's summary deliberately omits private file paths, raw version values, source content and raw API errors. A zero-unavailable result confirms the audit read every approved repository; it does not establish that all pins match or that any product builds.

## Latest exact-head re-run — 7 December 2026

The audit was repeated from the later Developer Tools PR #19 documentation head `a545a691c4375651d7c3e68acc407e104ee4524a` in public GitHub-hosted validation run [47792398347](https://github.com/conz20/Brightdesk-Assets/actions/runs/47792398347). The Ubuntu job again completed the live read-only audit successfully with the same redacted totals: 29/29 repositories read, 0 unavailable, 27 with mismatches, 1 not-applicable, 157 checks passed, 236 checks mismatched and 3 checks unknown. Windows and macOS independently passed the Developer Tools source-validation stages in the same run; the portfolio audit is intentionally run only once on Ubuntu to avoid duplicate API work.

The unchanged totals confirm that the documentation-only update did not change the portfolio baseline. This is not a clean result. Use the mismatch output from the controlled workflow when prioritising existing review branches; do not mark any mismatch as resolved solely because a candidate PR exists. The three native compiler/CMake unknowns remain unverified until the platform-specific runner records actual versions.
 
## Final repeated live audit — 7 December 2026

Public validation run [47798366112](https://github.com/conz20/Brightdesk-Assets/actions/runs/47798366112) repeated the live audit from exact Developer Tools PR #19 head `672e78e56534b62cfdfd482262ceb2fda2059d14`. The Ubuntu job inspected all **29/29** allowlisted `main` trees. The redacted totals remained unchanged: **0 unavailable**, **27 mismatches**, **1 not-applicable**, **157 passed checks**, **236 mismatched checks** and **3 unknown checks**.

This confirms the earlier 7 December audit checkpoint was reproducible from the later documentation head. It does not make the portfolio clean. The unknown results still require actual native compiler and CMake version evidence on the relevant OS runners. The audit is a read-only snapshot of `main`; it does not validate or merge any proposed PR branches.

## Final exact-head audit confirmation — 7 December 2026

Public GitHub-hosted validation run [47804412105](https://github.com/conz20/Brightdesk-Assets/actions/runs/47804412105) inspected the full approved inventory from the exact Developer Tools PR #19 head `f0d2078b1e5bb9cb11ef9babd69dc533cdaeda39`. The Ubuntu job completed the read-only 29-repository audit stage. The latest separately inspectable detailed totals remain from the preceding audit run 47798951661: **29/29 repositories read**, **0 unavailable**, **27 repositories containing one or more mismatches**, **1 not-applicable**, **157 checks passed**, **236 checks mismatched** and **3 unknown checks**.

The number 27 is the count of repositories with mismatches; it is not the portfolio size. The approved scope is 29 repositories: one Suite, ten customer products, one internal AI engineering repository and seventeen supporting/infrastructure repositories.

This is a successful audit execution, not a clean audit. The three unknown checks still require actual C/C++ compiler evidence on Brightdesk-Printing and Brightdesk-Type-Preview, plus CMake runner evidence on Brightdesk-Type-Preview. The audit reads `main`; it does not validate or merge proposed PR branches. Do not mark mismatches resolved merely because a candidate PR exists.


## Exact-head live audit and Developer Tools reconciliation — 8 December 2026

The owner-gated public GitHub-hosted validation [run 47999604261](https://github.com/conz20/Brightdesk-Assets/actions/runs/47999604261) checked out exact Developer Tools PR #19 head `264d5a3e07db64dc7808f465ec3c58989aadc2dd`. Its Developer Tools source-validation stage passed on Ubuntu, Windows and macOS. The Ubuntu job also completed the normal read-only live audit against the approved `main` branches of all 29 repositories.

The redacted live-audit result was **29/29 repositories inspected**, **25 repositories with mismatches**, **170 checks passed**, **216 checks mismatched**, **3 checks unknown**, and **0 repositories with incomplete evidence**. This is a successfully executed audit, not a clean portfolio result.

The three unknown native-runner checks are:

- Brightdesk-Printing: C/C++/Objective-C compiler version.
- Brightdesk-Type-Preview: C/C++/Objective-C/Objective-C++ compiler version and CMake runner version.

The audit continues to treat these as unknown rather than passing. The public validation job did not infer native versions from source files.

### Six Developer Tools main-branch mismatches reconciled in PR #19

The six mismatches reported for `conz20/Brightdesk-Developer-Tools` on `main` correspond to the checked-in baseline at the time of the audit: the `package.json` Node.js engine pin, the `.node-version` and `.nvmrc` selectors, the missing `.python-version` selector despite Python source being present, and the old Node.js pins in the quality and manual GitHub CLI auth-smoke workflows.

The current PR #19 candidate branch addresses those findings: it aligns the package manifest and lockfile to Node.js 26.15.1; aligns both Node selectors to 26.15.1; adds the Python 3.15.2 selector and uses it in the Python audit job; updates the quality workflow to Node.js 26.15.1; and removes the obsolete manual auth-smoke workflow that depended on an owner-managed self-hosted macOS runner and the old Node.js pin.

This reconciliation is based on direct inspection of the audited `main` files, the audit's check rules, and the exact PR #19 candidate files. **The live portfolio audit itself reads `main`, not pull-request heads**, so the six candidate corrections are not represented as a fresh live audit of PR #19. The PR's cross-platform source-validation stages passed on the three GitHub-hosted operating systems in run 47999604261.

No monitored repository was written by the portfolio audit. No repository main branch was directly committed to, no PR was merged, no release was created, and no paid runner, billing, permission or repository-setting change was made. PR #19 remains open and unmerged for owner review.


## Refreshed exact-head validation and live audit — 8 December 2026

The latest owner-gated public GitHub-hosted validation is [run 48051332539](https://github.com/conz20/Brightdesk-Assets/actions/runs/48051332539). It checked out exact PR #19 head `f6f23f3fa5bbb4147becbe586be93ef9bcc5d08f` and the refreshed dependent PR heads:

- Dashboard PR #18: `735ca0563ec12fcae6ff671b2b10818a9f675681`.
- Codex skill PR #20: `296f1549f78adc0cc6265daaebbc97fc5fec4060`.
- Issue-triage PR #21: `a57e18fecb884d240c28dde8fc08c28f81c781e1`.

All four Developer Tools stages passed on Ubuntu, Windows and macOS. All three Brightdesk Printing platform jobs passed as well. The complete six-job workflow concluded successfully with no failed steps. The public validator's Assets quality run [48051346685](https://github.com/conz20/Brightdesk-Assets/actions/runs/48051346685) also passed.

The Ubuntu live audit inspected **29/29 repositories**, with **0 unavailable**, **25 repositories containing mismatches**, **170 checks passed**, **216 checks mismatched**, **3 unknown checks**, **0 incomplete evidence**, and **1 repository with no applicable checks**. It completed successfully, but the portfolio result is not clean. The latest 25-repository mismatch count supersedes the historical 27-repository result recorded in the preceding section.

The three unknown native-runner checks remain:

- Brightdesk-Printing: C/C++/Objective-C compiler version.
- Brightdesk-Type-Preview: C/C++/Objective-C/Objective-C++ compiler version and CMake runner version.

The six Brightdesk-Developer-Tools mismatches are still visible because the audit inspects `main`; the corrections remain proposed on PR #19 and are not counted as fixed on `main` until owner approval and merge. The three dependent branches now include the latest PR #19 head as a merge parent and are zero commits behind it. The reconciliation removes the obsolete self-hosted Mac auth-smoke workflow from all three branches while retaining the local read-only auth-check command.

The private repository's own Actions startup problem remains distinct from this successful independent public-hosted evidence. This validation does not establish private Actions runner availability, owner review approval, or a clean 29-repository portfolio.
