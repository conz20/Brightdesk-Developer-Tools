from __future__ import annotations

import json
import os
import tempfile
import unittest
from pathlib import Path

from tools.portfolio_audit import (
    api_contract_changes,
    audit_repository,
    build_report,
    checkout_path,
    scan_asset_evidence,
    scan_secrets,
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
        self.assertEqual(result["evidenceMissing"][0]["kind"], "font")

        digest = "a" * 64
        sidecar = Path(str(font) + ".license")
        sidecar.write_text(
            "Source: https://example.invalid/font\n"
            "SPDX-License-Identifier: OFL-1.1\n"
            "SHA256: " + digest + "\n"
            "Redistribution: allowed\n",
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
                "sha256": "b" * 64,
                "redistributionAllowed": True,
            }]
        }), encoding="utf-8")
        result = scan_asset_evidence(fonts, [font, manifest])
        self.assertEqual(result["evidenceMissing"], [])

    def test_api_contract_without_git_baseline_is_not_assumed_compatible(self) -> None:
        pages = self.repo("Brightdesk-Pages")
        contract = pages / "api" / "openapi.yaml"
        contract.parent.mkdir()
        contract.write_text("openapi: 3.1.0\n", encoding="utf-8")
        result = api_contract_changes(pages, [contract], "main")
        self.assertFalse(result["baselineAvailable"])
        self.assertEqual(result["status"], "baseline-unavailable")
        self.assertEqual(result["contractFiles"], ["api/openapi.yaml"])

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

if __name__ == "__main__":
    unittest.main()
