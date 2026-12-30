# Brightdesk supporting-repository research and integration map

**Review date:** 12 December 2026  
**Scope:** the 14 supporting repositories named in the Brightdesk portfolio, alongside the ten customer products.  
**Purpose:** make sure Microsoft-style first-release parity is supported by Brightdesk's complete shared engineering ecosystem—not just the ten visible applications.

## 1. Scope boundary

Brightdesk has exactly ten customer products: Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace.

The repositories below are supporting infrastructure, shared foundations or engineering tools. They are **not additional customer products**. Their work must help the ten products build, look, behave, localise, print, package, update and operate consistently.

The first-release visual target remains a familiar modern Microsoft 365 desktop experience for each of the ten products. Shared infrastructure should provide the reusable building blocks, while each product keeps its own specialised workspace. Do not force every product into one generic screen or one identical ribbon.

## 2. Supporting repositories — responsibilities and research requirements

| Supporting repository | What it owns | How it supports the ten products | Current evidence / next integration focus |
|---|---|---|---|
| [Brightdesk-Design-System](https://github.com/conz20/Brightdesk-Design-System) | Canonical design tokens, shared product-window shell, CSS primitives, motion, typography picker and reusable components | Common spacing, typography, colour tokens, focus states, dialogs, menus, toolbars, window/navigation patterns and component behaviour across all ten products | README documents tokens, a product-window shell, motion and local reusable UI components. The consumer copies must be reconciled with the new Microsoft-style parity baseline and verified product by product. Add/confirm ribbon groups, contextual toolbars, command controls, tab states, navigation panes, splitters, status bars, keyboard interactions and accessible components where useful. |
| [Brightdesk-Type-Preview](https://github.com/conz20/Brightdesk-Type-Preview) | Local font-face resolution, specimen preview models, OS font discovery contracts and native collection adapters | Lets products preview installed and approved fonts in their real local rendering context; particularly important for Pages, Decks, Notes, Forms and Workspace | README documents Windows DirectWrite, macOS Core Text and Linux Fontconfig collectors, but platform verification is incomplete. Integrate through the Design System font picker; preserve exact font-face metadata and trusted local paths. |
| [Brightdesk-Release-Tools](https://github.com/conz20/Brightdesk-Release-Tools) | Release manifest generation and read-only installer-artifact integrity auditing | Verifies release evidence for the Suite plus all ten products | README documents an 11-repository target and six required artifact formats per target (66 expected artifacts). It is not itself an installer builder, signer, publisher or full installer-verification system. Keep that distinction explicit; attach exact-head build/test evidence before release. |
| [Brightdesk-Printing](https://github.com/conz20/Brightdesk-Printing) | Shared local printing contract, printer queue discovery and print submission | Provides consistent Print, page setup, preview and system-dialog workflows for all ten products; product-specific print layouts remain owned by each product | README documents OS print queues and visible print dialogs, plus platform discovery helpers. A found printer is not necessarily a usable queue, and an accepted job is not proof paper printed. Native helper compilation, physical-device tests and per-product layout integration remain release gates. |
| [Brightdesk-Resource-Delivery](https://github.com/conz20/Brightdesk-Resource-Delivery) | Secure transport, signed-manifest verification, resource integrity checks, atomic installation/update and ownership-checked cleanup | Delivers approved optional language, font and local speech model packs through official Brightdesk channels | README sets approved Brightdesk HTTPS origins, signatures, size/hash checks, safe paths and rollback. Production signing keys, published payloads, native recovery qualification and customer product integrations remain outstanding. It must not become a general cloud sync or document upload service. |
| [Brightdesk-Fonts](https://github.com/conz20/Brightdesk-Fonts) | Font catalogue, exact source provenance, licence and per-file face metadata, approved offline font packs | Supplies selectable, legally redistributable fonts to all ten products without bundling proprietary system font binaries | README describes an extensive Google Fonts and Microsoft open-font research programme; the proposed release collection and open font intake require exact licence/source approval and release-pack verification. Recognise customer's installed Microsoft fonts locally but do not redistribute proprietary binaries. Coordinate with Type Preview and Resource Delivery. |
| [Brightdesk-Developer-Tools](https://github.com/conz20/Brightdesk-Developer-Tools) | Portfolio audits, diagnostics, PR review evidence, source-reuse research, engineering guidance and compliance checks | Keeps product repositories, dependencies, toolchains, documentation and integration status consistent | This repository now contains the all-ten source-reuse catalogue and Microsoft-style interface parity baseline in draft PR #54. Extend those audits to include the 14 supporting repositories and their consumers; use exact-head evidence and never infer completion from a plan. |
| [Brightdesk-Voice](https://github.com/conz20/Brightdesk-Voice) | Shared on-device audio capture and local speech-recognition interfaces | Enables optional dictation and voice input in all ten products, with product-owned controls and transcript destinations | README explicitly says current components are engineering foundations, not a working microphone-to-transcript feature. Real microphone/device adapters, local recognition backend/model, model licence admission, quality/latency tests, platform acceptance and product integrations remain outstanding. |
| [Brightdesk-Assets](https://github.com/conz20/Brightdesk-Assets) | Canonical approved Brightdesk artwork, icons, diagrams, screenshots, provenance and rights register | Supplies original and locally packaged artwork to the Suite and all ten products | README contains original artwork and mock-up previews, and requires real screenshots to be tied to exact tested builds. Continue to distinguish mock-ups from working-product screenshots. Never import Microsoft or other third-party brand assets as if they were covered by source-code licences. |
| [Brightdesk-Common-Libs](https://github.com/conz20/Brightdesk-Common-Libs) | Small framework-neutral reusable primitives and stable contracts | Provides local storage and other neutral data contracts shared by product renderers and trusted processes | Exact `src/browser/json-storage.js` blob `c32eed522d283bcf24aeda25729c79f655b37497` is present in Pages, Sheets, Decks, Notes, Database, Forms, Planner and To Do. Each app loads the local helper before its app script and calls the `BrightdeskCommonLibs` API. Lists has existing open storage PRs #14/#15; reconcile those rather than duplicate. Continue to keep product schemas/state in each product. |
| [Brightdesk-Extensions](https://github.com/conz20/Brightdesk-Extensions) | Permission-first extension manifest schema and static package validator | Defines a safe future extension contract for the ten products | README says a schema/validator exists, but no runtime, loader, marketplace or distribution is implemented. First-release products must not advertise installable extensions until an independently reviewed runtime, permission UI, sandbox, update and offline model exist. |
| [Brightdesk-Common-Actions](https://github.com/conz20/Brightdesk-Common-Actions) | Reusable non-AI GitHub Actions and repository quality checks | Gives products consistent CI, documentation and image/asset validation | README documents a README visual-quality gate and a proposed composite Node setup action. Confirm main-branch status and authorised cross-repository adoption. Do not replace working product workflows wholesale or add paid/self-hosted runner requirements. |
| [Brightdesk-Engine](https://github.com/conz20/Brightdesk-Engine) | Shared Rust native engines, local language processing, versioned Node-API boundaries and safe resource primitives | Hosts reusable native capabilities used by product shells; proposed home for qualified WordCraft, GridCraft and DeckCraft engine crates | Current README says production approval is not granted for the current language engine. Draft PR #24 pins WordCraft, GridCraft and DeckCraft source trees. The next steps are recursive checkout, workspace/dependency/licence audit, selective crate build, API adapters and product tests—not declaring the engines integrated. |
| [Brightdesk-Localization](https://github.com/conz20/Brightdesk-Localization) | Locale metadata, translations, spelling dictionary provenance, language-pack manifests and official language-resource delivery metadata | Enables local UI language selection, regional formats and approved offline spelling resources across all ten products | README records a 92-entry dictionary metadata catalogue but says zero packs are verified/downloadable and no approved translated locales are integrated. Treat catalogue entries as research metadata only. Legal redistribution, engine compatibility, pack signatures, actual translations and local/offline product integration are still required. |

## 3. Supporting-repository relationship map

The intended ownership and flow is:

- **Design System** supplies interface primitives to the ten products. It uses original Brightdesk tokens and approved assets. It does not own product-specific document, workbook, slide, plan or task logic.
- **Fonts** owns font provenance, licence clearance and binaries. **Type Preview** resolves a concrete face and creates a local preview model. The Design System presents the picker. Products render the chosen installed/approved local face.
- **Assets** owns approved original Brightdesk artwork and verified screenshot evidence. Products package approved customer-facing artwork locally.
- **Common-Libs** owns small neutral contracts. Products own their state models, schemas, migrations, user-facing workflow and data decisions.
- **Engine** owns native shared capabilities and stable versioned interfaces. Products consume them only after cross-platform and functional parity gates.
- **Voice** produces local transcript results through Engine-style native boundaries; products own microphone controls, permissions, editing destination and accessibility messages. Resource Delivery may transport only approved model payloads.
- **Localization** owns language metadata and translations; Engine owns language-processing implementation; Resource Delivery handles approved signed payload transport. Installed resources must remain usable offline.
- **Printing** supplies the common OS print boundary; each product owns the page, sheet, slide, record, form, list, plan or workspace print layout.
- **Common-Actions** provides reusable CI building blocks. **Developer-Tools** audits the portfolio and its evidence. **Release-Tools** validates the release manifest and expected artifacts. None of these tools should silently merge, publish, sign or bypass approvals.
- **Extensions** provides only the manifest/permission contract until a runtime is designed and approved. It must not become a route for unreviewed native code or network access.

## 4. Microsoft-style first-release requirements across the shared ecosystem

The Microsoft reference is the visible product experience, but these shared repositories must make it consistent and release-ready:

1. Design System components must support the relevant Office-like layout patterns: tab bars/ribbons where appropriate, command groups, contextual commands, menus, tooltips, dialogs, side panes, status areas, keyboard navigation, focus and accessibility. They must not impose one identical layout on all ten products.
2. Fonts and Type Preview must make typography selection and preview local, deterministic and licence-aware.
3. Assets must provide original Brightdesk artwork and real-build screenshots. Design diagrams and mock-ups must be labelled accurately.
4. Printing must respect each product's paper/page layout and use native operating-system printer queues.
5. Engine, Voice and Localization must work offline after approved resources are installed. No customer document or typed text may be sent to third-party services.
6. Resource Delivery must accept only approved Brightdesk-controlled resources, verify signatures and hashes, install atomically, preserve last-known-good resources and retain offline use.
7. Common Libraries and Extensions must have stable contracts, exact version/provenance pins and focused security tests.
8. Common Actions, Developer Tools and Release Tools must prove exact-head CI, platform coverage, licence compliance and artifact integrity without requiring an owner's computer or paid runner.
9. Every runtime asset or dependency must be locally packaged or otherwise verified as an approved official Brightdesk resource. No runtime CDN, remote font lookup or unapproved update host.
10. The customer product count stays at ten. Suite, Brightdesk-AI, Wiki, Archives, Services and all listed support repositories remain in their distinct infrastructure/coordination roles.

## 5. Cross-repository acceptance and completion rules

A supporting repository is not complete merely because its README describes the intended feature. Its contribution to first release needs:

- A named owner and documented public contract.
- Exact source revision, dependency and licence/provenance evidence.
- Consumer inventory showing which product repositories use it.
- Local/offline packaging and no unexpected network calls.
- Contract and security regression tests.
- Exact-head CI evidence, including relevant Windows, macOS and Linux checks.
- Product-level evidence that the real feature works in the packaged application.
- Clear status labels: implemented, integrated, tested, release-qualified, or not verified.

Do not mark a support library "integrated into all ten" based only on a canonical source repo. Each consumer needs a pinned local copy or supported API dependency, consumer tests and release packaging evidence.

## 6. Current research caveats

This is a read-only README-level evidence snapshot and architecture map, not a full source audit of all 14 repositories. The status notes intentionally preserve blockers explicitly stated in those repositories. The next source-research pass must inspect manifests, source modules, licences, dependencies, CI workflows and each consumer integration at exact commit heads before changing code.

This document supplements:
- [Open-source source-reuse catalogue](OPEN_SOURCE_REUSE_CATALOG.md) — upstream projects and licence-aware source candidates.
- [Microsoft-style interface parity baseline](MICROSOFT_INTERFACE_PARITY_BASELINE.md) — the visual and functional target for each of the ten customer products.
- [WordCraft/GridCraft/DeckCraft source intake in Brightdesk Engine](https://github.com/conz20/Brightdesk-Engine/pull/24) — pinned source trees for deeper engine review.
