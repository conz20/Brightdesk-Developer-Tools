from __future__ import annotations

import hashlib
import json
import os
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path

from tools.portfolio_audit import (
    api_contract_changes,
    audit_repository,
    build_report,
    checkout_path,
    scan_asset_evidence,
    scan_secrets,
    toolchain_evidence,
)


class PortfolioAuditTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        tools_repo = self.root / "Brightdesk-Developer-Tools"
        (tools_repo / "config").mkdir(parents=True)
        self.config = tools_repo / "config" / "repository-allowlist.json"
        self.entries = [
            {"fullName": "conz20/Brightdesk-Pages", "role": "application"},
            {"fullName": "conz20/Brightdesk-Fonts", "role": "engineering"},
            {"fullName": "conz20/Brightdesk-Notes", "role": "application"},
        ]
        self.config.write_text(json.dumps({"owner": "conz20", "repositories": self.entries}), encoding="utf-8")

    def tearDown(self) -> None:
        self.temp.cleanup()

    def repo(self, name: str) -> Path:
        path = self.root / name
        path.mkdir(exist_ok=True)
        return path

    def test_reports_missing_checkouts_instead_of_treating_them_as_empty(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        (pages / "README.md").write_text("# Pages\n", encoding="utf-8")
        report = build_report(self.root)

        self.assertEqual(report["repositoryCount"], 3)
        self.assertEqual(report["scannedCount"], 1)
        self.assertEqual(report["missingRepositories"], [
            "conz20/Brightdesk-Fonts", "conz20/Brightdesk-Notes"
        ])

    def test_secret_pattern_match_reports_location_but_never_value(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        token = "ghp_" + "A" * 36
        source = pages / "config.js"
        source.write_text("const key = '" + token + "';\n", encoding="utf-8")
        findings = scan_secrets([source], pages)

        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["path"], "config.js")
        self.assertEqual(findings[0]["line"], 1)
        self.assertEqual(findings[0]["kind"], "github-token")
        self.assertTrue(findings[0]["valueOmitted"])
        self.assertNotIn(token, json.dumps(findings))

    def test_detects_private_key_and_stops_at_first_match_per_line(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        source = pages / "id_key.pem"
        source.write_text("-----BEGIN OPENSSH PRIVATE KEY-----\n", encoding="utf-8")
        findings = scan_secrets([source], pages)
        self.assertEqual(len(findings), 1)
        self.assertEqual(findings[0]["kind"], "private-key")

    def test_license_file_or_manifest_declaration_counts_as_evidence(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        (pages / "LICENSE").write_text("Original project licence text\n", encoding="utf-8")
        result = audit_repository(pages, "application", "main")
        self.assertEqual(result["licence"]["status"], "present")
        self.assertEqual(result["licence"]["licenseFiles"], ["LICENSE"])

    def test_reports_missing_project_license_evidence(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        result = audit_repository(pages, "application", "main")
        self.assertEqual(result["licence"]["status"], "missing")

    def test_font_needs_source_spdx_hash_and_redistribution_evidence(self) -> None:
        fonts = self.repo("Brightdesk-Fonts")
        font = fonts / "Example-Regular.woff2"
        font.write_bytes(b"not-a-real-font")
        result = scan_asset_evidence(fonts, [font])
        self.assertEqual(result["fontCount"], 1)
        self.assertEqual(result["evidenceMissing"], [])
        self.assertEqual(result["unregisteredAssets"][0]["kind"], "font")
        self.assertEqual(result["unregisteredAssets"][0]["status"], "not-approved-for-bundling")

        digest = hashlib.sha256(font.read_bytes()).hexdigest()
        sidecar = Path(str(font) + ".license")
        sidecar.write_text(
            "Source: https://example.invalid/font\n"
            "SPDX-License-Identifier: OFL-1.1\n"
            "SHA256: " + digest + "\n"
            "Redistribution: allowed\n"
            "Embedding: allowed\n",
            encoding="utf-8",
        )
        result = scan_asset_evidence(fonts, [font, sidecar])
        self.assertEqual(result["evidenceMissing"], [])

    def test_manifest_evidence_must_include_hash_and_explicit_redistribution(self) -> None:
        fonts = self.repo("Brightdesk-Fonts")
        font = fonts / "font.ttf"
        font.write_bytes(b"font")
        manifest = fonts / "fonts-manifest.json"
        manifest.write_text(json.dumps({
            "fonts": [{
                "path": "font.ttf",
                "source": "Original commissioned design",
                "license": "OFL-1.1",
                "sha256": hashlib.sha256(font.read_bytes()).hexdigest(),
                "redistributionAllowed": True,
                "embeddingAllowed": True,
            }]
        }), encoding="utf-8")
        result = scan_asset_evidence(fonts, [font, manifest])
        self.assertEqual(result["evidenceMissing"], [])

    def test_brightdesk_font_catalogue_source_licence_and_binary_hash_are_validated(self) -> None:
        fonts = self.repo("Brightdesk-Fonts")
        binary = fonts / "assets" / "fonts" / "sample" / "regular.woff2"
        binary.parent.mkdir(parents=True)
        binary.write_bytes(b"verified font payload")
        licence = fonts / "licenses" / "sample" / "OFL.txt"
        licence.parent.mkdir(parents=True)
        licence.write_text("SIL OPEN FONT LICENSE Version 1.1\\n", encoding="utf-8")
        catalogue = fonts / "catalogue" / "fonts.json"
        catalogue.parent.mkdir(parents=True)
        catalogue.write_text(json.dumps({
            "schemaVersion": 1,
            "fonts": [{
                "id": "sample-sans",
                "family": "Sample Sans",
                "source": {
                    "name": "Official sample foundry",
                    "url": "https://fonts.example.org/sample-sans",
                    "retrievedAt": "2026-12-02"
                },
                "license": {
                    "spdxId": "OFL-1.1",
                    "textFile": "licenses/sample/OFL.txt",
                    "licenseUrl": "https://openfontlicense.org/",
                    "copyright": "Copyright 2026 Sample Foundry",
                    "author": "Sample Foundry",
                    "redistributionAllowed": True,
                    "embeddingAllowed": True,
                    "modificationAllowed": True,
                    "reservedFontName": False
                },
                "files": [{
                    "path": "assets/fonts/sample/regular.woff2",
                    "sha256": hashlib.sha256(binary.read_bytes()).hexdigest()
                }]
            }]
        }), encoding="utf-8")
        result = scan_asset_evidence(fonts, [binary, licence, catalogue])
        self.assertEqual(result["approvedAssetCount"], 1)
        self.assertEqual(result["evidenceMissing"], [])
        self.assertEqual(result["unregisteredAssets"], [])

    def test_brightdesk_assets_nested_manifest_and_rights_record_are_validated(self) -> None:
        assets = self.repo("Brightdesk-Assets")
        image = assets / "assets" / "placeholders" / "image.svg"
        image.parent.mkdir(parents=True)
        image.write_text("<svg/>", encoding="utf-8")
        rights = assets / "docs" / "rights" / "placeholder-rights.md"
        rights.parent.mkdir(parents=True)
        rights.write_text("Original artwork rights record\\n", encoding="utf-8")
        manifest = assets / "assets" / "manifest.json"
        manifest.write_text(json.dumps({
            "schemaVersion": 1,
            "assets": [{
                "id": "placeholder-image",
                "path": "assets/placeholders/image.svg",
                "source": {
                    "type": "generated",
                    "creator": "Original Brightdesk artwork",
                    "reference": "https://github.com/conz20/Brightdesk-Assets"
                },
                "rights": {
                    "name": "Project-owner approval record",
                    "evidencePath": "docs/rights/placeholder-rights.md",
                    "evidenceSha256": hashlib.sha256(rights.read_bytes()).hexdigest(),
                    "redistribution": "approved",
                    "bundleAllowed": True,
                    "attributionRequired": False
                },
                "sha256": hashlib.sha256(image.read_bytes()).hexdigest()
            }]
        }), encoding="utf-8")
        files = [image, rights, manifest]
        result = scan_asset_evidence(assets, files)
        self.assertEqual(result["approvedAssetCount"], 1)
        self.assertEqual(result["evidenceMissing"], [])
        self.assertEqual(result["unregisteredAssets"], [])

    def test_brightdesk_asset_manifest_rejects_changed_asset_or_rights_evidence(self) -> None:
        assets = self.repo("Brightdesk-Assets")
        image = assets / "assets" / "placeholders" / "image.svg"
        image.parent.mkdir(parents=True)
        image.write_text("<svg/>", encoding="utf-8")
        rights = assets / "docs" / "rights" / "placeholder-rights.md"
        rights.parent.mkdir(parents=True)
        rights.write_text("Original artwork rights record\\n", encoding="utf-8")
        manifest = assets / "assets" / "manifest.json"
        manifest.write_text(json.dumps({
            "assets": [{
                "path": "assets/placeholders/image.svg",
                "source": {"type": "generated", "creator": "Brightdesk", "reference": "https://github.com/conz20/Brightdesk-Assets"},
                "rights": {
                    "name": "Owner approval",
                    "evidencePath": "docs/rights/placeholder-rights.md",
                    "evidenceSha256": "0" * 64,
                    "redistribution": "approved",
                    "bundleAllowed": True
                },
                "sha256": hashlib.sha256(image.read_bytes()).hexdigest()
            }]
        }), encoding="utf-8")
        result = scan_asset_evidence(assets, [image, rights, manifest])
        self.assertEqual(result["approvedAssetCount"], 0)
        self.assertEqual(result["evidenceMissing"][0]["path"], "assets/placeholders/image.svg")

    def test_unregistered_mirrored_artwork_is_not_misreported_as_a_broken_licence_record(self) -> None:
        assets = self.repo("Brightdesk-Assets")
        mirror = assets / "assets" / "product-icons" / "pages.svg"
        mirror.parent.mkdir(parents=True)
        mirror.write_text("<svg/>", encoding="utf-8")
        result = scan_asset_evidence(assets, [mirror])
        self.assertEqual(result["evidenceMissing"], [])
        self.assertEqual(result["unregisteredAssets"], [{
            "path": "assets/product-icons/pages.svg",
            "kind": "image-asset",
            "status": "not-approved-for-bundling"
        }])

    def test_api_contract_without_git_baseline_is_not_assumed_compatible(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        contract = pages / "api" / "openapi.yaml"
        contract.parent.mkdir()
        contract.write_text("openapi: 3.1.0\n", encoding="utf-8")
        result = api_contract_changes(pages, [contract], "main")
        self.assertFalse(result["baselineAvailable"])
        self.assertEqual(result["status"], "baseline-unavailable")
        self.assertEqual(result["contractFiles"], ["api/openapi.yaml"])

    def test_toolchain_audit_accepts_exact_current_brightdesk_pins(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        package = pages / "package.json"
        package.write_text(json.dumps({
            "engines": {"node": "26.14.0"},
            "devDependencies": {"electron": "45.6.1", "electron-builder": "26.18.1"},
        }), encoding="utf-8")
        (pages / ".node-version").write_text("26.14.0\n", encoding="utf-8")
        (pages / ".nvmrc").write_text("v26.14.0\n", encoding="utf-8")
        (pages / "package-lock.json").write_text(json.dumps({
            "packages": {
                "node_modules/electron": {"version": "45.6.1"},
                "node_modules/electron-builder": {"version": "26.18.1"},
            }
        }), encoding="utf-8")
        (pages / "Cargo.toml").write_text("[package]\nname='native'\n", encoding="utf-8")
        (pages / "rust-toolchain.toml").write_text('[toolchain]\nchannel = "1.100.1"\n', encoding="utf-8")
        workflows = pages / ".github" / "workflows"
        workflows.mkdir(parents=True)
        (workflows / "quality.yml").write_text(
            "steps:\n  - uses: actions/setup-node@v7\n    with:\n      node-version: 26.14.0\n",
            encoding="utf-8",
        )
        files = [path for path in pages.rglob("*") if path.is_file()]
        result = toolchain_evidence(pages, files)
        self.assertEqual(result["status"], "consistent")
        self.assertEqual(result["mismatchCount"], 0)

    def test_toolchain_audit_flags_mismatched_and_unresolved_pins(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        (pages / "package.json").write_text(json.dumps({
            "engines": {"node": "24.23.0"},
            "dependencies": {"electron": "45.2.1"},
        }), encoding="utf-8")
        (pages / "package-lock.json").write_text(json.dumps({"packages": {}}), encoding="utf-8")
        (pages / "Cargo.toml").write_text("[package]\nname='native'\n", encoding="utf-8")
        (pages / "rust-toolchain").write_text("1.99.1\n", encoding="utf-8")
        files = [path for path in pages.rglob("*") if path.is_file()]
        result = toolchain_evidence(pages, files)
        self.assertEqual(result["status"], "mismatch")
        self.assertGreaterEqual(result["mismatchCount"], 3)
        self.assertIn("node-engine", [item["id"] for item in result["checks"]])
        self.assertIn("electron-resolved", [item["id"] for item in result["checks"]])

    def test_rust_source_without_cargo_manifest_still_requires_a_stable_toolchain_pin(self) -> None:
        pages = self.repo("Brightdesk-Engine")
        (pages / "src").mkdir()
        (pages / "src" / "lib.rs").write_text("pub fn ready() -> bool { true }\\n", encoding="utf-8")
        (pages / "src" / "mod.rs").write_text("pub mod ready;\\n", encoding="utf-8")

        files = sorted(
            (path for path in pages.rglob("*") if path.is_file()),
            reverse=True,
        )
        result = toolchain_evidence(pages, files)
        rust_checks = [item for item in result["checks"] if item["id"] == "rust-toolchain"]

        self.assertEqual(len(rust_checks), 1)
        self.assertEqual(rust_checks[0]["status"], "mismatch")
        self.assertEqual(rust_checks[0]["actual"], "toolchain file missing (src/lib.rs)")

    def test_local_audit_counts_unknown_toolchain_evidence(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        (pages / "CMakeLists.txt").write_text("cmake_minimum_required(VERSION 4.0)\\n", encoding="utf-8")
        (pages / "src").mkdir()
        (pages / "src" / "main.cpp").write_text("int main() { return 0; }\\n", encoding="utf-8")
        (pages / "src" / "sample.m").write_text("int main(void) { return 0; }\\n", encoding="utf-8")
        (pages / "src" / "sample.mm").write_text("int main() { return 0; }\\n", encoding="utf-8")

        report = build_report(self.root)
        self.assertGreaterEqual(report["summary"]["toolchainUnknowns"], 2)

    def test_language_toolchain_audit_accepts_canonical_python_ruby_and_swift_pins(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        (pages / "tools").mkdir()
        (pages / "tools" / "audit.py").write_text("print('audit')\\n", encoding="utf-8")
        (pages / "tools" / "release.rb").write_text("puts 'release'\\n", encoding="utf-8")
        (pages / "Sources" ).mkdir()
        (pages / "Sources" / "main.swift").write_text("print(1)\\n", encoding="utf-8")
        (pages / "tools" / "release.ps1").write_text("Write-Output ready\\n", encoding="utf-8")
        (pages / ".python-version").write_text("3.15.2\n", encoding="utf-8")
        (pages / ".ruby-version").write_text("4.0.10\n", encoding="utf-8")
        (pages / ".swift-version").write_text("6.4.3\n", encoding="utf-8")
        (pages / ".powershell-version").write_text("7.7.0\n", encoding="utf-8")

        files = [path for path in pages.rglob("*") if path.is_file()]
        result = toolchain_evidence(pages, files)
        checks = {item["id"]: item for item in result["checks"]}

        self.assertEqual(checks["python-version"]["status"], "pass")
        self.assertEqual(checks["python-version"]["expected"], "3.15.2")
        self.assertEqual(checks["ruby-version"]["status"], "pass")
        self.assertEqual(checks["ruby-version"]["expected"], "4.0.10")
        self.assertEqual(checks["swift-version"]["status"], "pass")
        self.assertEqual(checks["swift-version"]["expected"], "6.4.3")
        self.assertEqual(checks["powershell-version"]["status"], "pass")
        self.assertEqual(checks["powershell-version"]["expected"], "7.7.0")

    def test_language_toolchain_audit_flags_missing_and_outdated_pins(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        (pages / "tool.py").write_text("print('tool')\\n", encoding="utf-8")
        (pages / "release.rb").write_text("puts 'release'\\n", encoding="utf-8")
        (pages / "main.swift").write_text("print(1)\\n", encoding="utf-8")
        (pages / "release.ps1").write_text("Write-Output ready\\n", encoding="utf-8")
        (pages / ".python-version").write_text("3.15.1\n", encoding="utf-8")
        (pages / ".ruby-version").write_text("3.4.13\n", encoding="utf-8")
        (pages / ".swift-version").write_text("6.4.2\n", encoding="utf-8")
        (pages / ".powershell-version").write_text("7.5.11\n", encoding="utf-8")

        files = [path for path in pages.rglob("*") if path.is_file()]
        result = toolchain_evidence(pages, files)
        checks = {item["id"]: item for item in result["checks"]}

        self.assertEqual(checks["python-version"]["status"], "mismatch")
        self.assertEqual(checks["ruby-version"]["status"], "mismatch")
        self.assertEqual(checks["swift-version"]["status"], "mismatch")
        self.assertEqual(checks["powershell-version"]["status"], "mismatch")
        self.assertGreaterEqual(result["mismatchCount"], 4)

    def test_cmake_and_c_cpp_compiler_versions_are_not_assumed_verified(self) -> None:
        pages = self.repo("Brightdesk-Engine")
        (pages / "CMakeLists.txt").write_text("cmake_minimum_required(VERSION 3.24)\\n", encoding="utf-8")
        (pages / "main.cpp").write_text("int main() { return 0; }\\n", encoding="utf-8")

        files = [path for path in pages.rglob("*") if path.is_file()]
        result = toolchain_evidence(pages, files)
        checks = {item["id"]: item for item in result["checks"]}

        self.assertEqual(checks["cmake-runner-version"]["status"], "unknown")
        self.assertEqual(checks["c-cpp-compiler"]["status"], "unknown")
        self.assertEqual(result["status"], "incomplete")

    def test_release_evidence_does_not_claim_native_builds_passed(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        (pages / "README.md").write_text("# Brightdesk Pages\n", encoding="utf-8")
        workflows = pages / ".github" / "workflows"
        workflows.mkdir(parents=True)
        (workflows / "quality.yml").write_text("runs-on: ubuntu-latest\n", encoding="utf-8")
        result = audit_repository(pages, "application", "main")

        release = result["releaseReadiness"]
        self.assertTrue(release["readmePresent"])
        self.assertTrue(release["ciWorkflowPresent"])
        self.assertTrue(release["platformWorkflowTargets"]["linux"])
        self.assertFalse(release["platformWorkflowTargets"]["windows"])
        self.assertFalse(release["nativeBuildsVerified"])

    def test_rejects_unsafe_allowlist_paths(self) -> None:
        with self.assertRaises(ValueError):
            checkout_path(self.root, "conz20/../outside")

    def test_does_not_follow_symbolic_links(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        outside = self.root / "outside.js"
        outside.write_text("ghp_" + "B" * 40, encoding="utf-8")
        link = pages / "linked.js"
        try:
            link.symlink_to(outside)
        except (OSError, NotImplementedError):
            self.skipTest("Symbolic links are not available in this environment.")
        result = scan_secrets([link], pages)
        self.assertEqual(result, [])

    def test_api_contract_audit_rejects_option_like_base_ref_without_running_git(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        (pages / ".git").mkdir()
        contract = pages / "api" / "openapi.yaml"
        contract.parent.mkdir()
        contract.write_text("openapi: 3.1.0\\n", encoding="utf-8")

        with patch("tools.portfolio_audit.subprocess.run") as run:
            result = api_contract_changes(pages, [contract], "--output=/tmp/brightdesk-audit.txt")

        run.assert_not_called()
        self.assertFalse(result["baselineAvailable"])
        self.assertEqual(result["status"], "baseline-unavailable")

    def test_api_contract_audit_disables_external_git_diff_helpers(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        (pages / ".git").mkdir()
        contract = pages / "api" / "openapi.yaml"
        contract.parent.mkdir()
        contract.write_text("openapi: 3.1.0\\n", encoding="utf-8")

        with patch("tools.portfolio_audit.subprocess.run") as run:
            run.return_value.returncode = 0
            run.return_value.stdout = ""
            result = api_contract_changes(pages, [contract], "main")

        self.assertTrue(result["baselineAvailable"])
        command = run.call_args.args[0]
        self.assertIn("--no-ext-diff", command)
        self.assertIn("--no-textconv", command)


if __name__ == "__main__":
    unittest.main()
