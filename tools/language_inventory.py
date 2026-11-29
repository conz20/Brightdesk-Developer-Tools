#!/usr/bin/env python3
"""Read-only source-language inventory for the local Brightdesk repository portfolio."""
from __future__ import annotations
import argparse
import json
import re
import stat
from collections import Counter
from pathlib import Path
from typing import Any

LANGUAGES = {
    ".c": "C", ".h": "C/C++ Header", ".cc": "C++", ".cpp": "C++",
    ".cxx": "C++", ".hpp": "C++ Header", ".hh": "C++ Header",
    ".py": "Python", ".qml": "QML", ".js": "JavaScript",
    ".mjs": "JavaScript", ".cjs": "JavaScript", ".jsx": "JavaScript",
    ".ts": "TypeScript", ".tsx": "TypeScript", ".rs": "Rust",
    ".swift": "Swift", ".ps1": "PowerShell", ".psm1": "PowerShell",
    ".psd1": "PowerShell", ".cmake": "CMake", ".hlsl": "HLSL",
    ".hlsli": "HLSL", ".glsl": "GLSL", ".vert": "GLSL",
    ".frag": "GLSL", ".sh": "Shell", ".bash": "Shell",
    ".zsh": "Shell", ".bat": "Batch", ".cmd": "Batch",
    ".go": "Go", ".java": "Java", ".kt": "Kotlin",
    ".kts": "Kotlin", ".cs": "C#", ".rb": "Ruby",
    ".php": "PHP", ".lua": "Lua", ".dart": "Dart",
    ".html": "HTML", ".css": "CSS", ".scss": "SCSS",
    ".sql": "SQL", ".r": "R", ".m": "Objective-C",
    ".mm": "Objective-C++",
}
IGNORED_DIRS = {".git", ".hg", ".svn", "node_modules", "vendor", "dist",
                "build", "target", "coverage", ".venv", "venv",
                "__pycache__", ".next", ".cache", "release", "out"}


def load_portfolio(root: Path) -> list[dict[str, Any]]:
    config = root / "Brightdesk-Developer-Tools" / "config" / "repository-allowlist.json"
    if not config.is_file():
        config = root / "config" / "repository-allowlist.json"
    data = json.loads(config.read_text(encoding="utf-8"))
    repositories = data.get("repositories")
    if not isinstance(repositories, list):
        raise ValueError("Repository allowlist must contain a repositories array.")
    return repositories


def scan_repository(repository: Path) -> dict[str, Any]:
    counts: Counter[str] = Counter()
    file_counts: Counter[str] = Counter()
    total_files = 0
    try:
        repository_stat = repository.lstat()
    except OSError:
        return {"present": False, "files": 0, "languages": {}}
    if stat.S_ISLNK(repository_stat.st_mode) or not stat.S_ISDIR(repository_stat.st_mode):
        return {"present": False, "files": 0, "languages": {}}

    for path in repository.rglob("*"):
        relative = path.relative_to(repository)
        if any(part in IGNORED_DIRS for part in relative.parts):
            continue
        try:
            entry_stat = path.lstat()
        except OSError:
            continue
        # Do not follow file or directory symlinks. A source-looking link can
        # otherwise make a local inventory inspect files outside the checkout.
        if stat.S_ISLNK(entry_stat.st_mode) or not stat.S_ISREG(entry_stat.st_mode):
            continue
        language = LANGUAGES.get(path.suffix.lower())
        if not language and path.name == "CMakeLists.txt":
            language = "CMake"
        if not language:
            continue
        total_files += 1
        file_counts[language] += 1
        counts[language] += entry_stat.st_size
    languages = {
        name: {"files": file_counts[name], "bytes": counts[name]}
        for name in sorted(counts, key=lambda item: (-counts[item], item.casefold()))
    }
    return {"present": True, "files": total_files, "languages": languages}


def repository_checkout_path(root: Path, full_name: Any) -> Path:
    if not isinstance(full_name, str):
        raise ValueError("Repository allowlist entries must have a string fullName.")
    parts = full_name.split("/")
    if len(parts) != 2 or parts[0] != "conz20":
        raise ValueError("Repository allowlist entries must use the conz20/REPOSITORY form.")
    name = parts[1]
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,99}", name) or name in {".", ".."}:
        raise ValueError("Repository allowlist contains an unsafe repository name.")

    root_path = root.resolve()
    checkout = root_path / name
    if checkout.is_symlink():
        raise ValueError("Repository checkout must not be a symbolic link: " + full_name)
    resolved = checkout.resolve(strict=False)
    try:
        resolved.relative_to(root_path)
    except ValueError as error:
        raise ValueError("Repository checkout resolves outside the portfolio root: " + full_name) from error
    return checkout


def build_report(root: Path) -> dict[str, Any]:
    root = root.resolve()
    entries = load_portfolio(root)
    repositories: dict[str, Any] = {}
    totals: Counter[str] = Counter()
    for entry in entries:
        if not isinstance(entry, dict):
            raise ValueError("Repository allowlist entries must be objects.")
        full_name = entry.get("fullName")
        checkout = repository_checkout_path(root, full_name)
        result = scan_repository(checkout)
        repositories[full_name] = result
        for language, stats in result["languages"].items():
            totals[language] += stats["bytes"]
    return {
        "owner": "conz20",
        "repositoryCount": len(entries),
        "scannedCount": sum(item["present"] for item in repositories.values()),
        "missingRepositories": [name for name, item in repositories.items() if not item["present"]],
        "portfolioLanguages": [
            {"language": name, "bytes": size}
            for name, size in sorted(totals.items(), key=lambda item: (-item[1], item[0].casefold()))
        ],
        "repositories": repositories,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, help="Directory containing the Brightdesk checkouts.")
    parser.add_argument("--json", action="store_true", help="Print machine-readable JSON.")
    parser.add_argument("--strict", action="store_true", help="Fail if an allowlisted repository is not checked out.")
    args = parser.parse_args()
    root = (args.root or (Path.cwd().parent if Path.cwd().name == "Brightdesk-Developer-Tools" else Path.cwd())).resolve()
    try:
        report = build_report(root)
    except (OSError, ValueError, json.JSONDecodeError) as error:
        parser.error(str(error))
    if args.json:
        print(json.dumps(report, indent=2, sort_keys=True))
    else:
        print(f"Brightdesk source inventory: {report['scannedCount']}/{report['repositoryCount']} repositories scanned")
        for language in report["portfolioLanguages"]:
            print(f"  {language['language']}: {language['bytes']:,} source bytes")
        if report["missingRepositories"]:
            print("Not checked out locally:")
            for name in report["missingRepositories"]:
                print(f"  - {name}")
        print("\nPer-repository language breakdown:")
        for name, details in report["repositories"].items():
            if not details["present"]:
                print(f"  {name}: not checked out")
            else:
                summary = ", ".join(
                    f"{language} ({stats['files']} files)"
                    for language, stats in details["languages"].items()
                ) or "no recognised source files"
                print(f"  {name}: {summary}")
    return 1 if args.strict and report["missingRepositories"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
