# Brightdesk Microsoft-style interface parity baseline

**Review date:** 12 December 2026  
**Reference baseline:** modern Microsoft 365 desktop productivity interfaces, using Word, Excel, PowerPoint, OneNote, Access, Forms, Lists, Planner, To Do and Loop as the closest product references.  
**Applies to:** exactly the ten Brightdesk customer products.  
**Status:** research/design baseline; not a claim that the interfaces or workflows have already been implemented.

## 1. Product direction

Microsoft's product experience is the starting point for Brightdesk's first release. The goal is a familiar, highly recognisable productivity workflow across all ten products, not an unrelated redesign.

For each product, match the reference application's information architecture and useful interaction patterns as closely as practical: top-level command organisation, ribbon/toolbar structure, navigation, editing canvas, side panes, dialogs, status areas, menus, shortcuts, selection behaviour, common task flows and document/data handling.

The reference target is the modern Microsoft 365 desktop experience, especially the Windows desktop information architecture. Brightdesk must still run as a proper desktop product on Windows, macOS and Linux. Platform-specific window controls, file dialogs, menu conventions and keyboard differences may adapt to the operating system without changing the product's core layout or workflow.

This is a functional and interaction-design reference—not permission to reproduce Microsoft trademarks, logos, product icons, proprietary fonts, illustrations, stock imagery, screenshots, templates, source code without a suitable licence, or exact protected visual artwork. Use original Brightdesk names and assets, with the closest feasible equivalent structure and behaviour.

## 2. Shared application-shell baseline

All ten products should share a coherent Office-like desktop shell while keeping their workspaces specialised.

### 2.1 Window and title area

- Native desktop window with Brightdesk product identity and operating-system window controls.
- A clear document/database/list/plan/workspace identity where applicable.
- Save or local-change state with an explicit local/offline status; never imply cloud save or collaboration.
- A command/search field for finding commands and relevant local content, where suitable.
- A compact quick-access area for frequent actions such as Save, Undo and Redo, with product-specific choices.
- Settings, help and product navigation entry points in consistent positions.

### 2.2 Ribbon and commands

Use a ribbon model for the document-centric and database-centric products, and a compact command toolbar for task- and form-centric products where that better matches their Microsoft reference.

Where a ribbon is used:
- Organise commands into named tabs; each tab contains labelled groups; groups contain clearly named commands.
- Use familiar Home, Insert, Review and View concepts where they fit the product.
- Show contextual tabs only when the selected object or mode needs them (for example, a selected picture, table, chart, shape or slide object).
- Support a full ribbon and a tabs-only/collapsed state.
- Include tooltips, keyboard access, visible focus, disabled states, split buttons, menus, dialog launchers and overflow handling.
- Keep frequently used commands discoverable and avoid hiding core first-release features in obscure menus.

The ribbon must be functional. A command must call the real product operation, update the document or data model, and participate in undo/redo where appropriate. A decorative imitation is not sufficient.

### 2.3 Shared interaction rules

- Consistent selection, focus, hover, pressed, disabled, loading, validation and error states.
- Context menus appropriate to the selected object and pointer location.
- Keyboard shortcuts for frequent editing and navigation commands; visible shortcut hints in menus/tooltips.
- Accessible names, keyboard navigation, focus restoration, contrast and reduced-motion behaviour.
- Resizable/collapsible side panes and navigation panes when the reference workflow uses them.
- Clear empty states, templates or starter examples where appropriate, and predictable first-run experiences.
- Local save, autosave only when the local data model safely supports it, undo/redo, recovery and explicit unsaved-change handling.
- No accounts, paid tiers, subscriptions, online identity, remote collaboration, telemetry, ads or hosted customer-document processing.
- The same product information architecture on Windows, macOS and Linux. Respect platform conventions without creating three different product designs.

## 3. Product-by-product reference and parity target

### Pages — closest reference: Microsoft Word

**Window structure**
- Top title area and quick-access commands.
- Ribbon tabs such as File, Home, Insert, Layout, References, Review and View.
- Main document canvas with realistic page boundaries and margins.
- Optional navigation pane for headings/pages/search.
- Contextual formatting areas for tables, pictures, shapes and other selected objects.
- Status bar with page position, word count, view controls and zoom.

**First-release workflow baseline**
- Create, open, save and reopen local documents.
- Rich text editing, paragraph formatting, styles, headings, lists, tables, images, links, page layout, headers/footers and page numbering.
- Styles gallery with heading hierarchy and navigation.
- Find/replace, spelling support, word count, print preview and printing.
- DOCX import/export with explicit fidelity boundaries and safe local recovery.
- Selection-aware contextual commands and dependable undo/redo.

**Research and source priorities**
- WordCraft engine crates and their pinned dependencies via Brightdesk Engine.
- Open XML SDK and OOXML specifications for DOCX structure and round-trip testing.
- Microsoft Word ribbon and Styles guidance.
- Avoid claiming full Word compatibility until representative documents pass round-trip tests.

### Sheets — closest reference: Microsoft Excel

**Window structure**
- Ribbon tabs such as File, Home, Insert, Page Layout, Formulas, Data, Review and View.
- Name Box and formula bar above the workbook grid.
- Column letters, row numbers, active-cell outline, selection handles and grid.
- Sheet tabs and workbook navigation along the bottom.
- Status bar with selection summaries and zoom.
- Contextual tabs for tables, charts and other selected objects.

**First-release workflow baseline**
- Multi-sheet workbook create/open/save.
- Cell selection, editing, fill, cut/copy/paste, undo/redo and formula bar.
- Cell/number formatting, row/column sizing, tables, sort, filter and freeze panes.
- Formula entry, formula references and useful core functions.
- Charts and print/page setup as supported by the actual calculation/rendering engine.
- XLSX import/export with compatibility testing; CSV as a clearly limited exchange format.

**Research and source priorities**
- GridCraft calculation/workbook/model crates and their pinned craft-libs.
- Open XML SDK / SpreadsheetML and Microsoft Excel feature guidance.
- Power Fx as a separate formula-language candidate, not a drop-in Excel formula engine.
- TanStack Table for accessible table state only; it is not the spreadsheet grid or formula engine.

### Decks — closest reference: Microsoft PowerPoint

**Window structure**
- Ribbon tabs such as File, Home, Insert, Design, Transitions, Animations, Slide Show, Review and View.
- Slide thumbnail/navigation pane at the left.
- Central slide canvas with selection handles and alignment guides.
- Notes pane below the canvas.
- Contextual format panels for shapes, text, pictures, charts and media.
- Status bar with slide count, view controls and zoom.

**First-release workflow baseline**
- Create, open, save, duplicate, reorder and delete slides.
- Themes/layouts, text and shape editing, pictures, tables, charts and media where supported.
- Presenter notes, slide show/presentation mode, transitions and animation basics.
- Alignment, grouping, ordering, selection pane and slide master/theme foundations as release scope allows.
- PPTX import/export with fidelity tests and clear unsupported-feature reporting.

**Research and source priorities**
- DeckCraft model, rendering and PPTX/PresentationML crates.
- Open XML SDK and PresentationML/DrawingML specifications.
- PowerPoint ribbon tab and contextual command guidance.
- Do not copy Microsoft templates, themes, icons, stock art or presentation artwork.

### Notes — closest reference: Microsoft OneNote

**Window structure**
- Notebook selector and collapsible navigation.
- Hierarchical notebook → section → page navigation.
- Main note canvas with generous freeform content space.
- Search across local notebooks and pages.
- Formatting/drawing/insert commands in a compact ribbon or toolbar.
- Clear page title, tags and content selection.

**First-release workflow baseline**
- Create, rename, move and delete notebooks, sections and pages.
- Fast note capture, rich text, lists, links, images/attachments and local search.
- Tags and find-by-tag workflows.
- Page hierarchy and predictable navigation state.
- Local-first storage, export/backup and recovery without cloud notebooks or shared sync.

**Research and source priorities**
- Noteriv local Markdown/filesystem/wiki-link modules and AFFiNE Community Edition blocks/pages, subject to code/dependency review.
- Microsoft OneNote notebook/section/page hierarchy and navigation guidance.
- Exclude upstream sync, tokens, hosted services, accounts and collaboration code.

### Database — closest reference: Microsoft Access

**Window structure**
- File/Backstage-style database start and open experience.
- Object Navigation Pane for tables, queries, forms, reports and other supported object types.
- Ribbon tabs such as Home, Create, External Data and Database Tools.
- Central tabbed object workspace.
- Datasheet view, form view and query design surface.
- Dedicated relationship designer showing connected tables and key fields.

**First-release workflow baseline**
- Create/open local database projects.
- Design tables, field types, primary keys, indexes and relationships.
- Browse/edit records in datasheet and form views.
- Query builder and SQL view with safe execution and clear error feedback.
- Build data-entry forms and printable/exportable reports.
- Import/export common local data formats, backups and integrity checks.

**Research and source priorities**
- Grist Core, DBO Studio, Monaco Editor and TanStack Table candidates.
- Microsoft Access guidance for tables, query design, forms, reports and relationship diagrams.
- Evaluate a local relational engine and query model separately from the visual designer.
- Do not inherit Dataverse, SharePoint, Access Services or other hosted-service requirements.

### Forms — closest reference: Microsoft Forms

**Window structure**
- Form/quiz title and description at the top.
- Compact authoring toolbar with Add new, Theme/Style, Preview and settings.
- Central vertically arranged question cards.
- Question type selector and question-level settings.
- Clear selection state and reorder controls.
- Separate respondent preview and response-analysis views.

**First-release workflow baseline**
- Choice, text, rating, date, ranking, Likert, section and other supported question types.
- Required/optional questions, answer validation and branching logic.
- Reorder/duplicate questions, theme configuration and preview.
- Local response collection, response review, summary charts and CSV/export.
- Full keyboard operation and accessible respondent experience.

**Research and source priorities**
- Form.io JavaScript MIT-licensed library only after full dependency review; do not use the separate OSL-3.0 API core as though it were MIT.
- Microsoft Forms authoring, question type, preview and branching guidance.
- Persist form definitions and responses locally; no Forms cloud backend or mandatory sign-in.

### Lists — closest reference: Microsoft Lists

**Window structure**
- List navigation and current list title.
- Command toolbar for new item, edit, import/export and view actions.
- Named views with a clear view switcher.
- Main editable list/grid with sortable/filterable columns.
- Optional grouped, gallery/card and board-style views where useful.
- Item details/edit panel and column/view settings.

**First-release workflow baseline**
- Create lists and records with typed/custom fields.
- Inline edit, add, delete, validation and multi-select.
- Sort, filter, group, search and save named views.
- Column formatting and conditional visual rules.
- Local import/export and predictable record identity.
- Board/gallery alternatives must remain connected to the same underlying records.

**Research and source priorities**
- TanStack Table, Grist Core and Microsoft Lists / SharePoint list-view interaction patterns.
- Keep the product's data store local and independent from SharePoint or Microsoft 365.
- Prefer a reusable data/view model so all views remain consistent.

### Planner — closest reference: Microsoft Planner

**Window structure**
- Left navigation for plans and plan collections.
- Plan title and plan-level commands at the top.
- A view switcher for Grid, Board, Schedule and Charts; Timeline/Gantt can be evaluated as an enhanced local capability.
- Board columns/buckets with task cards.
- Task details panel or dialog.
- Filters, grouping and sort controls.

**First-release workflow baseline**
- Create and organise plans, buckets and tasks.
- Task title/details, priority, progress, start/due dates, checklist and labels.
- Grid editing and board drag/drop.
- Schedule/calendar view and useful progress summaries.
- Local recurring tasks, dependencies and timeline only where reliable and tested.
- Keyboard alternatives to drag-and-drop.

**Research and source priorities**
- Super Productivity for offline task patterns; AFFiNE Community Edition for board/page patterns.
- Microsoft Planner's Grid, Board, Schedule, Charts and advanced Timeline/People/Goals distinctions.
- No team identity, shared tenant, Microsoft 365 groups, cloud assignments or remote collaboration.

### To Do — closest reference: Microsoft To Do

**Window structure**
- Left navigation with smart lists and user-created lists.
- Central task list with a clear selected-list heading.
- Inline add-task row and simple completion controls.
- Task details pane with steps, notes, due date, reminder and repeat.
- Focused, uncluttered task workspace.

**First-release workflow baseline**
- Add, complete, edit, reorder and delete tasks.
- My Day / planned / important-style smart views (with Brightdesk names).
- Steps/checklists, notes, priority, due dates, reminders and recurrence.
- Search, sorting and local notifications.
- Local persistence, import/export and backup/restore.

**Research and source priorities**
- Super Productivity's offline task data model and workflow.
- Microsoft To Do due date, reminder, recurrence and smart-list interaction references.
- Do not implement Microsoft account sync, Outlook integration or cloud task assignment.

### Workspace — closest reference: Microsoft Loop

**Window structure**
- Workspace switcher and left navigation.
- Page tree/navigation with expandable hierarchy.
- Large central block-based canvas.
- Contextual slash/insert menu and block toolbar.
- Reusable local components such as tables, lists, notes and task blocks.
- Page-level details, local search and navigation breadcrumbs.

**First-release workflow baseline**
- Create workspaces, pages and nested pages.
- Build content from editable blocks: headings, paragraphs, checklists, tables, task lists, links and embedded Brightdesk-local content.
- Reorder/move blocks and convert supported block types.
- Reuse linked local components where data consistency can be guaranteed.
- Local search, export, backup/restore and offline access.

**Research and source priorities**
- AFFiNE Community Edition and Noteriv local content modules.
- Microsoft Loop's workspace/page/component concepts as interaction references.
- Reuse must not depend on Loop cloud sync, Teams, Outlook, SharePoint or multi-user presence.

## 4. Cross-product consistency without making all screens identical

Use shared Brightdesk design-system primitives for title areas, navigation, command buttons, menu surfaces, dialogs, tooltips, focus rings, status bars, split panes, tab bars, notification banners and keyboard handling.

Do not force the same ribbon onto products whose Microsoft reference uses a simpler toolbar. The goal is recognisable Microsoft-style consistency with product-appropriate layouts—not ten copies of Word.

A shared command model should describe each command's label, icon key (Brightdesk-owned), shortcut, enabled state, contextual visibility and action. The visible control and keyboard shortcut must invoke the same command. Product-specific command sets stay in their respective repositories.

## 5. Implementation and release order

1. **Research baseline:** capture current reference versions, product workflows, layouts and feature lists. Maintain this document as the common parity reference.
2. **Shell baseline:** implement/verify the shared title area, command/ribbon primitives, keyboard routing, menu/dialog behaviour, focus/accessibility states and local save indicators.
3. **Engine foundation:** qualify the pinned WordCraft, GridCraft and DeckCraft crates, shared dependencies and licences before adding them to Brightdesk Engine's Cargo workspace.
4. **Product implementation:** integrate one product's model and commands at a time, retaining the existing working implementation until tests demonstrate parity.
5. **Feature parity:** work through each product's must-have workflow checklist. Distinguish implemented, partially implemented, not implemented and not verified.
6. **Cross-platform verification:** run exact-head GitHub-hosted CI and native install/launch/save/reopen/uninstall checks for Windows, macOS and Linux.
7. **Release decision:** do not claim full Microsoft compatibility. Publish an accurate Brightdesk feature/format compatibility list; unsupported functions must be clearly disclosed.

## 6. Definition of done for the first release

A product is not complete just because it resembles a screenshot. Its minimum first-release gate is:

- The main workspace layout follows its Microsoft reference closely.
- Primary tabs, navigation, panes and commands are present and functional.
- Its documented core workflows can be completed end-to-end.
- Local create/open/save/reopen and backup behaviour is verified.
- Import/export works for the formats explicitly advertised.
- Keyboard, accessibility, validation, undo/redo and error states are tested.
- Offline use works without an account or remote service.
- Windows, macOS and Linux release workflows are verified or their unverified status is clearly disclosed.
- Brightdesk identity and all third-party licence/attribution requirements are preserved.

## 7. Primary Microsoft references

- [Fluent 2 design system](https://fluent2.microsoft.design/) — design language and components.
- [Fluent UI developer entry point](https://developer.microsoft.com/en-us/fluentui) — code frameworks and platform libraries.
- [Fluent 2 design kits and tokens](https://fluent2.microsoft.design/get-started/design) — component, spacing, radius and styling reference.
- [Fluent 2 component roadmap](https://fluent2.microsoft.design/component-roadmap/) — component stability; check current status before adopting.
- [Office visual refresh](https://support.microsoft.com/en-gb/office/foundations-experiences/the-new-look-of-office) — modern Fluent-based Office consistency.
- [Customise the Office ribbon](https://support.microsoft.com/en-gb/office/foundations-experiences/customize-the-ribbon-in-office) and [show/hide the ribbon](https://support.microsoft.com/en-us/office/foundations-experiences/show-or-hide-the-ribbon-in-office) — ribbon tabs, groups, commands and collapsed states.
- [Office keyboard access to the ribbon](https://support.microsoft.com/en-us/accessibility/windows/use-the-keyboard-to-work-with-the-ribbon) — keyboard and KeyTip behaviour.
- [Word heading styles](https://support.microsoft.com/en-us/word/add-a-heading-in-a-word-document) — document styles and navigation.
- [OneNote navigation](https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/navigate-your-notes-with-onenote) — notebook/section/page hierarchy.
- [Access database creation](https://support.microsoft.com/en-au/access/create-a-new-database), [queries/forms/reports](https://support.microsoft.com/en-us/access/training/create-a-query-form-or-report-in-access), and [relationships](https://support.microsoft.com/en-us/access/what-is-the-relationships-window) — database workspace patterns.
- [Microsoft Forms authoring](https://support.microsoft.com/en-us/forms/create-a-new-form-or-quiz) and [branching](https://support.microsoft.com/en-us/forms/branch-your-form-or-quiz-using-microsoft-forms) — question builder and logic.
- [Planner views](https://support.microsoft.com/en-gb/planner/create-a-plan-in-microsoft-planner) — Grid, Board and Charts patterns.
- [Planner feature comparison](https://support.microsoft.com/en-au/planner/compare-microsoft-planner-basic-vs-premium-plans) — view and feature scope.
- [To Do due dates and reminders](https://support.microsoft.com/en-us/todo/add-due-dates-and-reminders-in-microsoft-to-do) — task detail patterns.
- [Loop concepts](https://support.microsoft.com/en-au/loop/get-started-with-microsoft-loop) — workspace, page and component concepts.


## 9. Current Brightdesk starting architecture (12 December 2026)

A read-only inspection of all ten root `package.json` files and repository trees found:

| Product | Runtime target | Electron | React dependency | Rust workspace |
|---|---:|---:|---|---|
| Pages | Node 26.14.0 | 45.6.0 | No | No root Rust workspace found |
| Sheets | Node 26.14.0 | 45.6.1 | No | No root Rust workspace found |
| Decks | Node 26.14.0 | 45.6.1 | No | No root Rust workspace found |
| Notes | Node 24.22.2 | 45.6.1 | No | No root Rust workspace found |
| Database | Node 26.14.0 | 45.6.1 | No | No root Rust workspace found |
| Forms | Node 26.14.0 | 45.6.1 | No | No root Rust workspace found |
| Lists | Node 26.14.0 | 45.6.1 | No | Yes: `rust/Cargo.toml` |
| Planner | Node 26.14.0 | 45.6.1 | No | Yes: `rust/Cargo.toml` |
| To Do | Node 26.14.0 | 45.6.1 | No | Yes: `rust/Cargo.toml` |
| Workspace | Node 26.14.0 | 45.6.1 | No | Yes: `rust/Cargo.toml` |

All ten manifests use Electron with `src/main.js` as the application entry point. The inspected manifests do not declare React. The ten manifests also already contain a shared baseline set of document/data packages including `docx`, `exceljs`, `fast-xml-parser`, `jszip`, `mammoth`, `nspell` and `pptxgenjs`; review existing capability before adding duplicate dependencies.

**Integration consequence:** Fluent UI React is useful as a design and interaction reference, but its React components cannot simply be pasted into the current non-React renderer shells. Do not introduce a framework migration just to obtain the look. First assess whether to build compatible Brightdesk-owned HTML/CSS/JavaScript components from the Fluent 2 design patterns, or whether a targeted framework adoption has a clear product benefit and a safe migration/test plan.

**Release alignment finding:** Notes currently declares Node 24.22.2, while the other nine declare Node 26.14.0. Pages currently pins Electron 45.6.0, while the other nine declare 45.6.1. Treat these as separate toolchain-alignment work; do not silently change runtimes as part of a visual redesign. Check compatibility, lockfiles, CI and release workflows before adopting approved versions.

This is a manifest/tree inspection, not a verification that any product's complete UI or tests are currently passing.

## 10. Scope exclusions

This baseline does not authorise proprietary Microsoft source acquisition, copying protected branding/assets, or bypassing access controls. It does not approve cloud services, paid Microsoft integrations, accounts, subscriptions, telemetry or remote processing for Brightdesk. It does not claim that any product currently meets these parity requirements. It is the target design and workflow baseline against which implementation and release evidence must be measured.
