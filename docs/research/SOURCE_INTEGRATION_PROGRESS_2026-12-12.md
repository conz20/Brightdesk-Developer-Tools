# Source integration progress — 12 December 2026

This note records the latest evidence for two existing source-import pull requests. It does not create duplicate imports or mark an unconnected source library as a working product feature.

## To Do — Microsoft Fluent UI

- Existing import: [Brightdesk-To-Do PR #47](https://github.com/conz20/Brightdesk-To-Do/pull/47).
- Branch: \`import/microsoft-fluentui-web-components-3.2.6\`.
- Upstream: \`@fluentui/web-components@3.2.6\`, source commit \`e94c027c56db4f2b5596fdcec57a2f7486c27ef0\`.
- Preserved selected Microsoft TypeScript, HTML templates, CSS and the MIT notice.
- Added [the local integration plan](https://github.com/conz20/Brightdesk-To-Do/blob/import/microsoft-fluentui-web-components-3.2.6/docs/FLUENT_UI_LOCAL_INTEGRATION_PLAN.md) and linked it from the product README.
- The upstream manifest declares \`@fluentui/tokens\`, \`tslib\`, \`@microsoft/fast-element\` and \`@microsoft/focusgroup-polyfill\` runtime/peer relationships. The exact dependency lock, all notices and offline browser bundle remain outstanding.
- The Brightdesk task service and local storage remain Brightdesk-owned. The imported Microsoft source is not loaded by the renderer.
- Latest documented commit: [e4f7093](https://github.com/conz20/Brightdesk-To-Do/commit/e4f709303c563299531fb933c26cdc66878c4507).
- App quality, native-engine validation and README freshness checks passed. The platform installer-build and publishing jobs were skipped; this did not produce installer artifacts. These checks do not prove Fluent UI runtime integration.

## Planner — Frappe Gantt

- Existing import: [Brightdesk-Planner PR #54](https://github.com/conz20/Brightdesk-Planner/pull/54).
- Branch: \`vendor/frappe-gantt-1.2.2\`.
- Upstream: \`frappe-gantt@1.2.2\`, source commit \`5c83708d300a99d9142edea0d4d52f421e3a2e68\`.
- The original 9 JavaScript/CSS source file blobs and the MIT licence blob were checked against \`UPSTREAM.json\`; all **10 of 10** hashes match.
- Added [the local integration plan](https://github.com/conz20/Brightdesk-Planner/blob/vendor/frappe-gantt-1.2.2/docs/FRAPPE_GANTT_LOCAL_INTEGRATION_PLAN.md) and linked it from the vendor README.
- The Planner service supports optional, validated \`startDate\` and \`endDate\` pairs and a copy-safe \`toGanttTasks\` adapter. Legacy tasks remain unscheduled; no date is inferred from creation time or \`dueDate\`.
- The Planner task form has optional start/end date inputs. Existing task cards have a keyboard-operable native schedule-edit dialog and distinguish scheduled from unscheduled tasks.
- GitHub app-quality run for commit [5eeb311](https://github.com/conz20/Brightdesk-Planner/commit/5eeb31188c19ac36d942ba7e0803374a6d8f98c6) passed. The full Node test output reported **248 tests, 230 passed, 18 skipped, 0 failed**; all four Planner schedule UI regression tests passed.
- The same quality run passed Rust formatting/lint/tests/native build, release configuration and high-severity dependency audit. Licence verification passed for 370 installed packages.
- The installer validation job passed, but the platform installer-build matrix and release-publishing jobs were skipped; no new platform installer artifacts were produced.
- Important renderer constraint: Planner uses Electron \`BrowserWindow.loadFile()\`, \`sandbox: true\`, \`nodeIntegration: false\` and a restrictive Content Security Policy. Direct ESM imports from the local \`file://\` renderer are not used. The Gantt chart itself is **not loaded** by the app.
- The next chart-integration step is to obtain and verify the exact 1.2.2 UMD browser distribution and CSS, bundle both locally, then test the packaged app offline without weakening Electron security. No CDN, remote runtime or package-registry download at customer runtime is permitted.
- Latest source/provenance restoration commit: [ef3e616](https://github.com/conz20/Brightdesk-Planner/commit/ef3e616767322b3d6cdadc3f5d6087e8cb5869af). The README update followed at [5eeb311](https://github.com/conz20/Brightdesk-Planner/commit/5eeb31188c19ac36d942ba7e0803374a6d8f98c6).

## Current status and boundaries

| Work item | Source preserved | Brightdesk data/UI groundwork | Third-party runtime connected | Verification |
| --- | --- | --- | --- | --- |
| Microsoft Fluent UI in To Do | Yes, open PR #47 | Existing task service kept separate | No | Quality, engine validation and README passed; installer builds skipped |
| Frappe Gantt in Planner | Yes, open PR #54; 10/10 upstream hashes match | Schedule fields, adapter and date editor added | No | 230 passed, 18 skipped, 0 failed; Rust/native and licence checks passed; installer builds skipped |

Neither PR has been merged. No customer-facing Fluent UI or Gantt chart feature is marked complete. Continue with verified local bundles and product-level tests before marking either source integration complete.

Brightdesk retains its own branding, colours, icons and fonts. Preserve upstream MIT notices. No Microsoft-hosted runtime, account, Graph API, cloud service or CDN is permitted by the offline product boundary.

The 29-repository tracker remains the portfolio scope register. Brightdesk Workspace remains deliberately outside this source-copy work; no Workspace or Google Gemini files were opened, used, or changed.
