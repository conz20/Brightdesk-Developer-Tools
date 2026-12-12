# Source integration progress — 12 December 2026

This note records the latest engineering review of two existing source-import pull requests. It does not create duplicate intake PRs or mark an unfinished runtime integration as a working feature.

## To Do — Microsoft Fluent UI

- Existing import: [Brightdesk-To-Do PR #47](https://github.com/conz20/Brightdesk-To-Do/pull/47).
- Branch: \`import/microsoft-fluentui-web-components-3.2.6\`.
- Upstream package: \`@fluentui/web-components@3.2.6\), source commit \`e94c027c56db4f2b5596fdcec57a2f7486c27ef0\`.
- The PR preserves selected Microsoft TypeScript, HTML templates, CSS and the MIT notice.
- Added [the local integration plan](https://github.com/conz20/Brightdesk-To-Do/blob/import/microsoft-fluentui-web-components-3.2.6/docs/FLUENT_UI_LOCAL_INTEGRATION_PLAN.md) and linked it from the product README.
- The upstream package manifest declares \`@fluentui/tokens\`, \`tslib\`, \`@microsoft/fast-element\` and \`@microsoft/focusgroup-polyfill\` runtime/peer relationships. The full exact dependency lock, notices and offline browser bundle are still outstanding.
- The To Do task service and local storage remain Brightdesk-owned. The imported Microsoft source is not loaded by the renderer yet.
- Latest documented commit: [e4f7093](https://github.com/conz20/Brightdesk-To-Do/commit/e4f709303c563299531fb933c26cdc66878c4507).
- Latest-head verification: app quality **success**, To Do installer workflow **success**, README freshness **success**. These checks validate the current PR head's repository quality gates; they do not prove Fluent UI runtime integration.

## Planner — Frappe Gantt

- Existing import: [Brightdesk-Planner PR #54](https://github.com/conz20/Brightdesk-Planner/pull/54).
- Branch: \`vendor/frappe-gantt-1.2.2\`.
- Upstream package: \`frappe-gantt@1.2.2\), source commit \`5c83708d300a99d9142edea0d4d52f421e3a2e68\`.
- The PR preserves the upstream JavaScript modules, CSS, MIT licence and exact source provenance.
- Added [the local integration plan](https://github.com/conz20/Brightdesk-Planner/blob/vendor/frappe-gantt-1.2.2/docs/FRAPPE_GANTT_LOCAL_INTEGRATION_PLAN.md) and linked it from the vendored source README.
- The Planner service now supports optional, validated schedule start/end dates and a copy-safe \`toGanttTasks\` adapter. Legacy tasks remain unscheduled; dates are not fabricated from creation timestamps or due dates.
- Focused local test run: \`node --test tests/planner-service.test.js\` — **10 passed, 0 failed**. The new tests cover legacy records, date pairs/order, invalid dates, categorical progress mapping and copy isolation.
- The upstream package manifest exports browser/ESM distributions and a stylesheet, but the source-only PR does not include the built distribution. Its manifest lists no runtime dependencies; the release package and exact output still need verification.
- The Gantt component is not loaded by the renderer. Planner still needs user-editable schedule-date controls, a timeline view, local distribution/bundling, date-change persistence tests and packaged offline verification.
- Latest Planner branch commit: [7d40b42](https://github.com/conz20/Brightdesk-Planner/commit/7d40b4250588fc8f97dd50fe4d4553235c27b022).
- Latest-head app-quality, installer and README checks were queued/in progress at the last check; they are not yet recorded as passing.

## Current status and boundaries

| Work item | Source preserved | Data/service groundwork | Runtime UI connected | Latest verification |
| --- | --- | --- | --- | --- |
| Microsoft Fluent UI in To Do | Yes, in open PR #47 | Not changed | No | Quality, installer and README checks passed |
| Frappe Gantt in Planner | Yes, in open PR #54 | Optional dates and tested adapter added | No | Focused 10-test local suite passed; CI queued/in progress |

Neither PR has been merged. No customer-facing timeline or Fluent UI feature is marked complete. The next implementation work is to bundle the complete Fluent UI dependencies locally and connect the selected controls; for Planner, it is to add date-entry and timeline UI using the tested adapter.

The Brightdesk brand remains original. Upstream MIT notices must be retained. No Microsoft-hosted runtime, account, Graph API, cloud service or CDN is permitted by the offline product boundary.

The existing 29-repository portfolio tracker remains the source of truth for the full repository inventory and the rest of the source-copy programme. The Workspace repository remains outside this source-copy work; no Workspace/Gemini files are included, read or changed by this update.
