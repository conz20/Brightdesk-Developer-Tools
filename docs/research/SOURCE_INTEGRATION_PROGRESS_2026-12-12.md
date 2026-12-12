# Source integration progress — 12 December 2026

This note records the latest evidence for two existing source-import pull requests. It does not create duplicate imports or mark an unconnected source library as a working product feature.

## To Do — Microsoft Fluent UI

- Existing import: [Brightdesk-To-Do PR #47](https://github.com/conz20/Brightdesk-To-Do/pull/47).
- Branch: `import/microsoft-fluentui-web-components-3.2.6`.
- Upstream: `@fluentui/web-components@3.2.6`, source commit `e94c027c56db4f2b5596fdcec57a2f7486c27ef0`.
- Preserved selected Microsoft TypeScript, HTML templates, CSS and the MIT notice.
- Added [the local integration plan](https://github.com/conz20/Brightdesk-To-Do/blob/import/microsoft-fluentui-web-components-3.2.6/docs/FLUENT_UI_LOCAL_INTEGRATION_PLAN.md) and linked it from the product README.
- The upstream manifest declares `@fluentui/tokens`, `tslib`, `@microsoft/fast-element` and `@microsoft/focusgroup-polyfill` runtime/peer relationships. Exact pins, the dependency lock, all notices and an offline browser bundle remain outstanding.
- A source-level dependency-closure audit was added to the same PR on 12 December. It found missing shared modules (`fluent-design-system`, `patterns/start-end`, multiple `utils` modules), missing `listbox`/`label` component dependencies, missing TypeScript template/style sources, and missing button/checkbox definition files. The current source snapshot is therefore not self-contained or compile-ready.
- The Brightdesk task service and local storage remain Brightdesk-owned. The imported Microsoft source is not loaded by the renderer. No dependency or runtime integration changes have been made.
- Latest documented commit: [9a093ad](https://github.com/conz20/Brightdesk-To-Do/commit/9a093adfe5c3ac7e08a48008224b3b5e6b351ecc), which updates the integration plan only.
- App quality, native-engine validation and README freshness checks passed on the prior source-import head `e4f7093`. The new documentation commit `9a093ad` has no workflow runs or combined statuses reported at the time of this update, so its checks are unverified. The platform installer-build and publishing jobs were skipped on the prior head; no installer artifacts were produced. None of these checks proves Fluent UI runtime integration.

## Planner — Frappe Gantt

- Existing import: [Brightdesk-Planner PR #54](https://github.com/conz20/Brightdesk-Planner/pull/54).
- Branch: `vendor/frappe-gantt-1.2.2`.
- Upstream: `frappe-gantt@1.2.2\), source commit `5c83708d300a99d9142edea0d4d52f421e3a2e68`.
- The 9 JavaScript/CSS source files and MIT licence file match their upstream Git blob hashes: **10/10 exact matches**.
- The published npm package `frappe-gantt@1.2.2` is now pinned in the Brightdesk `package.json` and `package-lock.json`, including the npm integrity hash and MIT licence. The package declares no runtime dependencies.
- Added [the local integration plan](https://github.com/conz20/Brightdesk-Planner/blob/vendor/frappe-gantt-1.2.2/docs/FRAPPE_GANTT_LOCAL_INTEGRATION_PLAN.md) and recorded the distribution package hash in `src/vendor/frappe-gantt/UPSTREAM.json`.
- The Planner service supports optional, validated `startDate` and `endDate` pairs and a copy-safe `toGanttTasks` adapter. Legacy tasks remain unscheduled; no date is inferred from creation time or `dueDate`.
- The task form has optional date inputs; task cards have a keyboard-operable schedule-edit dialog and scheduled/unscheduled labels.
- The Planner board's **Show timeline** view loads the classic UMD script and CSS from the installed app's local `node_modules`, only when opened. The chart is read-only, uses detached task objects, escapes task titles and lists unscheduled tasks separately. There is no CDN or remote runtime request.
- Electron security is kept intact: `BrowserWindow.loadFile()`, `sandbox: true`, `nodeIntegration: false`, `script-src 'self'` and `connect-src 'none'`. Direct ESM imports from the local `file://` renderer are not used.
- The latest UMD integration commit [efa1a03](https://github.com/conz20/Brightdesk-Planner/commit/efa1a03fa423c9e65d36fd1ff5e832de1896c115) passed all current app-quality, installer-validation and README checks.
- The full Node test run reported **249 tests, 231 passed, 18 skipped, 0 failed**. The new tests for pinned local UMD/CSS loading and read-only CSP policy passed.
- Rust formatting, lint, unit tests and native build passed. Release configuration passed. The high-severity dependency audit passed. Licence verification passed for **371 installed packages**, including the new Frappe package. The lockfile was verified with 371 entries.
- Installer validation completed successfully, but actual platform installer-build and release-publishing jobs were skipped. No new installer artifacts were produced. The packaged offline runtime still needs an actual launch test.

## Sheets — GridCraft

- Existing source import: [Brightdesk-Sheets PR #79](https://github.com/conz20/Brightdesk-Sheets/pull/79), branch `integration/gridcraft-source-import-2026-12-12`.
- Upstream: [Storytold GridCraft](https://github.com/storytold/gridcraft), commit `a13d6261ae6585032c7150415f3609950eda4cc7`, version `0.20.0`.
- The PR preserves 964 upstream text files under `vendor/gridcraft/`, plus Brightdesk provenance and import notes, with original MIT/Apache-2.0 licence texts and NOTICE.
- Added [the Brightdesk integration plan](https://github.com/conz20/Brightdesk-Sheets/blob/integration/gridcraft-source-import-2026-12-12/docs/GRIDCRAFT_BRIGHTDESK_INTEGRATION_PLAN.md) and linked it from the product README and import notes.
- Manifest review identifies a seven-crate calculation/model pilot: `core`, `formula`, `functions`, `numfmt`, `math`, `model`, `calc`. It keeps the upstream native UI, apps, MCP/automation/control, updater, sandbox and packaging out of Brightdesk runtime adoption.
- The broader GridCraft `engine` and `xlsx` crates pull multiple external `craft-libs` Git dependencies. The workspace also pins Storytold egui/winit forks. Those revisions require their own source, licence, security and dependency review before use.
- Fixed the initial Rust toolchain check so `vendor/gridcraft`'s upstream Rust 1.95 manifest does not redefine Brightdesk's Rust 1.100.1 policy; a regression test now distinguishes vendored code from Brightdesk-owned Rust.
- The ExcelJS 4.4.0 dependency tree contained vulnerable nested `unzipper@0.10.14`. Added a targeted `exceljs.unzipper` override to `0.12.5` without downgrading ExcelJS. GitHub CI passed lock verification, `npm ci`, licence checks, **381 tests (379 passed, 0 failed)**, release preflight and `npm audit --audit-level=high`.
- The audit still reports **14 moderate** dependency findings, including the old `glob` 7.x chain; there are no high-severity findings. A risky cross-major `glob` override was not applied.
- Platform installer-build and release-publishing jobs were skipped. No installers were produced. No GridCraft Rust crate build/test is claimed; the source import remains draft.

## Pages — WordCraft

- Existing source import: [Brightdesk-Pages PR #285](https://github.com/conz20/Brightdesk-Pages/pull/285), branch `import/wordcraft-core-snapshot-2026-12-12`.
- Upstream: [Storytold WordCraft](https://github.com/storytold/wordcraft), version `0.21.0`, tree `286aa144262585486645b852ae64dd36ece6478b`.
- The curated import preserves 489/489 selected source/test files across document model, geometry, fonts, layout, DOCX, legacy DOC, format conversion, rendering and keyboard control crates.
- MIT/Apache-2.0 licence texts, NOTICE and attribution inventory are retained. Supporting Craft libraries are pinned to `823197fcff9ec689f6e09abca9d6976f64f06f84`; English proofing data is pinned to `02f5956811881daad9ea25c87501671b1e140a97`.
- Added [the Brightdesk Pages integration plan](https://github.com/conz20/Brightdesk-Pages/blob/import/wordcraft-core-snapshot-2026-12-12/docs/WORDCRAFT_BRIGHTDESK_INTEGRATION_PLAN.md), linked from the README and vendor dependency/provenance notes.
- The plan proposes a separate shared Brightdesk Engine adapter. It keeps Pages' existing Electron/editor/file/recovery path intact and gates DOCX mapping on round-trip tests.
- The upstream PDF-dependent `engine` crate is retained only as reference source and excluded from the curated workspace. No PDF conversion is added. OFL reference fonts and proofing packs remain isolated pending individual licensing/product-use review.
- No WordCraft runtime feature is integrated and no Pages parity is claimed. PR #285 remains open and unmerged.

## Current status and boundaries

| Work item | Source preserved | Brightdesk data/UI groundwork | Third-party runtime connected | Latest verification |
| --- | --- | --- | --- | --- |
| Microsoft Fluent UI in To Do | Yes, open PR #47 | Existing task service kept separate; source-closure audit now recorded | No | Prior head: quality/engine/README passed; installer builds skipped. Audit-doc head: checks not yet reported |
| Frappe Gantt in Planner | Yes, open PR #54; 10/10 source hashes match | Schedule model, adapter and date editor | Local UMD timeline wired in PR | 231 passed, 18 skipped, 0 failed; Rust/native, release, dependency-audit and 371-package licence checks passed; installer builds skipped |
| GridCraft spreadsheet source in Sheets | Yes, open PR #79; 964 source files plus MIT/Apache-2.0/NOTICE | Integration plan and seven-crate calculation pilot identified | No | 381 tests, 379 passed, 0 failed; npm ci, licences, release preflight and high-severity audit passed; 14 moderate findings remain; installer builds skipped |
| WordCraft source in Pages | Yes, open PR #285; 489/489 selected source files | Integration plan; shared-engine boundary and no-PDF scope documented | No | Curated snapshot only; no Pages runtime build or parity claim |

These PRs remain open and unmerged. The Fluent UI runtime integration is not complete. Planner's timeline source and CI checks are complete, but it is not release-ready until a packaged app is launched offline and tested. GridCraft remains an isolated source snapshot with no runtime integration. WordCraft remains a curated source snapshot with no Pages runtime integration; PDF conversion remains excluded.

Brightdesk retains its own branding, colours, icons and fonts. Preserve upstream MIT notices. Customer runtime remains local/offline; package registry access is used only in development/build pipelines, never by the installed app.

The 29-repository tracker remains the portfolio scope register. Brightdesk Workspace remains deliberately outside this source-copy work; no Workspace or Google Gemini files were opened, used, or changed.
