# Contributing to Brightdesk Developer Tools

Thank you for helping improve Brightdesk Developer Tools. This repository is
internal engineering tooling, not a customer product or customer runtime
dependency.

## Start here

Before changing anything, read:

- [Repository instructions](AGENTS.md) for the full engineering, toolchain,
  product-boundary, privacy and GitHub-safety requirements.
- [Security policy](SECURITY.md) before reporting or handling a vulnerability.
- [Code of Conduct](CODE_OF_CONDUCT.md) for expected collaboration behaviour.
- [Support guide](SUPPORT.md) for questions and non-sensitive problem reports.
- [Documentation home](docs/README.md) for technical guides and references.

## Contribution workflow

1. Check the current implementation, tests and documentation before editing.
2. Create a focused feature branch from the current `main`.
3. Keep each change limited to this repository and the stated issue or task.
4. Add or update regression tests for behaviour changes.
5. Update the relevant README or guide when commands, configuration, safety
   boundaries or user-visible behaviour change.
6. Run the checks relevant to the files changed.
7. Open a pull request with a clear summary, scope, verification results and
   any remaining limitations.
8. Wait for the required review and checks. Do not merge your own change or
   bypass repository review requirements.

Do not commit routine work directly to `main`.

## Local checks

For the Node.js CLI, from the repository root:

```sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
npm run doctor
```

For the isolated egui experiment, use the Rust toolchain pinned in
`experiments/egui/rust-toolchain.toml`. Follow the current
[experiment guide](experiments/egui/README.md) and
[accessibility guide](docs/research/EGUI_ACCESSIBILITY.md). Do not describe
the experiment as verified on an operating system unless the relevant build,
test and manual acceptance evidence exists.

A command that was not run is not a passing check. A GitHub Actions run with
no recorded steps or logs is unverified, not evidence that source checks
passed or failed.

## Scope and safety

- Use `config/repository-allowlist.json` as the source of truth for approved
  Brightdesk repository scope.
- Do not inspect unrelated repositories or write to monitored product
  repositories.
- Keep GitHub access read-only unless a narrowly scoped write operation is
  separately documented and owner-approved.
- Do not add telemetry, analytics, advertising, crash uploads, cloud sync,
  customer-content uploads, remote AI processing, paid services or paid
  runners.
- Do not place credentials, customer data, private issue details or raw
  security findings in commits, tests, examples or generated documentation.
- Keep the egui experiment isolated from the ten customer products, the Suite
  and production runtime.
- Do not add or replace a dependency without checking its official source,
  compatibility, licence and required notices.

## Pull request checklist

- [ ] The change is within this repository's purpose and approved scope.
- [ ] Tests cover changed behaviour.
- [ ] Relevant checks were run and their exact results are recorded.
- [ ] Documentation and examples match the implementation.
- [ ] No credentials, customer data or sensitive security details are included.
- [ ] Third-party dependencies, fonts and assets have appropriate licence
      and provenance evidence.
- [ ] Remaining work and unverified checks are stated plainly.
