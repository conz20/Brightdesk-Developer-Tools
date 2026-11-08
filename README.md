# Brightdesk Developer Tools

Local developer diagnostics and utilities for Brightdesk repositories.

> **Status:** Initial read-only project doctor implemented with seven regression tests. The doctor does not install dependencies, execute project scripts, modify files or access the network. Exact Node.js 24.22.2 CI verification is pending.

## Implemented foundation

- `brightdesk-dev doctor` inspects project metadata without changing the inspected repository.
- Reports supported operating system, README presence, package.json validity, exact Node.js engine pins and current runtime, supported dependency lockfiles, package test-script presence, Rust lockfile/toolchain pins and GitHub Actions workflow presence.
- Supports human-readable output and structured JSON output for automation.
- Detects malformed manifests, missing required lockfiles, conflicting npm/pnpm/yarn lockfiles and missing Rust toolchain pins when a Cargo project is present.
- `test/doctor.test.mjs` contains seven regression tests for valid projects, Node version mismatch, missing metadata, malformed package JSON, lockfile conflicts, Rust checks and read-only behavior.
- `.github/workflows/quality.yml` uses pinned third-party actions and Node.js 24.22.2.

## Commands

From the repository root:

~~~sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
npm run doctor
~~~

To inspect another project:

~~~sh
node /path/to/Brightdesk-Developer-Tools/bin/brightdesk-dev.mjs doctor --root /path/to/project
node /path/to/Brightdesk-Developer-Tools/bin/brightdesk-dev.mjs doctor --root /path/to/project --json
~~~

The JSON report includes the inspected path, operating system, actual and required Node.js versions, each individual check result and an overall pass/fail value.

## Safety and limits

- The doctor is read-only. It reads local metadata only.
- It does not run `npm install`, tests, Cargo, shell scripts or other project commands.
- It does not access GitHub, remote URLs, credentials, environment secrets or private logs.
- It does not prove a project builds, its tests pass, its installers work or its features are implemented.
- Platform detection identifies the current operating system; it does not certify native builds on that platform.
- Missing Node.js metadata or unsupported package managers are reported as warnings or failures rather than guessed.
- It is an initial diagnostics command, not a complete SDK, template system, updater or autonomous repair tool.

## Next acceptance gates

Add focused commands only when repeated developer work is demonstrated across repositories. Each command needs a documented input/output contract, read-only or explicit-write behavior, supported platforms and regression tests. Preserve each repository's existing languages and build tools. Do not make this repository a second release authority or introduce paid services.

AI-specific prompts, orchestration and autonomous development workflows remain in Brightdesk-AI.
