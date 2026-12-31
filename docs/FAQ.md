# Frequently asked questions

This page answers common questions about Brightdesk Developer Tools. For the command syntax and full options, use the [Command reference](COMMAND_REFERENCE.md). For known setup and command problems, use the [Troubleshooting guide](TROUBLESHOOTING.md).

## What is Brightdesk Developer Tools?

It is an internal engineering toolkit for the people who develop and maintain Brightdesk. It provides a command-line interface and supporting tools for local project checks, pull-request review, issue triage, repository inventory, package and toolchain audits, language inventory and selected portfolio checks.

It is not a customer-facing application and is not one of Brightdesk's ten customer products.

## What is it not?

It is not a replacement for a product repository's own build, tests or release process. It does not make a product complete, approve a pull request, merge code, or certify an installer simply because an audit command has run.

The optional egui application is an isolated engineering experiment, not a customer product or a released Brightdesk application.

## Is Brightdesk-AI part of this tool?

No. Brightdesk-AI is a separate Brightdesk engineering repository. AI-specific prompts, orchestration and autonomous development workflows belong there. Developer Tools does not create a second AI control plane.

## Which repositories can it inspect?

GitHub-backed portfolio commands use the checked-in `config/repository-allowlist.json` and are intended to inspect only the approved Brightdesk repository inventory. The expected inventory is 29 repositories, including the Suite, exactly ten customer products, Brightdesk-AI and engineering repositories.

The allowlist is a dated snapshot and can become out of date. In particular, the repository's 7 December 2026 allowlist snapshot lists Developer Tools as private, while GitHub reported it as public on 12 December 2026. Treat visibility and portfolio-integrity results as needing a fresh owner-authenticated check until that mismatch is reconciled. Do not guess or silently edit expected visibility.

## Does it change the repositories it inspects?

The inspection commands use read-only access for monitored repositories. They do not push commits, create branches or pull requests, submit reviews, change labels, merge changes, publish releases or alter settings in those repositories.

There are two local or narrowly scoped exceptions:

- `prs --cache` and `prs --clear-cache` create or remove the disposable pull-request cache on the computer where the command runs.
- `prs --refresh-history` writes limited, validated review metadata to the dedicated history path in the Developer Tools repository. It does not write to monitored repositories.

GitHub currently reports the Developer Tools repository as public. The history branch and saved records must therefore be treated as public. Store only public-safe metadata there. Never store credentials, customer information, private source, private issue details or confidential review content.

## Do I need a GitHub login?

No login is needed for local checks after the required dependencies are installed. Commands that read live GitHub information or refresh saved history require an authenticated GitHub CLI session with the required access.

Use `gh auth status` to check the active GitHub CLI identity. Never paste an access token into an issue, terminal transcript, chat or documentation.

## Which tools and versions do I need?

- Node.js **26.14.0 LTS** for the JavaScript CLI and its test suite.
- Python **3.15.2** for the Python inventory and portfolio-audit tools.
- GitHub CLI (`gh`) for live GitHub commands.
- Rust **1.100.1** only for the optional egui experiment.

The exact versions are recorded in `.node-version`, `.python-version`, `experiments/egui/rust-toolchain.toml` and `config/toolchain-standards.json`.

## What does the project doctor check?

The doctor inspects local project metadata such as the README, package manifest, Node.js version declarations, dependency lockfiles, test-script presence, Rust toolchain files where applicable and GitHub Actions workflow files.

It does not install packages, run the inspected project's scripts or prove that the project builds. See [Project doctor](COMMAND_REFERENCE.md#project-doctor).

## What do the pull-request tools do?

They collect approved pull-request evidence, classify the current evidence, rank items for human attention, show review-thread counts and produce a self-contained local HTML overview. The ranking and dashboard are decision-support tools for a person.

They do not approve or merge pull requests. Stale, inaccessible, incomplete or missing information must remain visible as incomplete rather than being treated as a pass.

## What is the difference between the cache and history?

The cache is a short-lived local copy of a pull-request queue. It is stored on the computer running the command and can be cleared with `prs --clear-cache`. Cached records can be stale.

History is the durable set of validated summary records in the dedicated GitHub history location. `prs --history` reads saved records. `prs --refresh-history` is the explicit operation that reads current evidence and writes allowed summary metadata. Because the repository is currently public, do not put confidential information in history.

## Does an audit pass mean a product is ready to release?

No. Package and toolchain audits are inventories and review aids. Static inspection cannot prove that a native compiler, application, installer or uninstaller works. Release readiness requires the product's own exact-head tests, native builds, installation checks and acceptance evidence.

A missing or inaccessible repository is not an empty repository. An unknown result is not a pass.

## Why are the MIT License and Licensing guide separate?

The root `LICENSE` file contains the complete MIT licence text for original materials in this repository. `LICENSING.md` explains how that licence relates to third-party software, fonts, images, icons, attribution and required notices. One does not replace the other.

## Where are the other guides?

Open the separate [More documentation index](../MORE.md). It links to Accessibility, support, technical guides, research, issue templates, source code, tests, workflows and repository activity.
