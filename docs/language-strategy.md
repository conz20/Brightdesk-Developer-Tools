# Brightdesk language strategy

Brightdesk should share engineering conventions without forcing every repository to use every language. GitHub's **Languages** panel is generated from source files in each repository; a README list does not add a language, and empty/sample files must not be added to manipulate percentages.

## Shared foundation

- **JavaScript / TypeScript:** primary application, desktop-shell, UI, developer-tooling and cross-platform automation languages. Prefer TypeScript for new typed modules when the repository's build and test setup supports it.
- **Rust:** shared portable engine, security-sensitive primitives and performance-critical cross-platform modules.
- **C / C++ with CMake:** native operating-system integration and performance-critical components where platform APIs or existing native code require them.
- **Swift:** macOS-specific native integration.
- **PowerShell:** Windows-specific setup, diagnostics and build automation.
- **Shell:** macOS/Linux setup, build and verification automation.
- **Python:** optional engineering-only automation, repository analysis and offline QA where it materially simplifies a task. Do not add Python as a customer runtime dependency.

## Languages to use only when a real requirement exists

- **QML:** only if Brightdesk adopts a Qt-based interface or a specific Qt component. The current Electron interface does not need QML.
- **HLSL / GLSL:** only for a real GPU shader feature such as rendering, image processing or compute. Office document editing, forms, notes and task management do not need shader files merely to increase language coverage.
- **Go, Java, Kotlin, C#, Ruby, PHP and other languages:** introduce only for a concrete integration or platform requirement, with a maintainer, tests, build instructions and a clear dependency boundary.

## Repository boundaries

- Keep the ten approved customer products and Brightdesk's existing local-first, offline-capable design unchanged.
- Do not introduce Adobe dependencies, subscriptions, telemetry, cloud sync or customer-data uploads.
- Keep native code in the repository that owns the corresponding platform capability; use shared libraries only for genuinely shared behavior.
- Do not duplicate implementations across the Suite and product repositories. Prefer a shared package or engine API with clear ownership.
- Preserve each repository's supported runtime and build system. The current Brightdesk Node.js pin remains **24.22.2**; do not silently change it.
- A language is considered adopted only when real implementation code, automated checks and maintainer documentation exist.

## Inspect actual language coverage

From a local checkout of all repositories beside `Brightdesk-Developer-Tools`:

```sh
python3 tools/language_inventory.py
python3 tools/language_inventory.py --json
python3 tools/language_inventory.py --root /path/to/brightdesk-checkouts --strict
python3 -m unittest discover -s test -p 'test_*.py'
```

The inventory reads the current repository allowlist, scans checked-out source files, excludes common generated/dependency directories, and reports missing local checkouts separately. It is read-only and does not contact GitHub or execute project code.