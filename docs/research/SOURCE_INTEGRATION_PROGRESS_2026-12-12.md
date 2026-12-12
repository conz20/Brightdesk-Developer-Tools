# Source integration progress — 12 December 2026

This note records the latest evidence for two existing source-import pull requests. It does not create duplicate imports or mark an unconnected source library as a working product feature.

## To Do — Microsoft Fluent UI

- Existing import: [Brightdesk-To-Do PR #47](https://github.com/conz20/Brightdesk-To-Do/pull/47).
- Branch: `import/microsoft-fluentui-web-components-3.2.6`.
- Upstream: `@fluentui/web-components@3.2.6`, source commit `e94c027c56db4f2b5596fdcec57a2f7486c27ef0`.
- Preserved selected Microsoft TypeScript, HTML templates, CSS and the MIT notice.
- Added [the local integration plan](https://github.com/conz20/Brightdesk-To-Do/blob/import/microsoft-fluentui-web-components-3.2.6/docs/FLUENT_UI_LOCAL_INTEGRATION_PLAN.md) and linked it from the product README.
- The upstream manifest declares `@fluentui/tokens`, `tslib`, `@microsoft/fast-element` and `@microsoft/focusgroup-polyfill` runtime/peer relationships. The exact dependency lock, all notices and offline browser bundle remain outstanding.
- The Brightdesk task service and local storage remain Brightdesk-owned. The imported Microsoft source is not loaded by the renderer.
- Latest documented commit: [e4f7093](https://github.com/conz20/Brightdesk-To-Do/commit/e4f709303c563299531fb933c26cdc66878c4507).
- App quality, native-engine validation and README freshness checks passed. The platform installer-build and publishing jobs were skipped; no installer artifacts were produced. These checks do not prove Fluent UI runtime integration.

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

- Existing source import: [Brightdesk-Sheets PR #79](https://github.com/conz20/Brightdesk-Sheets/pull/79), branch \`integration/gridcraft-source-import-2026-12-12\`.
- Upstream: [Storytold GridCraft](https://github.com/storytold/gridcraft), commit \`a13d6261ae6585032c7150415f3609950eda4cc7\`, version \`0.20.0\`.
- The PR preserves 964 upstream text files under \`vendor/gridcraft/\`, plus Brightdesk provenance and import notes, with original MIT/Apache-2.0 licence texts and NOTICE.
- Added [the Brightdesk integration plan](https://github.com/conz20/Brightdesk-Sheets/blob/integration/gridcraft-source-import-2026-12-12/docs/GRIDCRAFT_BRIGHTDESK_INTEGRATION_PLAN.md) and linked it from the product README and import notes.
- Manifest review identifies a seven-crate calculation/model pilot: \`core\`, \`formula\`, \`functions\`, \`numfmt\`, \`math\`, \`model\`, \`calc\`. It keeps the upstream native UI, apps, MCP/automation/control, updater, sandbox and packaging out of Brightdesk runtime adoption.
- The broader GridCraft \`engine\` and \`xlsx\` crates pull multiple external \`craft-libs\` Git dependencies. The workspace also pins Storytold egui/winit forks. Those revisions require their own source, licence, security and dependency review before use.
- No GridCraft crate has been added to Brightdesk's production dependency graph. No compile/test success for the imported code is claimed. The source import and integration plan remain draft.

## Current status and boundaries

| Work item | Source preserved | Brightdesk data/UI groundwork | Third-party runtime connected | Latest verification |
| --- | --- | --- | --- | --- |
| Microsoft Fluent UI in To Do | Yes, open PR #47 | Existing task service kept separate | No | Quality, engine validation and README passed; installer builds skipped |
| Frappe Gantt in Planner | Yes, open PR #54; 10/10 source hashes match | Schedule model, adapter and date editor | Local UMD timeline wired in PR | 231 passed, 18 skipped, 0 failed; Rust/native, release, dependency-audit and 371-package licence checks passed; installer builds skipped |
| GridCraft spreadsheet source in Sheets | Yes, open PR #79; 964 source files plus MIT/Apache-2.0/NOTICE | Integration plan and seven-crate calculation pilot identified | No | Source import only; no GridCraft build or tests claimed |

These PRs remain open and unmerged. The Fluent UI runtime integration is not complete. Planner's timeline source and CI checks are complete, but it is not release-ready until a packaged app is launched offline and tested. GridCraft remains an isolated source snapshot with no runtime integration.

Brightdesk retains its own branding, colours, icons and fonts. Preserve upstream MIT notices. Customer runtime remains local/offline; package registry access is used only in development/build pipelines, never by the installed app.

The 29-repository tracker remains the portfolio scope register. Brightdesk Workspace remains deliberately outside this source-copy work; no Workspace or Google Gemini files were opened, used, or changed.
