# Source integration progress — 12 December 2026

This note records the next engineering review after the portfolio source-copy tracker was created. It updates two existing source-import pull requests; it does not create duplicate intake PRs or mark either import as a working feature.

## To Do — Microsoft Fluent UI

- Existing import: [Brightdesk-To-Do PR #47](https://github.com/conz20/Brightdesk-To-Do/pull/47).
- Branch: `import/microsoft-fluentui-web-components-3.2.6`.
- Upstream package: `@fluentui/web-components@3.2.6), source commit `e94c027c56db4f2b5596fdcec57a2f7486c27ef0`.
- The PR preserves selected Microsoft TypeScript, HTML templates, CSS and the MIT notice.
- Added [the local integration plan](https://github.com/conz20/Brightdesk-To-Do/blob/import/microsoft-fluentui-web-components-3.2.6/docs/FLUENT_UI_LOCAL_INTEGRATION_PLAN.md) and linked it from the product README.
- The upstream package manifest declares `@fluentui/tokens`, `tslib`, `@microsoft/fast-element` and `@microsoft/focusgroup-polyfill` runtime/peer relationships. The full exact dependency lock, notices and offline browser bundle are still outstanding.
- The To Do task service and local storage remain Brightdesk-owned. The imported Microsoft source is not loaded by the renderer yet.
- Latest documented commit: [e4f7093](https://github.com/conz20/Brightdesk-To-Do/commit/e4f709303c563299531fb933c26cdc66878c4507).
- No workflow run or commit status was returned for this latest documentation commit during this review. Runtime and product tests have not been claimed.

## Planner — Frappe Gantt

- Existing import: [Brightdesk-Planner PR #54](https://github.com/conz20/Brightdesk-Planner/pull/54).
- Branch: `vendor/frappe-gantt-1.2.2`.
- Upstream package: `frappe-gantt@1.2.2), source commit `5c83708d300a99d9142edea0d4d52f421e3a2e68`.
- The PR preserves the upstream JavaScript modules, CSS, MIT licence and exact source provenance.
- Added [the local integration plan](https://github.com/conz20/Brightdesk-Planner/blob/vendor/frappe-gantt-1.2.2/docs/FRAPPE_GANTT_LOCAL_INTEGRATION_PLAN.md) and linked it from the vendored source README.
- The upstream package manifest exports browser/ESM distributions and a stylesheet, but the source-only PR does not include the built distribution. Its manifest lists no runtime dependencies; the release package and exact output still need verification.
- Brightdesk Planner tasks currently have an optional due date but no scheduled start/end date pair. The plan therefore requires explicit start/end fields, preserves existing unscheduled tasks, and forbids deriving dates from creation timestamps.
- The Gantt component mutates task objects while preparing chart data. A tested adapter must pass copied task objects, and all date edits must save through `BrightdeskPlannerService`.
- Latest documented commit: [7cd2af8](https://github.com/conz20/Brightdesk-Planner/commit/7cd2af8880ff693c67b345cb675f6a3d4f3a20dc).
- No workflow run or commit status was returned for this latest documentation commit during this review. Runtime and product tests have not been claimed.

## Current status and boundaries

| Work item | Source preserved | Runtime wired | Tests / packaging verified |
| --- | --- | --- | --- |
| Microsoft Fluent UI in To Do | Yes, in open PR #47 | No | No new verification reported |
| Frappe Gantt in Planner | Yes, in open PR #54 | No | No new verification reported |

Neither PR has been merged. No customer-facing feature is marked complete. The next implementation work must first add a complete local dependency/bundle path for Fluent UI and a date-safe task adapter plus local distribution for Frappe Gantt.

The Brightdesk brand remains original. Upstream MIT notices must be retained. No Microsoft-hosted runtime, account, Graph API, cloud service or CDN is permitted by the offline product boundary.

The existing 29-repository portfolio tracker remains the source of truth for the full repository inventory and the rest of the source-copy programme. The Workspace repository remains outside this source-copy work; no Workspace/Gemini files are included, read or changed by this update.
