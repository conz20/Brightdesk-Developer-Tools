# More

> GitHub displays this special document tab as **Accessibility**. The page itself is titled **More** and contains the complete resource index. GitHub does not allow the built-in tab label to be renamed to “More”.

> **Brightdesk proprietary:** all rights reserved. See [LICENSE](LICENSE) for the complete notice.

Use the category buttons to jump to a group, or select an individual **OPEN** link.

| | |
| --- | --- |
| [<kbd>Policies & licence</kbd>](#licensing-policies-and-community) | [<kbd>Docs & getting started</kbd>](#documentation-and-getting-started) |
| [<kbd>Portfolio & audits</kbd>](#portfolio-toolchain-and-language-audits) | [<kbd>PR & issue tools</kbd>](#pull-request-review-and-issue-tools) |
| [<kbd>egui & accessibility</kbd>](#egui-experiment-and-accessibility) | [<kbd>Workflows & tests</kbd>](#workflows-tests-and-code) |
| [<kbd>GitHub project pages</kbd>](#github-project-pages) | [<kbd>Upstream references</kbd>](#official-upstream-reference-index) |

<a id="licensing-policies-and-community"></a>

### Licensing, policies and community

- [<kbd>Open</kbd>](LICENSE) [Brightdesk proprietary licence notice](LICENSE) — copyright, rights reserved and permissions.
- [<kbd>Open</kbd>](package.json) [Package licence metadata](package.json) — package is marked `UNLICENSED`.
- [<kbd>Open</kbd>](SECURITY.md) [Security policy](SECURITY.md) — security reporting and safe-handling boundaries.
- [<kbd>Open</kbd>](CODE_OF_CONDUCT.md) [Code of Conduct](CODE_OF_CONDUCT.md) — respectful collaboration and reporting concerns.
- [<kbd>Open</kbd>](CONTRIBUTING.md) [Contributing guide](CONTRIBUTING.md) — branch, pull-request, testing and safety expectations.
- [<kbd>Open</kbd>](SUPPORT.md) [Support guide](SUPPORT.md) — help, non-sensitive issue reports and support expectations.
- [<kbd>Open</kbd>](AGENTS.md) [Repository instructions](AGENTS.md) — repository-specific engineering and contribution guidance.

<a id="documentation-and-getting-started"></a>

### Documentation and getting started

- [<kbd>Open</kbd>](docs/README.md) [Documentation home](docs/README.md) — map of developer guides, references and source areas.
- [<kbd>Open</kbd>](docs/COMMAND_REFERENCE.md) [Command reference](docs/COMMAND_REFERENCE.md) — install, doctor, PR, issue, package, toolchain and portfolio commands.
- [<kbd>Open</kbd>](README.md#commands) [Commands in this README](README.md#commands) — quick command examples and CLI usage.
- [<kbd>Open</kbd>](bin/brightdesk-dev.mjs) [CLI entry point](bin/brightdesk-dev.mjs) — command-line entry point.
- [<kbd>Open</kbd>](package.json) [Node.js and package metadata](package.json) — scripts, runtime requirement and package configuration.
- [<kbd>Open</kbd>](.github/PULL_REQUEST_TEMPLATE.md) [Pull request template](.github/PULL_REQUEST_TEMPLATE.md) — scope, verification, documentation and safety checklist.
- [<kbd>Open</kbd>](.github/ISSUE_TEMPLATE/) [Issue templates](.github/ISSUE_TEMPLATE/) — available issue forms.
- [<kbd>Open</kbd>](.github/ISSUE_TEMPLATE/bug_report.yml) [Bug report form](.github/ISSUE_TEMPLATE/bug_report.yml) — report a reproducible problem.
- [<kbd>Open</kbd>](.github/ISSUE_TEMPLATE/feature_request.yml) [Feature request form](.github/ISSUE_TEMPLATE/feature_request.yml) — suggest a focused improvement.

<a id="portfolio-toolchain-and-language-audits"></a>

### Portfolio, toolchain and language audits

- [<kbd>Open</kbd>](config/repository-allowlist.json) [Repository allowlist](config/repository-allowlist.json) — approved Brightdesk repository scope and roles.
- [<kbd>Open</kbd>](config/toolchain-standards.json) [Approved toolchain standards](config/toolchain-standards.json) — dated version baselines and source references.
- [<kbd>Open</kbd>](docs/TOOLCHAIN_AUDIT.md) [Toolchain audit guide and results](docs/TOOLCHAIN_AUDIT.md) — method, limits and portfolio findings.
- [<kbd>Open</kbd>](docs/PACKAGE_AUDIT.md) [Package audit guide](docs/PACKAGE_AUDIT.md) — dependency declarations and lockfile inventory.
- [<kbd>Open</kbd>](docs/language-strategy.md) [Language strategy](docs/language-strategy.md) — language inventory and portfolio guidance.
- [<kbd>Open</kbd>](docs/ISSUE_TRIAGE.md) [Read-only issue triage guide](docs/ISSUE_TRIAGE.md) — issue queue, ranking and duplicate suggestions.
- [<kbd>Open</kbd>](src/portfolio-integrity.mjs) [Portfolio integrity implementation](src/portfolio-integrity.mjs) — approved inventory comparison.
- [<kbd>Open</kbd>](src/github-toolchain-audit.mjs) [Toolchain audit implementation](src/github-toolchain-audit.mjs) — read-only repository toolchain inspection.
- [<kbd>Open</kbd>](src/github-package-audit.mjs) [Package audit implementation](src/github-package-audit.mjs) — dependency manifest and lockfile inspection.
- [<kbd>Open</kbd>](tools/portfolio_audit.py) [Portfolio audit script](tools/portfolio_audit.py) and [<kbd>Open</kbd>](tools/language_inventory.py) [language inventory script](tools/language_inventory.py) — local, allowlist-scoped audit utilities.

<a id="pull-request-review-and-issue-tools"></a>

### Pull-request review and issue tools

- [<kbd>Open</kbd>](src/pull-request-status.mjs) [PR evidence classifier](src/pull-request-status.mjs) — deterministic readiness classification from supplied evidence.
- [<kbd>Open</kbd>](src/pull-request-evidence.mjs) [PR evidence reader](src/pull-request-evidence.mjs) — normalized current-head evidence collection.
- [<kbd>Open</kbd>](src/pull-request-priority.mjs) [PR prioritisation](src/pull-request-priority.mjs) — human-review ordering, not merge approval.
- [<kbd>Open</kbd>](src/pull-request-dashboard.mjs) [Local PR dashboard](src/pull-request-dashboard.mjs) — self-contained local HTML output.
- [<kbd>Open</kbd>](src/pull-request-queue-view.mjs) [PR queue view](src/pull-request-queue-view.mjs) and [<kbd>Open</kbd>](src/issue-queue-view.mjs) [issue queue view](src/issue-queue-view.mjs) — local presentation layers.
- [<kbd>Open</kbd>](src/dashboard-history.mjs) [Dashboard history store](src/dashboard-history.mjs) and [<kbd>Open</kbd>](src/dashboard-refresh.mjs) [refresh coordinator](src/dashboard-refresh.mjs) — bounded metadata history and sequential refresh.
- [<kbd>Open</kbd>](src/github-review-threads.mjs) [GitHub review-thread reader](src/github-review-threads.mjs) and [<kbd>Open</kbd>](src/github-review-rest.mjs) [REST evidence reader](src/github-review-rest.mjs) — fixed, read-only GitHub evidence access.
- [<kbd>Open</kbd>](src/issue-triage.mjs) [Issue triage implementation](src/issue-triage.mjs) — read-only issue ranking and duplicate suggestions.

<a id="egui-experiment-and-accessibility"></a>

### egui and native Developer Tools

- [<kbd>Open</kbd>](docs/research/EGUI_EVALUATION.md) [egui evaluation](docs/research/EGUI_EVALUATION.md) — architecture decision, compatibility, internal-only scope and acceptance gates.
- [<kbd>Open</kbd>](experiments/egui/README.md) [native egui application guide](experiments/egui/README.md) — launch instructions, connected CLI panels and data boundaries.
- [<kbd>Open</kbd>](docs/EGUI_INTEGRATION.md) [native egui integration guide](docs/EGUI_INTEGRATION.md) — bridge architecture, 12 read-only panels and extension rules.
- [<kbd>Open</kbd>](experiments/egui/Cargo.toml) [egui Cargo manifest](experiments/egui/Cargo.toml), [<kbd>Open</kbd>](experiments/egui/Cargo.lock) [committed Cargo.lock](experiments/egui/Cargo.lock) and [<kbd>Open</kbd>](experiments/egui/rust-toolchain.toml) [Rust toolchain pin](experiments/egui/rust-toolchain.toml) — pinned dependency and compiler selection.
- [<kbd>Open</kbd>](experiments/egui/src/app.rs) [native application](experiments/egui/src/app.rs), [<kbd>Open</kbd>](experiments/egui/src/catalog.rs) [read-only tool catalogue](experiments/egui/src/catalog.rs), [<kbd>Open</kbd>](experiments/egui/src/bridge.rs) [CLI bridge](experiments/egui/src/bridge.rs) and [<kbd>Open</kbd>](experiments/egui/src/runner.rs) [background task runner](experiments/egui/src/runner.rs).
- [<kbd>Open</kbd>](experiments/egui/tests/background_runner.rs) [repaint regression test](experiments/egui/tests/background_runner.rs), [<kbd>Open</kbd>](experiments/egui/tests/tool_catalog.rs) [tool catalogue tests](experiments/egui/tests/tool_catalog.rs) and [<kbd>Open</kbd>](experiments/egui/tests/accessibility.rs) [AccessKit UI tests](experiments/egui/tests/accessibility.rs).
- [<kbd>Open</kbd>](docs/research/EGUI_ACCESSIBILITY.md) [egui accessibility guide](docs/research/EGUI_ACCESSIBILITY.md) — AccessKit, accessible names, automated checks and manual acceptance.
- [<kbd>Open</kbd>](docs/research/EGUI_LICENSE_REVIEW.md) [egui dependency and font licence review](docs/research/EGUI_LICENSE_REVIEW.md) — exact locked dependency expressions, bundled font inputs and distribution notice gates.
- [<kbd>Open</kbd>](docs/testing/EGUI_DESKTOP_ACCEPTANCE.md) [native desktop acceptance record](docs/testing/EGUI_DESKTOP_ACCEPTANCE.md) — manual Windows, macOS and Linux launch/interaction checklist.
- [<kbd>Open</kbd>](docs/testing/EGUI_SCREEN_READER_ACCEPTANCE.md) [screen-reader acceptance record](docs/testing/EGUI_SCREEN_READER_ACCEPTANCE.md) — Windows NVDA/Narrator, macOS VoiceOver and Linux Orca.

<a id="workflows-tests-and-code"></a>

### Workflows, tests and code

- [<kbd>Open</kbd>](.github/workflows/quality.yml) [Cross-platform CLI quality workflow](.github/workflows/quality.yml) — GitHub-hosted Windows, macOS and Ubuntu checks.
- [<kbd>Open</kbd>](.github/workflows/egui-experiment.yml) [egui build and test workflow](.github/workflows/egui-experiment.yml) — GitHub-hosted native validation matrix.
- [<kbd>Open</kbd>](test/) [Regression tests](test/) — Node.js and Python test coverage.
- [<kbd>Open</kbd>](src/) [Implementation source](src/) — reusable CLI, GitHub, audit and dashboard modules.
- [<kbd>Open</kbd>](scripts/) [Developer scripts](scripts/) and [<kbd>Open</kbd>](tools/) [audit tools](tools/) — repository-maintenance and inventory utilities.
- [<kbd>Open</kbd>](config/) [Configuration](config/) — approved allowlist and toolchain standards.
- [<kbd>Open</kbd>](docs/research/) [Research documents](docs/research/) — design, evaluation and accessibility notes.

<a id="github-project-pages"></a>

### GitHub project pages

- [<kbd>Open</kbd>](https://github.com/conz20/Brightdesk-Developer-Tools/issues) [Issues](https://github.com/conz20/Brightdesk-Developer-Tools/issues)
- [<kbd>Open</kbd>](https://github.com/conz20/Brightdesk-Developer-Tools/pulls) [Pull requests](https://github.com/conz20/Brightdesk-Developer-Tools/pulls)
- [<kbd>Open</kbd>](https://github.com/conz20/Brightdesk-Developer-Tools/actions) [Actions and workflow runs](https://github.com/conz20/Brightdesk-Developer-Tools/actions)
- [<kbd>Open</kbd>](https://github.com/conz20/Brightdesk-Developer-Tools/commits/main) [Commit history](https://github.com/conz20/Brightdesk-Developer-Tools/commits/main)
- [<kbd>Open</kbd>](https://github.com/conz20/Brightdesk-Developer-Tools/branches) [Branches](https://github.com/conz20/Brightdesk-Developer-Tools/branches)

<a id="official-upstream-reference-index"></a>

### Official upstream reference index

- [<kbd>Open</kbd>](#official-upstream-references) [Official upstream references](#official-upstream-references) — Node.js, npm, Rust, Python, GitHub, egui and accessibility documentation.


<a id="official-upstream-references"></a>

### Official upstream references

These links point to the upstream documentation for the technologies used by this repository. Check version-specific notes before changing pinned dependencies.

| Area | Official reference |
| --- | --- |
| Node.js | [Node.js documentation](https://nodejs.org/docs/latest/api/) · [Node.js releases](https://nodejs.org/en/about/previous-releases) |
| npm | [npm CLI documentation](https://docs.npmjs.com/cli/v11) |
| Rust | [The Rust book](https://doc.rust-lang.org/book/) · [Rust release notes](https://doc.rust-lang.org/releases.html) |
| Cargo and rustup | [Cargo book](https://doc.rust-lang.org/cargo/) · [rustup documentation](https://rust-lang.github.io/rustup/) |
| Python | [Python documentation](https://docs.python.org/3/) |
| Git and GitHub | [Git documentation](https://git-scm.com/doc) · [GitHub Actions](https://docs.github.com/actions) · [GitHub REST API](https://docs.github.com/rest) · [GitHub GraphQL API](https://docs.github.com/graphql) |
| egui and eframe | [egui 0.38.0 release](https://github.com/emilk/egui/releases/tag/0.38.0) · [egui docs](https://docs.rs/egui/0.38.0) · [eframe docs](https://docs.rs/eframe/0.38.0) |
| Accessibility | [AccessKit](https://accesskit.dev/) · [egui accessibility guide](https://github.com/emilk/egui/blob/0.38.0/docs/accessibility.md) · [egui_kittest 0.38.0](https://docs.rs/egui_kittest/0.38.0/egui_kittest/) |

---

## Accessibility information

This repository provides an accessibility statement for its developer tools and isolated egui experiment. The current expectations, implementation evidence, known limitations and reporting process are documented in the [full accessibility statement](docs/policies/ACCESSIBILITY.md).

The documented manual checks are Windows NVDA/Narrator, macOS VoiceOver and Linux Orca. Those platform checks remain outstanding; automated widget tests do not establish complete screen-reader support.
