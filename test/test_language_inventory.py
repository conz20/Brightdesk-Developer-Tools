"""Regression tests for the Brightdesk source-language inventory."""
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "tools" / "language_inventory.py"
SPEC = importlib.util.spec_from_file_location("language_inventory", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
assert SPEC and SPEC.loader
SPEC.loader.exec_module(MODULE)


class LanguageInventoryTests(unittest.TestCase):
    def test_counts_real_source_files_and_ignores_build_output(self):
        with tempfile.TemporaryDirectory() as temporary:
            repo = Path(temporary) / "Brightdesk-suite"
            (repo / "src").mkdir(parents=True)
            (repo / "node_modules" / "fake").mkdir(parents=True)
            (repo / "src" / "main.js").write_text("const value = 1;\n", encoding="utf-8")
            (repo / "src" / "engine.rs").write_text("pub fn run() {}\n", encoding="utf-8")
            (repo / "node_modules" / "fake" / "ignored.py").write_text("print('no')", encoding="utf-8")
            result = MODULE.scan_repository(repo)
            self.assertTrue(result["present"])
            self.assertEqual(result["files"], 2)
            self.assertEqual(set(result["languages"]), {"JavaScript", "Rust"})

    def test_detects_cmake_lists_without_extension(self):
        with tempfile.TemporaryDirectory() as temporary:
            repo = Path(temporary)
            (repo / "CMakeLists.txt").write_text("project(sample)", encoding="utf-8")
            result = MODULE.scan_repository(repo)
            self.assertEqual(result["languages"]["CMake"]["files"], 1)

    def test_missing_repository_is_reported_not_treated_as_empty_checkout(self):
        with tempfile.TemporaryDirectory() as temporary:
            result = MODULE.scan_repository(Path(temporary) / "not-checked-out")
            self.assertFalse(result["present"])
            self.assertEqual(result["files"], 0)



    def test_symlinked_source_files_are_not_followed_or_counted(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            repo = root / "Brightdesk-suite"
            repo.mkdir()
            external = root / "outside.py"
            external.write_text("print('outside')", encoding="utf-8")
            linked = repo / "external.py"
            try:
                linked.symlink_to(external)
            except (OSError, NotImplementedError):
                self.skipTest("symbolic links are unavailable in this environment")
            result = MODULE.scan_repository(repo)
            self.assertTrue(result["present"])
            self.assertEqual(result["files"], 0)
            self.assertEqual(result["languages"], {})

    def test_symlinked_checkouts_are_not_scanned(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            outside = root / "outside"
            outside.mkdir()
            (outside / "external.py").write_text("print('outside')", encoding="utf-8")
            checkout = root / "Brightdesk-suite"
            try:
                checkout.symlink_to(outside, target_is_directory=True)
            except (OSError, NotImplementedError):
                self.skipTest("symbolic links are unavailable in this environment")
            result = MODULE.scan_repository(checkout)
            self.assertFalse(result["present"])
            self.assertEqual(result["files"], 0)

    def test_allowlist_rejects_wrong_owner_and_unsafe_repository_names(self):
        invalid_names = [
            "other/Brightdesk-suite",
            "conz20/../outside",
            "conz20/../../outside",
            "conz20//empty",
            "conz20/absolute/name",
        ]
        for full_name in invalid_names:
            with self.subTest(full_name=full_name):
                with tempfile.TemporaryDirectory() as temporary:
                    root = Path(temporary)
                    tools = root / "Brightdesk-Developer-Tools"
                    (tools / "config").mkdir(parents=True)
                    (tools / "config" / "repository-allowlist.json").write_text(
                        json.dumps({"repositories": [{"fullName": full_name}]}),
                        encoding="utf-8",
                    )
                    with self.assertRaises(ValueError):
                        MODULE.build_report(root)

    def test_allowlist_rejects_checkout_symlink_that_points_outside_root(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            tools = root / "Brightdesk-Developer-Tools"
            (tools / "config").mkdir(parents=True)
            outside = root.parent / (root.name + "-outside")
            outside.mkdir()
            (outside / "external.py").write_text("print('outside')", encoding="utf-8")
            checkout = root / "Brightdesk-suite"
            try:
                checkout.symlink_to(outside, target_is_directory=True)
            except (OSError, NotImplementedError):
                self.skipTest("symbolic links are unavailable in this environment")
            (tools / "config" / "repository-allowlist.json").write_text(
                json.dumps({"repositories": [{"fullName": "conz20/Brightdesk-suite"}]}),
                encoding="utf-8",
            )
            try:
                with self.assertRaises(ValueError):
                    MODULE.build_report(root)
            finally:
                outside.unlink(missing_ok=True) if outside.is_symlink() else None
                import shutil
                shutil.rmtree(outside, ignore_errors=True)

    def test_portfolio_uses_the_checked_in_allowlist(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            tools = root / "Brightdesk-Developer-Tools"
            (tools / "config").mkdir(parents=True)
            (tools / "config" / "repository-allowlist.json").write_text(
                json.dumps({"repositories": [
                    {"fullName": "conz20/Brightdesk-suite"},
                    {"fullName": "conz20/Brightdesk-Engine"}
                ]}), encoding="utf-8"
            )
            (root / "Brightdesk-suite" / "src").mkdir(parents=True)
            (root / "Brightdesk-suite" / "src" / "index.js").write_text("x", encoding="utf-8")
            report = MODULE.build_report(root)
            self.assertEqual(report["repositoryCount"], 2)
            self.assertEqual(report["scannedCount"], 1)
            self.assertEqual(report["missingRepositories"], ["conz20/Brightdesk-Engine"])


if __name__ == "__main__":
    unittest.main()
