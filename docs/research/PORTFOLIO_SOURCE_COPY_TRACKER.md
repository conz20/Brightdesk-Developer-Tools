# Brightdesk 29-repository source-copy tracker

**Snapshot:** 12 December 2026  
**Portfolio size:** 29 repositories  
**Purpose:** track source reuse and integration across the whole Brightdesk portfolio without creating duplicate copies or confusing customer products with supporting infrastructure.

## 1. Scope and protected boundary

The portfolio contains exactly 29 repositories. The customer product count remains exactly ten. Brightdesk-AI is internal engineering only; Brightdesk-Archives is archive/backup/restore infrastructure; Brightdesk-Resource-Delivery is private shared infrastructure; Brightdesk-Services is optional owner-operated infrastructure; Wiki is documentation, not a product.

**Workspace protection:** the Brightdesk-Workspace repository is not accessed, inspected, modified or used as a source/destination in this work. No Google Gemini-related files or features are touched. The portfolio inventory records its existence only so the 29-repository count remains accurate.

## 2. Full 29-repository inventory

| # | Repository | Portfolio role | Current source-copy focus |
|---:|---|---|---|
| 1 | Brightdesk-suite | Suite shell / customer entry point | Shared shell and design-system consumers; preserve suite-only navigation |
| 2 | Brightdesk-Pages | Customer product | Microsoft Fluent UI + Open XML sources; WordCraft |
| 3 | Brightdesk-Sheets | Customer product | Microsoft Fluent UI + Open XML + Power Fx; GridCraft |
| 4 | Brightdesk-Decks | Customer product | Microsoft Fluent UI + Open XML; DeckCraft |
| 5 | Brightdesk-Notes | Customer product | Microsoft Fluent UI; local notes/workspace alternatives |
| 6 | Brightdesk-Database | Customer product | Microsoft Fluent UI + Power Fx; local database alternatives |
| 7 | Brightdesk-Forms | Customer product | Microsoft Fluent UI + Power Fx; MIT form-builder libraries |
| 8 | Brightdesk-AI | Private internal engineering only | Not a customer product; no customer runtime dependency |
| 9 | Brightdesk-Lists | Customer product | Microsoft Fluent UI + Power Fx; Common-Libs shared storage |
| 10 | Brightdesk-Planner | Customer product | Microsoft Fluent UI; offline planning and timeline sources |
| 11 | Brightdesk-To-Do | Customer product | Microsoft Fluent UI; offline task-management sources |
| 12 | Brightdesk-Workspace | Customer product; excluded from this source-copy scope | **No files copied or modified** |
| 13 | Brightdesk-Fonts | Shared infrastructure | Font source provenance, licences and offline font packs |
| 14 | Brightdesk-Localization | Shared infrastructure | Translation/dictionary catalogues and language-pack provenance |
| 15 | Brightdesk-Engine | Shared native infrastructure | WordCraft, GridCraft and DeckCraft engine-source qualification |
| 16 | Brightdesk-Design-System | Shared UI infrastructure | Canonical tokens, shell, reusable controls and shared component intake |
| 17 | Brightdesk-Common-Libs | Shared code infrastructure | JSON storage and other neutral reusable contracts |
| 18 | Brightdesk-Common-Actions | Shared CI infrastructure | Reusable repository quality and validation actions |
| 19 | Brightdesk-Developer-Tools | Portfolio engineering/audit infrastructure | Source-copy tracker, exact-head evidence and compliance checks |
| 20 | Brightdesk-Extensions | Shared extension infrastructure | Permission-first extension contracts; no unreviewed runtime |
| 21 | Brightdesk-Wiki | Help/documentation | Product and developer documentation, not a customer product |
| 22 | Brightdesk-Release-Tools | Shared release infrastructure | Release manifest and artifact-integrity checks |
| 23 | Brightdesk-Services | Optional owner-operated infrastructure | Never a customer runtime dependency |
| 24 | Brightdesk-Type-Preview | Shared typography infrastructure | Local system-font discovery and face preview |
| 25 | Brightdesk-Assets | Shared original asset repository | Brightdesk-owned artwork, icons and verified screenshot evidence |
| 26 | Brightdesk-Printing | Shared printing infrastructure | Local OS print discovery/submission contracts |
| 27 | Brightdesk-Voice | Shared speech infrastructure | Local voice capture/recognition foundations |
| 28 | Brightdesk-Archives | Backup/restore infrastructure | Archive scope excludes backing itself up |
| 29 | Brightdesk-Resource-Delivery | Private resource-delivery infrastructure | Signed official Brightdesk language/font/model resource packs |

## 3. Existing Microsoft source-copy pull requests

The following nine customer-product repositories already have open source-import PRs for the same pinned Microsoft Fluent UI Web Components source revision:

| Product repository | PR | Microsoft Fluent UI version | Upstream commit | Current state |
|---|---:|---:|---|---|
| Pages | [#286](https://github.com/conz20/Brightdesk-Pages/pull/286) | 3.2.6 | `e94c027c56db4f2b5596fdcec57a2f7486c27ef0` | Open draft |
| Sheets | [#77](https://github.com/conz20/Brightdesk-Sheets/pull/77) | 3.2.6 | same pinned commit | Open draft |
| Decks | [#74](https://github.com/conz20/Brightdesk-Decks/pull/74) | 3.2.6 | same pinned commit | Open draft |
| Notes | [#64](https://github.com/conz20/Brightdesk-Notes/pull/64) | 3.2.6 | same pinned commit | Open draft |
| Database | [#66](https://github.com/conz20/Brightdesk-Database/pull/66) | 3.2.6 | same pinned commit | Open draft |
| Forms | [#65](https://github.com/conz20/Brightdesk-Forms/pull/65) | 3.2.6 | same pinned commit | Open draft |
| Lists | [#42](https://github.com/conz20/Brightdesk-Lists/pull/42) | 3.2.6 | same pinned commit | Open draft |
| Planner | [#52](https://github.com/conz20/Brightdesk-Planner/pull/52) | 3.2.6 | same pinned commit | Open draft |
| To Do | [#47](https://github.com/conz20/Brightdesk-To-Do/pull/47) | 3.2.6 | same pinned commit | Open draft |

These PRs preserve source snapshots and Microsoft MIT notices. They do **not** yet prove that the Fluent UI components are wired into each product's runtime. FAST dependency closure, local bundling, Brightdesk token/theme adaptation, keyboard/accessibility checks and product-level tests remain required. Microsoft fonts and icons with separate terms are not included.

No Workspace source-import PR is created, updated or used in this work.

## 4. Other identified Microsoft source imports

- **Open XML SDK / Open XML PowerTools:** Pages PR #286, Sheets PR #77 and Decks PR #74.
- **Power Fx:** Sheets PR #77, Database PR #66, Forms PR #65 and Lists PR #42.
- These are preserved source snapshots. The .NET/C# Power Fx and Open XML code is not a drop-in Electron/Node module; dependency closure and a supported local integration boundary are required.
- Microsoft does not publish the complete proprietary Word, Excel, PowerPoint, Access, OneNote, Forms, Lists, Planner or To Do desktop application source. Do not claim those applications have been copied.

## 5. Existing non-Microsoft engine source intake

- **Pages / WordCraft:** [Brightdesk-Pages PR #285](https://github.com/conz20/Brightdesk-Pages/pull/285) imports a curated Rust source snapshot. It is open and not merged.
- **Sheets / GridCraft:** [Brightdesk-Sheets PR #79](https://github.com/conz20/Brightdesk-Sheets/pull/79) imports a source snapshot. It is open and draft.
- **Decks / DeckCraft:** [Brightdesk-Engine PR #24](https://github.com/conz20/Brightdesk-Engine/pull/24) pins the upstream DeckCraft repository alongside WordCraft and GridCraft for source qualification. No separate Decks product source-copy PR was found in the open-PR review.
- DeckCraft is a large Rust workspace with 856 tracked tree entries at the reviewed revision, numerous craft-libs git dependencies, and workspace Rust version 1.95. It must be curated to model/PPTX/rendering crates rather than copied wholesale with upstream app identity, web app, release workflows or brand assets.

## 6. Shared-code duplication control

- Common-Libs already has source-consumer integrations in multiple products. Lists has older open PRs [#14](https://github.com/conz20/Brightdesk-Lists/pull/14) and [#15](https://github.com/conz20/Brightdesk-Lists/pull/15) for the same JSON-storage integration. Do not create a second Lists import; review and reconcile the existing PRs.
- A temporary duplicate Lists PR #44 was created during this review and closed after the existing PRs were discovered. It is not a source of truth and must not be merged.
- The Design System remains the canonical source for shared tokens, CSS, placeholder components and typography controls. Products use checked-in local copies for offline packaging; consumer copies must pin exact upstream commit and Git blob hashes.
- The same shared component should be imported only where the product needs it. Keep one canonical source and record every local consumer copy.
- Before creating any new source-import PR, search existing open and recently closed PRs, branches and vendored source records for the same upstream project/component/revision.

## 7. Verification status

- The nine Microsoft Fluent UI product PRs were checked for their upstream provenance and open-PR status.
- At the time of this snapshot, Planner PR #52 and To Do PR #47 had successful quality, README and installer workflow results. Other PRs had mixed or failed/queued checks; a failed workflow is not proof that source code is invalid when no runner step actually ran.
- Lists PR #42 has an existing README-freshness failure and failed installer/quality runs. It remains unmerged and requires a corrected, runnable verification.
- Product source imports are not marked integrated/release-qualified until exact-head checks run successfully and product behaviour is demonstrated.
- Follow-up work copied the same 19 additional Microsoft Fluent UI source files and added a button/checkbox relative-import closure test to all nine in-scope product import PRs: Pages #286, Sheets #77, Decks #74, Notes #64, Database #66, Forms #65, Lists #42, Planner #52 and To Do #47. All 19 copied file blobs match pinned upstream commit `e94c027c56db4f2b5596fdcec57a2f7486c27ef0`. The test is source-closure evidence only; it does not compile or load the components. All nine product lockfiles now keep ExcelJS 4.4.0 while pinning its nested `unzipper` to 0.12.5. Sheets and Decks' high-severity audits then passed, with moderate findings remaining in Sheets. Pages/Sheets/Decks/Database/Forms/Planner/To Do have observed source-test passes; Notes checks are queued and Lists' job logs are unavailable, so their source-test results are unverified. No Fluent UI runtime package, renderer integration or packaged offline app has been verified. Detailed statuses are in `SOURCE_INTEGRATION_PROGRESS_2026-12-12.md`.
- The 29-repository inventory is a scope register, not a claim that every repository has already had a complete source audit. Workspace is deliberately excluded from source-copy changes.

## 8. Next source-copy sequence

1. Reconcile and validate the existing Microsoft source-import PRs; do not create duplicates.
2. Complete the Microsoft Open XML / Power Fx dependency and integration assessment for the products that need them.
3. Qualify WordCraft and GridCraft source imports; select the DeckCraft model/PPTX/rendering crates for Decks.
4. Copy shared Brightdesk Design-System and Common-Libs components only into verified consumers with exact provenance and tests.
5. Continue through Printing, Fonts, Type-Preview, Voice, Localization, Resource Delivery, Assets, Extensions, Common Actions, Release Tools and the other supporting repositories.
6. Keep the 29-repository inventory current, and keep the protected Workspace repository outside this source-copy scope.

## 9. Release truth

A source snapshot is not a working feature. A source import is not runtime integration. A passing unit test is not cross-platform release qualification. Track each stage separately and do not mark any product complete until its actual first-release workflows work offline in packaged Windows, macOS and Linux builds.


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
