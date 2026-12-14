# Brightdesk open-source source-reuse catalogue

**Review date:** 12 December 2026  
**Scope:** all ten approved Brightdesk customer products  
**Status:** initial source/licence inventory. This change does not import upstream application code.

## Purpose and boundaries

Brightdesk should reuse suitable public source code rather than recreate every capability from zero. This register maps public source projects to product destinations and records the checks required before code is copied or added as a dependency. The goal is familiar, capable desktop productivity software with Brightdesk's own brand and local-first behaviour.

- Do not break into systems, bypass access controls, obtain private repositories or copy unpublished/proprietary source.
- Public GitHub visibility is not an open-source licence. Reuse only code whose exact licence permits the intended copying, modification and distribution.
- Retain copyright notices, licence texts, NOTICE files, attribution and required third-party acknowledgements.
- A repository-level licence may not cover fonts, icons, images, templates, sample files, datasets, trademarks or dependencies. Check each relevant file and asset rule.
- Do not copy Microsoft, ArtCraft or other third-party logos, product icons, brand artwork, fonts, screenshots, templates or proprietary interface assets. Brightdesk product names, marks, icons and visual system stay original.
- Do not add telemetry, ads, accounts, subscriptions, hosted collaboration, remote customer-document processing, cloud storage or cloud sync. Customer apps must continue to work locally and offline.
- Keep product-specific UI and behaviour in each product repository. Evaluate shared native document, spreadsheet and presentation engines in Brightdesk Engine through its versioned Node-API boundary; do not put entire third-party app workspaces in Common Libraries. Common Libraries remains for small neutral shared primitives. Keep the portfolio inventory here in Developer Tools.
- Keep exactly ten customer products. Brightdesk-AI remains internal engineering tooling; Brightdesk-Wiki remains help/documentation.

## Microsoft-published repositories and references

The supplied [Microsoft GitHub organisation repository directory](https://github.com/orgs/microsoft/repositories) is the broad starting point. Searches of Microsoft's public repositories found SDKs, samples and tools, but not the complete commercial source code for Word, Excel, PowerPoint, OneNote, Forms, Lists, Planner or To Do.

| Source | Licence / scope | Brightdesk use and destination | Notes |
|---|---|---|---|
| [Open XML SDK](https://github.com/dotnet/Open-XML-SDK) | MIT | DOCX, XLSX and PPTX package/markup handling — Pages, Sheets, Decks | High-value file-format engine, not a complete Office editor. It is .NET, so requires an intentional native/sidecar or interop design for Electron. Retain .NET Foundation/contributor notice. |
| [Fluent UI](https://github.com/microsoft/fluentui) | MIT code; referenced fonts/icons have separate terms | Accessible component patterns, menus, dialogs, toolbars, tabs, tables and focus behaviour — Brightdesk Design System | Useful component source/reference. Do not assume Microsoft fonts/icons are covered by the code licence. Keep Brightdesk tokens and assets. |
| [Monaco Editor](https://github.com/microsoft/monaco-editor) | MIT | SQL, formula/expression and code editor surface — Database, Sheets, Workspace | Candidate editor, not a database or spreadsheet engine. Test Electron worker packaging and offline loading. |
| [Office Add-in samples](https://github.com/OfficeDev/Office-Add-in-samples) | MIT | Ribbon commands, task panes, document interaction and host patterns — Pages, Sheets, Decks | Samples/reference only. Brightdesk must not require an installed Office host or Office runtime. |
| [Advanced Formula Environment](https://github.com/microsoft/advanced-formula-environment) | MIT | Formula editor, named functions, ranges and LAMBDA workflow — Sheets | Excel add-in, not a standalone calculation engine. Check host dependencies before selecting code. |
| [Power Fx](https://github.com/microsoft/Power-Fx) | MIT | Spreadsheet-like formula language, compiler/interpreter, table and record formulas — Sheets, Forms, Lists, Database | Strong formula/logic engine candidate. The compiler is C#/.NET, so it needs a deliberate local bridge; it is not a drop-in JavaScript package. Retain Microsoft copyright notice. |
| [Office Online test tools and documentation](https://github.com/microsoft/Office-Online-Test-Tools-and-Documentation) | Public Microsoft repository; check file-level licences | Office web integration and test ideas — Developer Tools research | Reference first; not every document or test asset is necessarily reusable code. |
| [Power Apps samples](https://github.com/microsoft/PowerApps-Samples) | MIT | Form/component examples and data-entry patterns — Forms, Lists, Workspace | Sample code, not the Power Apps product. Many examples assume Dataverse or Power Platform services; use only isolated, locally adaptable samples. |

Key Microsoft technical references:
- [Word, Excel and PowerPoint standards](https://learn.microsoft.com/openspecs/office_standards): ODF and Open XML standards documentation, including ECMA-376 / ISO/IEC-29500.
- [Open XML formats and file extensions](https://support.microsoft.com/office/open-xml-formats-and-file-name-extensions).

## Non-Microsoft source candidates

| Source | Licence / scope | Product destination | Assessment |
|---|---|---|---|
| [WordCraft](https://github.com/storytold/wordcraft) | MIT OR Apache-2.0 for covered code | Pages | Strong Rust document-model, layout, DOCX/OOXML and editing source candidate. Large multi-crate workspace with pinned shared craft-libs dependencies. ArtCraft name, wordmark and brand files are trademarks outside the code licence; per-file assets have their own attributions. |
| [GridCraft](https://github.com/storytold/gridcraft) | MIT OR Apache-2.0 for covered code | Sheets | Strong Rust workbook, formula, calculation, XLSX and chart engine candidate. Multiple crates and pinned shared ArtCraft libraries. Review all dependencies and asset licences. |
| [DeckCraft](https://github.com/storytold/deckcraft) | MIT OR Apache-2.0 for covered code | Decks | Strong Rust presentation/PPTX, DrawingML, rendering, theme, animation and media candidate. Multi-crate workspace with pinned shared libraries. Exclude ArtCraft brand assets. |
| [Grist Core](https://github.com/gristlabs/grist-core) | Apache-2.0 Community Edition | Database, Lists, Sheets | Relational spreadsheet/database with formulas and views. Large Python/TypeScript codebase with server-oriented architecture; inspect desktop/local mode and remove hosted-service assumptions. |
| [AFFiNE](https://github.com/toeverything/AFFiNE) | MIT for currently available Community Edition; Enterprise Edition is separate | Workspace, Notes, Planner | Workspace pages, block documents, notes and boards. Audit the CE tree, dependencies, network/sync/backend assumptions; do not use unpublished Enterprise code. |
| [Noteriv](https://github.com/thejacedev/Noteriv) | MIT; Jace copyright notice must be retained | Notes, Workspace | Local Markdown, wiki-links, graph, canvas and filesystem notes. Rust + Tauri with a Next.js desktop shell. Upstream also has GitHub/WebDAV sync, token storage and web services; only local editing/storage modules are candidates for Brightdesk. |
| [Super Productivity](https://github.com/super-productivity/super-productivity) | MIT | To Do, Planner | Offline-first personal tasks, due dates, timeboxing, timers and daily planning. Upstream describes itself as personal focused work, not team project management. |
| [TanStack Table](https://github.com/TanStack/table) | MIT | Lists, Database, Sheets | Headless table state, sorting, filtering, grouping, pagination and selection. Check React/framework fit; it is not a complete visual grid. |
| [Form.io JavaScript](https://github.com/formio/formio.js) | MIT for formio.js; separate [Form.io API core](https://github.com/formio/formio) is OSL-3.0 | Forms | Consider only the MIT front-end renderer/SDK after dependency review. Do not mistake the OSL-3.0 API engine for MIT or add Form.io hosting. Store responses in Brightdesk's local data layer. |
| [DBO Studio](https://github.com/dbo-studio/dbo) | Reported MIT; verify exact files and dependencies | Database | Secondary candidate for SQL editor, table browser and query builder. Project is under active development; verify maturity and licence before reuse. |

### Not default copy candidates

Formbricks and OpnForm have AGPL core code and separate enterprise boundaries; do not treat them as MIT. SurveyJS separates its MIT form library from a separately licensed Survey Creator. DBeaver has many dependencies with different licences. These can be feature references pending a separate licence review, not wholesale-copy targets.

## Source-to-product map

| Brightdesk app | Main source candidates | Microsoft references | Key checks |
|---|---|---|---|
| Pages | WordCraft engine crates via Brightdesk Engine; Open XML SDK | Fluent UI, Office Add-in samples, OOXML specs | Rust integration, document model, DOCX round-trip, layout/rendering, notices |
| Sheets | GridCraft calculation/model crates via Brightdesk Engine; Grist; TanStack Table; Power Fx | Advanced Formula Environment, Open XML SDK | Formula engine, workbook model, XLSX, charts, Rust bridge, dependency graph |
| Decks | DeckCraft model/PPTX crates via Brightdesk Engine; Open XML SDK | Fluent UI, Office Add-in samples, PresentationML specs | PPTX fidelity, rendering, media, animation, Rust bridge |
| Notes | Noteriv, AFFiNE CE | Fluent UI patterns | Local file model, pages/sections, search, backlinks, attachments, offline |
| Database | Grist, DBO Studio, Monaco, TanStack Table | Fluent UI | Local engine, SQL, schema editor, import/export, sandboxing, backups |
| Forms | Form.io JavaScript (MIT part only) | Fluent UI, Office Add-in samples | Builder/renderer, local response store, validation, accessibility, OSL boundary |
| Lists | TanStack Table, Grist | Fluent UI | Custom fields, views, filtering/grouping, local record store, import/export |
| Planner | Super Productivity, AFFiNE CE | Fluent UI | Project/bucket/board model, dependencies, milestones, timeline; personal-vs-team scope |
| To Do | Super Productivity | Fluent UI | Recurrence, reminders, priorities, daily planning, local notifications |
| Workspace | AFFiNE CE, Noteriv, TanStack Table | Fluent UI, Office workflow examples | Local pages/blocks, embedded notes/tasks/lists, links, attachments, offline search |

No public Storytold/ArtCraft NoteCraft repository was found in the organisation search made for this review. This does not prove that no comparable project exists elsewhere.

## Brightdesk compatibility findings

The inspected product manifests show Electron/JavaScript shells. Existing common dependencies already include packages such as docx, exceljs, pptxgenjs, jszip, mammoth and fast-xml-parser; compare current coverage before adding duplicate format libraries.

Lists, Planner, To Do and Workspace already contain Rust source and native build/test scripts. The inspected Pages, Sheets, Decks, Notes, Database and Forms products are primarily Electron/JavaScript today.

Brightdesk Engine is the existing shared native-engine destination: its current repository contains Rust core/language crates and a Node-API adapter for Electron/Node consumers. Its README currently marks production approval as not granted for the present language-engine integration. Treat it as the proposed integration boundary for future cross-product Rust engines, not as a production-approved document or spreadsheet service.

Therefore:
- WordCraft, GridCraft and DeckCraft are not drop-in npm packages. They are Rust workspaces with many internal crates and pinned Git dependencies.
- Their build graphs depend on shared craft-libs revisions; copying just the app repository may not be enough to build it.
- Prefer evaluating document/workbook/presentation engine crates separately from upstream UI and branding. A full Rust UI replacement would be a major architecture change.
- Open XML SDK is C#/.NET and needs an intentional integration design.
- JavaScript editor/table libraries must be tested in Electron with workers, file loading, keyboard support, accessibility and offline packaging. Monaco documents a worker limitation for pages loaded from file://, so the Electron integration must explicitly solve worker loading without weakening security.
- Do not introduce remote services, accounts, cloud databases, telemetry or hosted AI into customer apps.

## Required import process

1. Record upstream repository, exact commit SHA, copied paths and intended Brightdesk destination.
2. Inspect licence, NOTICE, ATTRIBUTION, per-file asset terms and every transitive dependency.
3. Exclude trademarks, brand files, logos, icons, fonts, screenshots, templates and datasets unless their own terms expressly permit redistribution.
4. Copy a limited, useful code slice—not unrelated app shells, CI credentials, signing configuration or hosted-service code.
5. Adapt to Brightdesk's shell, privacy, local storage, cross-platform and offline requirements.
6. Add upstream licence/attribution files and a provenance record (URL, pinned commit, paths, SPDX licence, notices, exclusions and modifications).
7. Align manifests, lockfiles, native build configuration, offline packaging and release checks. Pin sources; do not depend on moving branches.
8. Add regression, compatibility, import/export, accessibility, security, performance and offline tests.
9. Run relevant product CI against the exact PR head. Mark unverified platform work as pending.
10. Keep product-specific implementation in its own repository; promote only small stable neutral primitives to Common Libraries.

## Recommended implementation order

1. **Sheets:** evaluate GridCraft engine crates first (formula, model, calculation, XLSX and chart slices); do not start by importing its UI.
2. **Pages:** evaluate WordCraft document/format crates; reconcile existing Pages reference documents with the approved open-source reuse direction.
3. **Decks:** evaluate DeckCraft model and PPTX import/export before rendering/animation.
4. **Forms:** assess MIT Form.io JavaScript package and connect it to Brightdesk local response storage.
5. **Database and Lists:** assess Grist and TanStack Table while excluding hosted/server behaviour.
6. **Notes and Workspace:** compare Noteriv and AFFiNE Community Edition for local-first modules.
7. **Planner and To Do:** compare Super Productivity task/planning modules and build Brightdesk-native project-board features where needed.

This is a source-evaluation priority, not a claim that any listed code is already integrated.

## Supporting Brightdesk infrastructure

The ten product source map is only part of the portfolio scope. The shared support repositories also have their own research and release-integration requirements. See [Supporting repository research and integration map](SUPPORTING_REPOSITORY_INTEGRATION_MAP.md) for the documented roles, current implementation evidence and consumer/release gates of Brightdesk-Design-System, Type-Preview, Release-Tools, Printing, Resource-Delivery, Fonts, Developer-Tools, Voice, Assets, Common-Libs, Extensions, Common-Actions, Engine and Localization. These remain engineering infrastructure, not extra customer products.

## Review status

This is an initial source inventory, not a legal opinion, full dependency audit or blanket approval to redistribute every file in these repositories. Re-fetch upstream commits and inspect all selected code and dependencies immediately before import.

The first implementation PR must record the source commit and file list, licence graph, excluded assets, offline behaviour, test evidence, current-head CI and remaining risks.

## Direct source links

- [Microsoft repository directory](https://github.com/orgs/microsoft/repositories)
- [Open XML SDK](https://github.com/dotnet/Open-XML-SDK)
- [Fluent UI](https://github.com/microsoft/fluentui)
- [Monaco Editor](https://github.com/microsoft/monaco-editor)
- [Office Add-in samples](https://github.com/OfficeDev/Office-Add-in-samples)
- [Advanced Formula Environment](https://github.com/microsoft/advanced-formula-environment)
- [Microsoft Power Fx](https://github.com/microsoft/Power-Fx)
- [Microsoft Power Apps samples](https://github.com/microsoft/PowerApps-Samples)
- [WordCraft](https://github.com/storytold/wordcraft)
- [GridCraft](https://github.com/storytold/gridcraft)
- [DeckCraft](https://github.com/storytold/deckcraft)
- [Grist Core](https://github.com/gristlabs/grist-core)
- [AFFiNE](https://github.com/toeverything/AFFiNE)
- [Noteriv source repository](https://github.com/thejacedev/Noteriv)
- [Super Productivity](https://github.com/super-productivity/super-productivity)
- [TanStack Table](https://github.com/TanStack/table)
- [Form.io JavaScript](https://github.com/formio/formio.js)
- [DBO Studio](https://github.com/dbo-studio/dbo)
