# Brightdesk EGUI dependency and font licence review

**Status: technical inventory recorded; distribution review not approved.**

This record covers the exact dependency resolution committed at `experiments/egui/Cargo.lock` for the internal EGUI integration proposed in PR #32. The inventory was generated from the locked dependency metadata with Rust/Cargo 1.100.1 in a temporary GitHub-hosted runner. It does not attach the raw metadata JSON or build artifacts.

## Scope and evidence

- Cargo.lock blob: `e0ae9faf13c314c93a855eddcbac63f922c2f096`
- Resolved package records: 412 (including the Brightdesk workspace package).
- Third-party package records: 411.
- Third-party packages without a Cargo `license` or `license_file` metadata field: 0.
- Separate `license_file` metadata fields reported by Cargo: 0.
- Inventory run: [Brightdesk-Assets run 48921135644](https://github.com/conz20/Brightdesk-Assets/actions/runs/48921135644).
- Package-level additional/alternative licence mapping: [Brightdesk-Assets run 48921252356](https://github.com/conz20/Brightdesk-Assets/actions/runs/48921252356).

Cargo metadata supplies licence expressions from package manifests. It is not, by itself, proof that each original licence text, copyright notice or attribution file has been collected into a release bundle. The report is a source inventory, not legal advice or legal sign-off.

## Additional and alternative dependency licences

The locked graph contains no third-party package whose Cargo licence expression is GPL-only or LGPL-only. Two packages expose GPL/LGPL as an **alternative**, alongside a permissive choice:

| Package | Cargo licence expression | Alternative present in metadata |
| --- | --- | --- |
| `self_cell 1.3.0` | `Apache-2.0 OR GPL-2.0-only` | Apache-2.0 |
| `r-efi 7.2.0` | `MIT OR Apache-2.0 OR LGPL-2.1-or-later` | MIT or Apache-2.0 |

These expressions offer permissive alternatives; the inventory does not select or record a formal licence election for Brightdesk. Keep the package's full notice and licence terms in any future third-party notice bundle.

Other notable non-MIT/Apache metadata in the locked graph includes:

- `clipboard-win 5.5.0` and `error-code 3.4.0`: Boost Software License 1.0.
- Unicode data and support crates: Unicode-3.0.
- Several crates: Zlib, Unlicense, or MIT/Zlib/Apache alternatives.
- The remaining packages use combinations of MIT, Apache-2.0, BSD, ISC, 0BSD and other declared permissive alternatives.

The exact locked inventory is 412 package records and is tied to the Cargo.lock SHA above. Re-run the inventory whenever that lockfile changes.

## egui 0.38.0 bundled-font review

The exact upstream `0.38.0` source declares this package licence expression in `crates/epaint_default_fonts/Cargo.toml`:

```text
(MIT OR Apache-2.0) AND OFL-1.1 AND Ubuntu-font-1.0
```

The same upstream package includes `fonts/*.txt`, `fonts/OFL.txt` and `fonts/UFL.txt` in its published crate. The source also documents which embedded-font constants are feature-gated.

### Font inputs in the current Brightdesk build

The Brightdesk EGUI manifest enables eframe's `default_fonts` feature, but does **not** enable `monochrome_emoji_fonts`.

| Embedded input in egui 0.38.0 | Current build state | Upstream notice / licence |
| --- | --- | --- |
| `HACK_REGULAR` / `Hack-Regular.ttf` | Included by default | MIT for Source Foundry work, plus Bitstream Vera licence notice; DejaVu contribution is public domain. |
| `UBUNTU_LIGHT` / `Ubuntu-Light.ttf` | Included by default | Ubuntu Font Licence 1.0; Copyright 2011 Canonical Ltd. |
| `EGUI_ICONS` / `egui-icons.ttf` | Included unconditionally (five-glyph subset) | MIT notice for the source `emoji-icon-font`, Copyright 2014 John Slegers. |
| `NOTO_EMOJI_REGULAR` / `NotoEmoji-Regular.ttf` | **Not enabled**; requires `monochrome_emoji_fonts` | SIL Open Font Licence 1.1. |
| `EMOJI_ICON` / `emoji-icon-font.ttf` | **Not enabled**; requires `monochrome_emoji_fonts` | MIT notice for `emoji-icon-font`. |

The Noto and full monochrome emoji fonts must remain disabled unless a future change explicitly enables them and repeats the notice review. The package-level Cargo expression still lists OFL-1.1 because the crate carries the font asset and licence; the current application feature selection does not enable the Noto font constant.

### Notice obligations before any distribution

The upstream crate provides the relevant notice files:

- `fonts/Hack-Regular.txt`
- `fonts/UFL.txt`
- `fonts/emoji-icon-font-mit-license.txt`
- `fonts/OFL.txt` (relevant if the OFL font is enabled or the font itself is redistributed)
- The egui repository's MIT and Apache-2.0 licence texts.

Before distributing any Brightdesk EGUI binary, assemble and inspect a third-party notices bundle for the exact locked dependency graph and confirm that the required notices accompany the actual embedded font assets. The Ubuntu Font Licence requires the copyright notice and licence with each distributed copy of the font software and places conditions on its name and redistribution. The OFL also requires the font software to remain under the OFL when that font is distributed. The exact handling must be checked against the bundled assets and the official licence texts.

The upstream EGUI source files reviewed for this record are pinned to the `0.38.0` tag:

- [epaint_default_fonts Cargo.toml](https://github.com/emilk/egui/blob/0.38.0/crates/epaint_default_fonts/Cargo.toml)
- [embedded font definitions](https://github.com/emilk/egui/blob/0.38.0/crates/epaint_default_fonts/src/lib.rs)
- [font attribution and license files](https://github.com/emilk/egui/tree/0.38.0/crates/epaint_default_fonts/fonts)
- [feature definitions in epaint](https://github.com/emilk/egui/blob/0.38.0/crates/epaint/Cargo.toml)

Official licence references:

- [Ubuntu Font Licence 1.0 — Canonical](https://canonical.com/legal/font-licence)
- [SIL Open Font Licence 1.1 — official site](https://openfontlicense.org/)
- [SIL Open Font Licence FAQ](https://openfontlicense.org/ofl-faq/)

## Additional runtime and package requirements

The current application is a native GUI shell around the existing JavaScript CLI. The temporary CI bundle uses a macOS Finder `.app` layout with the executable in `Contents/MacOS` and the runtime/CLI in `Contents/Resources`; this checks the folder structure only and does not establish code-signing, notarisation or redistribution approval. Any future self-contained downloadable bundle must also include the exact Node.js 26.14.0 runtime and the required Brightdesk CLI source/configuration. Including Node.js adds its own licence and third-party notice obligations to the review. The official GitHub CLI remains an external operator-installed dependency for live GitHub panels; no GitHub credentials may be bundled. The temporary CI smoke bundle records the Node runtime and native executable SHA-256 hashes and the target architecture. CI also creates a platform archive, verifies its contents/hash and re-extracts it before repeating the bundled CLI smoke test. The archive remains in the temporary runner; this does not assemble a complete third-party notice package or certify the runtime for redistribution.

The current EGUI CI workflow only builds the native executable in the temporary runner workspace. It does not yet assemble a complete portable bundle, attach notices, sign/notarise it, create OS installers or publish downloads. These activities must be verified as distinct release steps.

## Decision and remaining gates

- This inventory does **not** approve inclusion in customer installers or any public binary release.
- Keep the EGUI app internal to Brightdesk-Developer-Tools.
- Do not enable `monochrome_emoji_fonts` without a fresh review.
- Generate and review the exact third-party notice bundle before any binary distribution.
- Re-run the inventory after every Cargo.lock change.
- Obtain the appropriate legal review before distribution; this document is a technical inventory, not legal advice.

The EGUI app remains open and draft in PR #32. Its committed lockfile and build/test checks have passed on GitHub-hosted Ubuntu, Windows and macOS, but actual desktop launch/interaction and manual screen-reader acceptance are separate outstanding checks.


## GitHub build artifacts and public repository access

The GitHub repository `conz20/Brightdesk-Developer-Tools` is currently **public**. GitHub documents that people signed in with read access to a repository can download its Actions artifacts; public repository readers therefore cannot be treated as a private audience for an uploaded executable ([GitHub: Downloading workflow artifacts](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts)). A short retention period does not make an artifact private: public repositories can set artifact retention from 1 to 90 days ([GitHub: Actions repository settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository)).

For that reason, the EGUI workflow does **not** upload executables as Actions artifacts and does not create a release. The new CI build step compiles and verifies the platform-native release executable on the hosted runner, then leaves it in the temporary runner workspace to be discarded. This proves that the executable can be built without making it publicly downloadable.

Before any public binary release, complete the exact third-party notice bundle and appropriate legal review, then review signing, checksums, provenance and update/rollback handling. Do not describe temporary CI build output as a downloadable application.
