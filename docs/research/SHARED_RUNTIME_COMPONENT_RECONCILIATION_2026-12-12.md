# Shared runtime component reconciliation — 12 December 2026

## Brightdesk Common-Libs JSON storage

Canonical source:
- Repository: https://github.com/conz20/Brightdesk-Common-Libs
- File: `src/browser/json-storage.js`
- Git blob SHA: `c32eed522d283bcf24aeda25729c79f655b37497`

The following eight eligible product repositories have the exact same helper file blob on their current `main` branch:

| Product | Local copy | Loaded before app script | App uses API |
| --- | --- | --- | --- |
| Pages | `src/vendor/brightdesk-common-libs/json-storage.js` | Yes | Yes |
| Sheets | `src/vendor/brightdesk-common-libs/json-storage.js` | Yes | Yes |
| Decks | `src/vendor/brightdesk-common-libs/json-storage.js` | Yes | Yes |
| Notes | `src/vendor/brightdesk-common-libs/json-storage.js` | Yes | Yes |
| Database | `src/vendor/brightdesk-common-libs/json-storage.js` | Yes | Yes |
| Forms | `src/vendor/brightdesk-common-libs/json-storage.js` | Yes | Yes |
| Planner | `src/vendor/brightdesk-common-libs/json-storage.js` | Yes | Yes |
| To Do | `src/vendor/brightdesk-common-libs/json-storage.js` | Yes | Yes |

Lists remains on the existing Common-Libs work in [PR #14](https://github.com/conz20/Brightdesk-Lists/pull/14) and [PR #15](https://github.com/conz20/Brightdesk-Lists/pull/15). Do not create another source-copy PR. The previously closed duplicate PR #44 is not a source of truth.

This reconciliation verifies that the local product copies are identical to the current Common-Libs source and that each app loads and calls the helper. It does not transfer ownership of product schemas, storage keys or migrations to Common-Libs.

## Design System and product motion CSS

- The nine eligible product repositories have identical `src/motion.css` copies, Git blob SHA `c10b65eb8cf09ddaea8a874e45f88dcff6f4bc58`, each 5,650 bytes.
- The Design System's canonical `css/motion.css` is a distinct, smaller 3,342-byte file containing reusable motion primitives.
- The shared product motion copy contains additional suite-level animation selectors beyond those primitives.
- Product `src/design-system.css` files intentionally vary by repository to preserve product-specific themes, accents and interface needs.

Do not overwrite the product motion stylesheet with the smaller Design System file. A future refactor should identify the reusable primitive rules, separate suite-level/product-level selectors, then update a small pilot product and run its UI/accessibility tests before applying the pattern to other products.

## Offline and ownership rules

- Runtime CSS and JavaScript remain local to each installed product.
- Do not make an installed product fetch Design System or Common-Libs code from GitHub or a package registry.
- Keep product data schemas, storage keys, UI state, brand colours, icons and fonts product-owned.
- Preserve upstream licence and attribution files for copied code.
- This document records source/consumer reconciliation only; no product runtime files were changed by this review.
