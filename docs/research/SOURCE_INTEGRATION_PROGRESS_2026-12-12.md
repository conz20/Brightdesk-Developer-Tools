# Source integration progress — 12 December 2026

This note records the latest evidence for two existing source-import pull requests. It does not create duplicate imports or mark an unconnected source library as a working product feature.

## To Do — Microsoft Fluent UI

- Existing import: [Brightdesk-To-Do PR #47](https://github.com/conz20/Brightdesk-To-Do/pull/47).
- Branch: `import/microsoft-fluentui-web-components-3.2.6`.
- Upstream: `@fluentui/web-components@3.2.6`, source commit `e94c027c56db4f2b5596fdcec57a2f7486c27ef0`.
- Preserved the original Fluent UI source and Microsoft MIT notice. On 12 December, a further **19 source files** were copied from that exact upstream revision into the existing PR for the button and checkbox pilot. All 19 destination Git blob hashes match their upstream source blob hashes.
- The added files complete the relative TypeScript source graph for button and checkbox: shared pattern/utilities/design-token references, component definitions, TypeScript styles/templates and registration entry points.
- Added `tests/fluentui-source-closure.test.js` to check pilot source presence, retention of the MIT notice, and resolution of every relative import inside the pinned local vendor folder. The test's expected external import boundary is `@microsoft/fast-element`.
- Added the local integration plan and provenance updates in the same PR. The Brightdesk task service and local storage remain Brightdesk-owned; no task-service or renderer code was changed.
- Current PR head: [a1ede93](https://github.com/conz20/Brightdesk-To-Do/commit/a1ede93b7ec159fe91de07c7559a9fe9d5bd533d). The latest commit includes the source-closure test and documentation updates.
- At the time of this snapshot, README freshness run #380 passed; app quality run #404 and To Do desktop installer workflow run #57 were still in progress. No completed result has been recorded for either in-progress run. No installer artifact or packaged offline launch has been confirmed.
- **Still outstanding:** pin and lock the selected pilot runtime dependency `@microsoft/fast-element`; verify its complete transitive licence/dependency closure; map Fluent tokens to Brightdesk tokens; compile and bundle locally; connect only the To Do checkbox/action-button pilot to `BrightdeskTodoService`; test keyboard/accessibility and a packaged app with networking disabled. Other copied Fluent UI component families still need their own source-closure audits.
- The added source test is not evidence of TypeScript compilation or a working runtime control.

## Planner — Microsoft Fluent UI

- Existing import: [Brightdesk-Planner PR #52](https://github.com/conz20/Brightdesk-Planner/pull/52), branch `import/microsoft-fluentui-web-components-3.2.6`.
- Upstream: Fluent UI Web Components 3.2.6, exact source revision `e94c027c56db4f2b5596fdcec57a2f7486c27ef0`.
- On 12 December, copied the same **19 additional source files** as the To Do pilot into this existing PR. They provide the shared source dependencies and the button/checkbox definition, TypeScript style, template and registration files. The Git blob hashes match those in the To Do PR and the pinned upstream content.
- Added `tests/fluentui-source-closure.test.js` with the same local relative-import and licence-presence checks as To Do.
- Updated the vendor provenance and Microsoft source import map in the same branch.
- Current PR head: [6ea8183](https://github.com/conz20/Brightdesk-Planner/commit/6ea8183ea82659b3d056b6c8c3c25a11f339135d).
- At this snapshot, README freshness run #399 passed; app-quality run #426 and Planner desktop-installer workflow run #77 were still in progress. The result of the new source-closure test is therefore not yet verified on Planner.
- **Still outstanding:** exact runtime dependency pin/lock for `@microsoft/fast-element`, transitive licence verification, Brightdesk token mapping, compile/bundle, renderer integration and offline packaged-app test. No Planner task, schedule or data logic was changed by this source-copy batch.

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

## Decks — DeckCraft

- New integration-plan PR: [Brightdesk-Decks PR #76](https://github.com/conz20/Brightdesk-Decks/pull/76), branch `research/deckcraft-engine-integration-2026-12-12`.
- Upstream source: [Storytold DeckCraft](https://github.com/storytold/deckcraft), version `0.20.0`, exact commit `720c81d951b5e74f4c3d547334a27fc89d952405`.
- The source tree is pinned centrally in [Brightdesk Engine PR #24](https://github.com/conz20/Brightdesk-Engine/pull/24), rather than copied as a second full workspace into Decks.
- Inspected candidate crate manifests: `deckcraft-model`, `deckcraft-geom`, `deckcraft-color` and `deckcraft-pptx`. These depend on Craft DrawingML and PresentationML/OPC/XML/CFB packages from `storytold/craft-libs` commit `c7f3ca30aba60683533097983e3a3a18eace6348`.
- The plan proposes a versioned shared Engine adapter and keeps Decks' Electron UI, local project storage and Brightdesk branding.
- `deckcraft-engine` is excluded initially because it directly depends on `deckcraft-pdf`. PDF conversion, upstream egui UI, apps, CLI, MCP/agent automation, updater, nightly services, media codecs and ArtCraft branding/assets are explicitly excluded.
- This is a documentation-only draft PR. No DeckCraft crate has been added to the Decks production dependency graph; no compile/test or PowerPoint parity is claimed.

## Notes — Noteriv portable utilities

- New source-intake PR: [Brightdesk-Notes PR #66](https://github.com/conz20/Brightdesk-Notes/pull/66), branch `research/noteriv-portable-notes-source-2026-12-12`.
- Upstream: [Noteriv](https://github.com/thejacedev/Noteriv), version `3.0.7`, exact commit `e91aa2b16cd8020434b1375469e443de137f1429`, MIT licence.
- Copied five portable TypeScript helper modules for frontmatter, Markdown path/link resolution, wiki links/anchors, headings/TOC, backlinks and mention detection, plus two original reference tests and one shared JSON fixture. The licence is retained. All **9/9 source, test, fixture and licence blobs** match their pinned upstream Git hashes.
- Added [the Brightdesk Notes integration plan](https://github.com/conz20/Brightdesk-Notes/blob/research/noteriv-portable-notes-source-2026-12-12/docs/NOTERIV_LOCAL_NOTES_INTEGRATION_PLAN.md), linked from root README and vendor README.
- The current Notes product is an Electron quick-note editor with Brightdesk-owned local JSON storage. These TypeScript helpers are source-only and not yet loaded by the renderer; no new production dependency or storage migration is added.
- Noteriv's React/Next.js app and Tauri backend, sync, collaboration, publishing, GitHub API/clipper, PDF, AI/network features, updater and assets are excluded. PR #66 remains draft; no notebook/wiki-link/backlink feature is claimed complete.
- Latest branch head [5fb752e](https://github.com/conz20/Brightdesk-Notes/commit/5fb752e9a136b75de493e07ba1d8768698272777); GitHub Actions results pending verification.

## Database, Forms and Lists — Microsoft/Power Fx follow-up

- **Database:** Existing Microsoft source import remains [Brightdesk-Database PR #66](https://github.com/conz20/Brightdesk-Database/pull/66). Added [POWER_FX_LOCAL_EXPRESSION_INTEGRATION_PLAN.md](https://github.com/conz20/Brightdesk-Database/blob/import/microsoft-fluentui-web-components-3.2.6/docs/POWER_FX_LOCAL_EXPRESSION_INTEGRATION_PLAN.md). The current local table/field/row schema is preserved; a calculated-field feature is only a proposal.
- **Forms:** Existing source import remains [Brightdesk-Forms PR #65](https://github.com/conz20/Brightdesk-Forms/pull/65). Added [POWER_FX_FORM_LOGIC_INTEGRATION_PLAN.md](https://github.com/conz20/Brightdesk-Forms/blob/import/microsoft-fluentui-web-components-3.2.6/docs/POWER_FX_FORM_LOGIC_INTEGRATION_PLAN.md). The existing local question and response workflow is unchanged; conditional visibility, validation rules and calculated answers are future proposals.
- **Lists:** Existing source import remains [Brightdesk-Lists PR #42](https://github.com/conz20/Brightdesk-Lists/pull/42). Added [POWER_FX_CALCULATED_COLUMNS_INTEGRATION_PLAN.md](https://github.com/conz20/Brightdesk-Lists/blob/import/microsoft-fluentui-web-components-3.2.6/docs/POWER_FX_CALCULATED_COLUMNS_INTEGRATION_PLAN.md). The current local list and column schema is preserved; calculated columns are only a proposal.
- Power Fx source is C#/.NET, not directly callable from the Electron/Node renderer. All three plans require dependency/licence review, a self-contained offline packaging proof and a versioned Brightdesk Engine adapter before any runtime use. If the .NET runtime footprint or NativeAOT compatibility is unsuitable, keep Power Fx as reference and consider a smaller Brightdesk-owned deterministic evaluator.
- Fluent UI remains source-only until its complete FAST/token/utility dependency closure is pinned, bundled locally and tested. These PRs are still existing Microsoft-source intake PRs, not separate duplicate imports.
- The Database and Forms branches both contained ExcelJS 4.4.0 with vulnerable nested `unzipper@0.10.14`. The same targeted `exceljs.unzipper` override to `0.12.5` was committed to both, retaining ExcelJS 4.4.0. Both updated app-quality workflows passed: Database **192 tests, 190 passed, 0 failed**; Forms **195 tests, 193 passed, 0 failed**. Both passed `npm ci`, licence verification, release preflight and `npm audit --audit-level=high`. Platform installer-build and release jobs were skipped; no installers were produced.
- Lists PR #42's current app-quality, README and installer checks failed. The workflow log endpoint did not return the job logs, so the specific failure cause has not been verified. Do not assume it is caused by the documentation-only plan or change dependencies without the logs.

## Common-Libs — shared local JSON storage

- Canonical source: [Brightdesk-Common-Libs](https://github.com/conz20/Brightdesk-Common-Libs), `src/browser/json-storage.js`, exact Git blob `c32eed522d283bcf24aeda25729c79f655b37497`.
- Verified exact matching product-local copies in Brightdesk Pages, Sheets, Decks, Notes, Database, Forms, Planner and To Do: **8/8 copies match the current Common-Libs main source hash**.
- Each of those eight products loads `vendor/brightdesk-common-libs/json-storage.js` before `app.js`, and its app code calls the `BrightdeskCommonLibs` API. This is local vendoring; no package-registry or network load is used by customers.
- Lists has existing [PR #14](https://github.com/conz20/Brightdesk-Lists/pull/14) and [PR #15](https://github.com/conz20/Brightdesk-Lists/pull/15) for the same storage integration. Do not create another source-copy PR. The earlier duplicate PR #44 remains closed and is not used.
- The Common-Libs source consumer check is now reconciled. Product schemas, migration rules and user-facing data logic remain product-owned.

## Shared repository source reconciliation

- [Brightdesk Common-Libs](https://github.com/conz20/Brightdesk-Common-Libs): eight current product `main` branches (Pages, Sheets, Decks, Notes, Database, Forms, Planner and To Do) contain the exact canonical `json-storage.js` source blob `c32eed522d283bcf24aeda25729c79f655b37497`. Each app loads it locally before its app script and calls the shared API. Lists adoption remains in existing PRs #14/#15; no duplicate was created.
- [Brightdesk Design System](https://github.com/conz20/Brightdesk-Design-System): all nine eligible product repositories carry an identical `src/motion.css` copy (blob `c10b65eb8cf09ddaea8a874e45f88dcff6f4bc58`). The Design System's smaller motion-primitives file is different, and product-specific `design-system.css` files intentionally vary. Do not overwrite product motion files; split common primitives from suite/product animation rules in a reviewed pilot first.
- Full details: [Shared runtime component reconciliation](SHARED_RUNTIME_COMPONENT_RECONCILIATION_2026-12-12.md).


## Microsoft Fluent UI — nine-product source batch

This is the latest cross-product refresh and supersedes the older workflow snapshots above.

The same 19 additional files were copied byte-for-byte from Microsoft Fluent UI Web Components 3.2.6 at commit `e94c027c56db4f2b5596fdcec57a2f7486c27ef0` into the existing Microsoft import PRs for all nine in-scope products:

| Product | Existing PR | Latest source batch / lockfile state | Latest observed checks |
| --- | --- | --- | --- |
| Pages | [#286](https://github.com/conz20/Brightdesk-Pages/pull/286) | 19-file button/checkbox closure, source test, `unzipper@0.12.5` override and lock | Latest head: 585 tests, 583 passed, 2 skipped, 0 failed; source test, `npm ci`, licence, lockfile verification, README and archive checks passed; installer validation succeeded; platform build/publish skipped |
| Sheets | [#77](https://github.com/conz20/Brightdesk-Sheets/pull/77) | 19-file closure, source test, `unzipper@0.12.5` override and lock | 382 tests: 380 passed, 2 skipped, 0 failed; `npm ci`, licence verification and `npm audit --audit-level=high` passed; the audit still reports moderate dependency findings; platform build/publish skipped |
| Decks | [#74](https://github.com/conz20/Brightdesk-Decks/pull/74) | 19-file closure, source test, `unzipper@0.12.5` override and lock | 203 tests: 201 passed, 2 skipped, 0 failed; source test, `npm ci`, licence verification and high-severity audit passed; platform build/publish skipped |
| Notes | [#64](https://github.com/conz20/Brightdesk-Notes/pull/64) | 19-file closure, source test, `unzipper@0.12.5` override and lock | Latest README and installer checks queued; no completed test result for this refreshed head |
| Database | [#66](https://github.com/conz20/Brightdesk-Database/pull/66) | 19-file closure and source test; targeted `unzipper@0.12.5` override/lock already present | 194 tests: 192 passed, 2 skipped, 0 failed; `npm ci`, licences and high-severity audit passed; platform build/publish skipped |
| Forms | [#65](https://github.com/conz20/Brightdesk-Forms/pull/65) | 19-file closure and source test; targeted `unzipper@0.12.5` override/lock already present | 195 tests: 193 passed, 2 skipped, 0 failed; `npm ci`, licences and high-severity audit passed; platform build/publish skipped |
| Lists | [#42](https://github.com/conz20/Brightdesk-Lists/pull/42) | 19-file closure and source test; lock already uses `unzipper@0.12.5` | App-quality, README and installer checks failed; GitHub did not provide job logs, so the cause and source-test result are unverified |
| Planner | [#52](https://github.com/conz20/Brightdesk-Planner/pull/52) | 19-file closure and source test; lock already uses `unzipper@0.12.5` | 243 tests: 225 passed, 18 skipped, 0 failed; source test, README, app-quality and installer validation passed; platform build/publish skipped |
| To Do | [#47](https://github.com/conz20/Brightdesk-To-Do/pull/47) | 19-file closure and source test; lock already uses `unzipper@0.12.5` | 243 tests: 225 passed, 18 skipped, 0 failed; source test, README, app-quality and installer validation passed; platform build/publish skipped |

Across all nine products, ExcelJS remains pinned at 4.4.0 and its nested `unzipper` dependency is now locked to 0.12.5. This replaces the older nested 0.10.14 copy found in Pages, Notes, Sheets and Decks; Sheets and Decks' high-severity audit checks then passed, with moderate findings remaining in Sheets. The change follows the `unzipper` path-traversal advisory [GHSA-2756-j7rr-9464](https://github.com/advisories/GHSA-2756-j7rr-9464), which identifies affected releases through 0.12.3 and a 0.12.4 fix. The products use 0.12.5.

The source-closure test checks that the selected button/checkbox files exist, the upstream MIT notice remains present, and each relative TypeScript import resolves locally. It does **not** compile TypeScript or establish runtime use. The selected source graph's only external import is `@microsoft/fast-element`; that package is not yet pinned/locked in these products. No Fluent UI renderer integration, Brightdesk token adapter, local bundle or offline packaged-app launch has been completed. Other Fluent UI control families still need their own dependency-closure audits.

All nine PRs remain draft/open and unmerged. Successful installer-validation jobs must not be confused with produced installers: platform build and publishing jobs were skipped in the runs described above.
## Current status and boundaries

| Work item | Source preserved | Brightdesk data/UI groundwork | Third-party runtime connected | Latest verification |
| --- | --- | --- | --- | --- |
| Microsoft Fluent UI in To Do | Yes, open PR #47; 19-file button/checkbox source closure | Existing task service kept separate; source-closure test added | No | 243 tests: 225 passed, 18 skipped, 0 failed; README, app-quality, high-severity audit and installer validation passed; platform builds skipped |
| Microsoft Fluent UI in Pages | Yes, open PR #286; 19-file source closure | Existing Pages UI preserved; no renderer integration | No | 585 tests: 583 passed, 2 skipped, 0 failed; source test, npm ci, licence, lockfile, README and archive checks passed; platform builds skipped |
| Microsoft Fluent UI in Sheets | Yes, open PR #77; 19-file source closure | Existing sheet model preserved; no renderer integration | No | 382 tests: 380 passed, 2 skipped, 0 failed; closure test, npm ci, licences and high-severity audit passed; moderate findings remain; platform builds skipped |
| Microsoft Fluent UI in Decks | Yes, open PR #74; 19-file source closure | Existing slide model preserved; no renderer integration | No | 203 tests: 201 passed, 2 skipped, 0 failed; closure test, npm ci, licences and high-severity audit passed; platform builds skipped |
| Microsoft Fluent UI in Notes | Yes, open PR #64; 19-file source closure | Existing note model preserved; no renderer integration | No | Updated lockfile; latest README and installer checks queued |
| Microsoft Fluent UI in Planner | Yes, open PR #52; 19-file source closure | Existing planner/task model preserved; no renderer integration | No | 243 tests: 225 passed, 18 skipped, 0 failed; closure test, README, app-quality and installer validation passed; platform builds skipped |
| Frappe Gantt in Planner | Yes, open PR #54; 10/10 source hashes match | Schedule model, adapter and date editor | Local UMD timeline wired in PR | 231 passed, 18 skipped, 0 failed; Rust/native, release, dependency-audit and 371-package licence checks passed; installer builds skipped |
| GridCraft spreadsheet source in Sheets | Yes, open PR #79; 964 source files plus MIT/Apache-2.0/NOTICE | Integration plan and seven-crate calculation pilot identified | No | 381 tests, 379 passed, 0 failed; npm ci, licences, release preflight and high-severity audit passed; 14 moderate findings remain; installer builds skipped |
| WordCraft source in Pages | Yes, open PR #285; 489/489 selected source files | Integration plan; shared-engine boundary and no-PDF scope documented | No | Curated snapshot only; no Pages runtime build or parity claim |
| DeckCraft source for Decks | Yes, pinned centrally in Engine PR #24 | Product-specific selective-reuse plan in Decks PR #76 | No | Plan only; no Decks runtime build or PPTX parity claim |
| Noteriv portable note utilities in Notes | Yes, open PR #66; 9/9 source/test/fixture/licence hashes match | Integration plan; current quick-note data preserved | No | README freshness and app-quality checks queued; validation pending |
| Power Fx/Fluent UI in Database | Microsoft source and 19-file Fluent UI button/checkbox closure in PR #66 | Calculated-field plan; schema unchanged | No | 194 tests: 192 passed, 2 skipped, 0 failed; closure test, npm ci, licences and high-severity audit passed; platform builds skipped |
| Power Fx/Fluent UI in Forms | Microsoft source and 19-file Fluent UI button/checkbox closure in PR #65 | Local form-rule plan; response flow unchanged | No | 195 tests: 193 passed, 2 skipped, 0 failed; closure test, npm ci, licences and high-severity audit passed; platform builds skipped |
| Power Fx/Fluent UI in Lists | Microsoft source and 19-file Fluent UI button/checkbox closure in PR #42 | Calculated-column plan; list schema unchanged | No | Current quality, README and installer checks failed; job logs unavailable, so closure-test result and cause remain unverified |
| Common-Libs JSON storage | Exact canonical helper in 8 product repos | Lists adoption in existing PRs #14/#15 | Yes, in 8 products | All 8 helper blobs match current Common-Libs main SHA; each local script loads before app.js |
| Design System motion CSS | Identical local copy in 9 eligible products | Base primitives and product/suite animations still need separation | Yes, local CSS in all 9 | Product motion files match each other; not byte-identical to the smaller Design System primitive file |

These PRs remain open and unmerged. The Fluent UI runtime integration is not complete. Planner's timeline source and CI checks are complete, but it is not release-ready until a packaged app is launched offline and tested. GridCraft remains an isolated source snapshot with no runtime integration. WordCraft remains a curated source snapshot with no Pages runtime integration; PDF conversion remains excluded.

Brightdesk retains its own branding, colours, icons and fonts. Preserve upstream MIT notices. Customer runtime remains local/offline; package registry access is used only in development/build pipelines, never by the installed app.

The 29-repository tracker remains the portfolio scope register. Brightdesk Workspace remains deliberately outside this source-copy work; no Workspace or Google Gemini files were opened, used, or changed.


## 10. Source integrity manifest and latest verification — 12 December 2026

All nine existing Fluent UI import branches now contain the same `SOURCE_MANIFEST.json` and the same corrected `tests/fluentui-source-closure.test.js`. The manifest records Microsoft Fluent UI Web Components `3.2.6`, upstream commit `e94c027c56db4f2b5596fdcec57a2f7486c27ef0`, MIT licensing, and the Git blob SHA for each of the 25 selected shared/button/checkbox source files. The test recomputes Git blob IDs from the local file bytes, checks the exact manifest file set, checks the Microsoft MIT notice, and verifies the button/checkbox relative imports stay within the local vendor folder. All nine repos have identical manifest blob `8afcec7070b39f788c07c3fdb97862665dac7ec7` and test blob `494d01c87213983ab5390b549d7485fa1a0c24e9`.

Latest exact-head workflow evidence after correcting the test's import-matching expressions:

| Product | Current source-test / quality evidence | Installer evidence |
|---|---|---|
| Pages PR #286 | `npm ci` and `npm test` passed; dependency lock, README and archive checks passed | Installer validation passed; platform build and publishing skipped |
| Sheets PR #77 | `npm ci`, licence verification and `npm test` passed; README passed | Platform build and publishing skipped |
| Decks PR #74 | `npm ci`, licence verification and `npm test` passed; README passed | Platform build and publishing skipped |
| Notes PR #64 | Source manifest/test committed; latest README and installer jobs remain queued | No completed test result or installer build verified |
| Database PR #66 | `npm ci`, licence verification and `npm test` passed; README passed | Platform build and publishing skipped |
| Forms PR #65 | `npm ci`, licence verification and `npm test` passed; README passed | Platform build and publishing skipped |
| Lists PR #42 | Quality workflow recorded failure; job logs were unavailable, so the source-test result is unverified. The README workflow was also reported as failed, but its job endpoint still showed queued on recheck; treat that result as unresolved | Installer validation recorded failure; reason unverified; no installer build verified |
| Planner PR #52 | Full app-quality job passed: Rust formatting/lint/tests/native build, application tests and release preflight; README passed | Installer validation and high-severity audit passed; platform build and publishing skipped |
| To Do PR #47 | Full app-quality job passed: Rust formatting/lint/tests/native build, application tests and release preflight; README passed | Installer validation and high-severity audit passed; platform build and publishing skipped |

All nine PRs remain open/draft and unmerged. Passing application tests confirms the source-hash test is included in the successful `npm test` runs above; it does not compile or load Fluent UI controls. No new installers are claimed: platform build/publish jobs were skipped. The selected source graph still has an unresolved runtime dependency (`@microsoft/fast-element`), and no local bundle, Brightdesk theme mapping, renderer integration, or network-disabled packaged-app launch has been verified. Workspace and Google Gemini remain outside this work; no Workspace repository was accessed or changed.


## 11. FAST runtime dependency qualification — 12 December 2026

The 25-file Fluent UI button/checkbox source graph imports `@microsoft/fast-element` as its only external module. Microsoft `microsoft/fast` at commit `cc7d9f5c47f8cd36c9b1cd5fc7058db33f8bb2a6` has `packages/fast-element/package.json` (blob `b873eae50763545d2732c39242524009ad6c5ad2`) declaring version `3.1.4`, MIT licensing and no dependencies/peer dependencies/optional dependencies. The current npm catalogue result surfaced version `3.1.0` and zero dependencies. Because the repository package version and npm listing differ, the published tarball and integrity hash are not yet verified. Do not add a floating range, assume 3.1.4 is published, or change any product package manifest/lockfile until an exact published 3.x tarball can be verified. The To Do integration plan records this gate. This does not change the finding that FAST is needed for the selected component graph, and it is not permission to load from a CDN.


## 12. Expanded Fluent UI source closure — 12 December 2026

The nine existing product import branches now contain an identical, hash-pinned 59-file Microsoft Fluent UI Web Components source closure at upstream commit `e94c027c56db4f2b5596fdcec57a2f7486c27ef0` (package version `3.2.6`, MIT). It covers the button, checkbox, text input, dialog, dropdown, listbox and option component families plus their shared helpers and styles. Dropdown's dependency graph includes its listbox and option companions, direction/language/idle-callback/unique-ID helpers and the typography partials; it is not represented as a standalone component without those dependencies.

All nine repositories have the same manifest blob `bd7b06cb6cd4438da9a9be2294eaf9cca2ec8b0f` and test blob `24bc006783b56f699418df183db6795c650a546a`. The test recomputes Git blob hashes for all 59 files, checks the exact file set and MIT notice, verifies that relative imports resolve inside the local vendor directory, and enforces that `@microsoft/fast-element` is the sole external import in the selected graph.

Latest exact-head CI evidence after the expanded source closure was committed:

| Product / PR | Latest verification | Status |
|---|---|---|
| Pages #286 | `npm ci`, `npm test`, dependency lock check, README and archive validation passed | Passed |
| Sheets #77 | Lock verification, `npm ci`, MIT licence verification, `npm test`, release preflight and high-severity audit passed | Passed |
| Decks #74 | Lock verification, `npm ci`, MIT licence verification, `npm test`, release preflight and high-severity audit passed | Passed |
| Notes #64 | README and desktop workflow queued at last check | Pending |
| Database #66 | Lock verification, `npm ci`, MIT licence verification, `npm test`, release preflight and high-severity audit passed | Passed |
| Forms #65 | Lock verification, `npm ci`, MIT licence verification, `npm test`, release preflight and high-severity audit passed | Passed |
| Lists #42 | App quality, README freshness and installer-validation workflows failed; one annotation each, but the log blobs were unavailable (GitHub returned BlobNotFound) | Failed; root cause not verified |
| Planner #52 | Rust formatting/lint/tests/native build, application tests requiring native engine, release configuration, high-severity audit and README checks passed | Passed |
| To Do #47 | Rust formatting/lint/tests/native build, application tests requiring native engine, release configuration, high-severity audit and README checks passed | Passed |

For every green workflow above, actual platform installer build and publishing jobs were skipped; no installer artifact or release is claimed. The 59-file check verifies source provenance and local import paths. It does not yet compile the Fluent UI TypeScript, bundle FAST, connect components to any product renderer, apply Brightdesk-owned theme tokens, or demonstrate a packaged app running with networking disabled. The FAST Element published version and package integrity remain unverified; no FAST dependency has been added to product manifests or lockfiles. Keep these PRs open/draft until the dependency and actual runtime integration gates are satisfied.

All nine PRs remain open/draft and unmerged. Workspace is excluded under the user's explicit instruction; no Workspace repository or Google Gemini code was accessed, changed or used as a source or destination.
