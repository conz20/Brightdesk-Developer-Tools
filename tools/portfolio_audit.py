#!/usr/bin/env python3
"""Read-only security, licence, asset, API and release evidence audit for Brightdesk checkouts."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import stat
import subprocess
from pathlib import Path
from typing import Any

OWNER = "conz20"

TOOLCHAIN_STANDARDS_PATH = Path(__file__).resolve().parents[1] / "config" / "toolchain-standards.json"


def load_toolchain_standards() -> dict[str, Any]:
    data = json.loads(TOOLCHAIN_STANDARDS_PATH.read_text(encoding="utf-8"))
    required = {"node", "rust", "electron", "electronBuilder", "python", "ruby", "swift", "powershell", "cmake", "cCpp"}
    toolchains = data.get("toolchains") if isinstance(data, dict) else None
    if not isinstance(data, dict) or data.get("schemaVersion") != 1 or not isinstance(toolchains, dict) or not required.issubset(toolchains):
        raise ValueError("The canonical toolchain standards file is invalid.")
    for name in required - {"cCpp"}:
        record = toolchains[name]
        if not isinstance(record, dict) or not isinstance(record.get("version"), str) or not record["version"]:
            raise ValueError("The canonical toolchain version is missing: " + name)
        if record.get("channel") not in {"LTS", "stable"}:
            raise ValueError("The canonical toolchain must use a stable channel: " + name)
    return data


TOOLCHAIN_STANDARDS = load_toolchain_standards()
IGNORED_DIRS = {
    ".git", ".hg", ".svn", "node_modules", "vendor", "dist", "build", "target",
    "coverage", ".venv", "venv", "__pycache__", ".next", ".cache", "release",
    "out", "artifacts", ".turbo", ".idea", ".vscode"
}
TEXT_SUFFIXES = {
    ".c", ".h", ".cc", ".cpp", ".cxx", ".hpp", ".m", ".mm", ".rs", ".go",
    ".py", ".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".swift", ".cs",
    ".java", ".kt", ".php", ".rb", ".sh", ".bash", ".zsh", ".ps1", ".psm1",
    ".bat", ".cmd", ".html", ".htm", ".css", ".scss", ".json", ".jsonc",
    ".toml", ".yaml", ".yml", ".xml", ".sql", ".md", ".txt", ".ini", ".cfg",
    ".conf", ".properties", ".gradle", ".env", ".sample", ".example", ".pem", ".key"
}
SECRET_PATTERNS = (
    ("private-key", re.compile(r"-----BEGIN (?:OPENSSH |RSA |EC |DSA )?PRIVATE KEY-----")),
    ("github-token", re.compile(r"\bgh[pousr]_[A-Za-z0-9_]{25,}\b")),
    ("github-fine-grained-token", re.compile(r"\bgithub_pat_[A-Za-z0-9_]{35,}\b")),
    ("aws-access-key-id", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("npm-access-token", re.compile(r"\bnpm_[A-Za-z0-9]{36}\b")),
    ("slack-token", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{20,}\b")),
    ("openai-style-api-key", re.compile(r"\bsk-[A-Za-z0-9]{40,}\b")),
    ("aws-secret-access-key", re.compile(r"(?i)aws_secret_access_key\s*[:=]\s*['\"]?([A-Za-z0-9/+=]{40})")),
    ("bearer-credential", re.compile(r"(?i)authorization\s*:\s*bearer\s+[A-Za-z0-9._~-]{24,}")),
)
MEDIA_SUFFIXES = {
    ".ttf", ".otf", ".ttc", ".woff", ".woff2", ".eot",
    ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".ico"
}
FONT_SUFFIXES = {".ttf", ".otf", ".ttc", ".woff", ".woff2", ".eot"}
API_CONTRACT = re.compile(
    r"(^|/)(?:openapi|swagger|schema|graphql|public-api)(?:[^/]*\.(?:json|ya?ml|graphql|gql))?$"
    r"|\.proto$|\.graphql$|\.gql$|\.d\.ts$",
    re.IGNORECASE
)
SAFE_REF = re.compile(r"^[A-Za-z0-9._/-]{1,120}$")


def load_portfolio(root: Path) -> list[dict[str, Any]]:
    candidates = [
        root / "Brightdesk-Developer-Tools" / "config" / "repository-allowlist.json",
        root / "config" / "repository-allowlist.json",
    ]
    config = next((path for path in candidates if path.is_file()), None)
    if config is None:
        raise FileNotFoundError("Could not find config/repository-allowlist.json.")
    data = json.loads(config.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or data.get("owner") != OWNER or not isinstance(data.get("repositories"), list):
        raise ValueError("Repository allowlist is invalid or has an unexpected owner.")
    repositories = data["repositories"]
    seen: set[str] = set()
    for entry in repositories:
        if not isinstance(entry, dict):
            raise ValueError("Repository allowlist entries must be objects.")
        full_name = entry.get("fullName")
        if not isinstance(full_name, str) or not re.fullmatch(r"conz20/[A-Za-z0-9][A-Za-z0-9._-]{0,99}", full_name):
            raise ValueError("Repository allowlist contains an invalid conz20 repository identity.")
        if full_name in seen:
            raise ValueError("Repository allowlist contains a duplicate: " + full_name)
        seen.add(full_name)
    return repositories


def checkout_path(root: Path, full_name: str) -> Path:
    name = full_name.split("/", 1)[1]
    root = root.resolve()
    candidate = root / name
    if candidate.is_symlink():
        raise ValueError("Repository checkout must not be a symbolic link: " + full_name)
    try:
        candidate.resolve(strict=False).relative_to(root)
    except ValueError as error:
        raise ValueError("Repository checkout resolves outside the portfolio root: " + full_name) from error
    return candidate


def iter_regular_files(repository: Path):
    for current, directories, filenames in os.walk(repository, topdown=True, followlinks=False):
        current_path = Path(current)
        kept = []
        for name in directories:
            candidate = current_path / name
            try:
                mode = candidate.lstat().st_mode
            except OSError:
                continue
            if name not in IGNORED_DIRS and stat.S_ISDIR(mode):
                kept.append(name)
        directories[:] = kept
        for name in filenames:
            candidate = current_path / name
            try:
                mode = candidate.lstat().st_mode
            except OSError:
                continue
            if stat.S_ISREG(mode):
                yield candidate


def read_text(path: Path, maximum: int = 1_000_000) -> str | None:
    descriptor: int | None = None
    try:
        # Reject symlinks/reparse points on every platform. O_NOFOLLOW adds
        # open-time protection on systems that support the flag; matching the
        # opened file identity to the path before and after opening also helps
        # detect path replacement on platforms without O_NOFOLLOW.
        before = path.lstat()
        if not stat.S_ISREG(before.st_mode):
            return None
        flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0)
        descriptor = os.open(path, flags)
        info = os.fstat(descriptor)
        after = path.lstat()
        before_identity = (before.st_dev, before.st_ino)
        opened_identity = (info.st_dev, info.st_ino)
        after_identity = (after.st_dev, after.st_ino)
        if (
            not stat.S_ISREG(info.st_mode)
            or not stat.S_ISREG(after.st_mode)
            or info.st_size > maximum
            or (before.st_ino and before_identity != opened_identity)
            or (after.st_ino and after_identity != opened_identity)
        ):
            os.close(descriptor)
            descriptor = None
            return None
        with os.fdopen(descriptor, "r", encoding="utf-8") as stream:
            descriptor = None
            return stream.read(maximum + 1)
    except (OSError, UnicodeError):
        return None
    finally:
        if descriptor is not None:
            os.close(descriptor)


def scan_secrets(files: list[Path], repository: Path) -> list[dict[str, Any]]:
    findings: list[dict[str, Any]] = []
    for path in files:
        if path.suffix.lower() not in TEXT_SUFFIXES and not path.name.startswith(".env"):
            continue
        text = read_text(path)
        if text is None:
            continue
        for line_number, line in enumerate(text.splitlines(), start=1):
            for kind, pattern in SECRET_PATTERNS:
                if pattern.search(line):
                    findings.append({
                        "path": path.relative_to(repository).as_posix(),
                        "line": line_number,
                        "kind": kind,
                        "valueOmitted": True,
                    })
                    break
    return findings


def license_evidence(repository: Path, files: list[Path]) -> dict[str, Any]:
    license_files = sorted(
        path.relative_to(repository).as_posix()
        for path in files
        if path.parent == repository and re.fullmatch(r"(?:LICEN[CS]E|COPYING)(?:\.[A-Za-z0-9.-]+)?", path.name, re.IGNORECASE)
    )
    declarations: list[dict[str, str]] = []
    package_path = repository / "package.json"
    package_text = read_text(package_path)
    if package_text:
        try:
            package = json.loads(package_text)
            value = package.get("license") if isinstance(package, dict) else None
            if isinstance(value, str) and value.strip():
                declarations.append({"file": "package.json", "value": value.strip()[:120]})
        except json.JSONDecodeError:
            pass
    cargo_path = repository / "Cargo.toml"
    cargo_text = read_text(cargo_path)
    if cargo_text:
        match = re.search(r'(?m)^\s*license\s*=\s*["\']([^"\']{1,120})["\']', cargo_text)
        if match:
            declarations.append({"file": "Cargo.toml", "value": match.group(1).strip()})
    status = "present" if license_files or declarations else "missing"
    return {"status": status, "licenseFiles": license_files, "declaredLicences": declarations}


def file_sha256(path: Path, maximum: int = 40 * 1024 * 1024) -> str | None:
    descriptor: int | None = None
    try:
        flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0)
        descriptor = os.open(path, flags)
        info = os.fstat(descriptor)
        if not stat.S_ISREG(info.st_mode) or info.st_size > maximum:
            os.close(descriptor)
            descriptor = None
            return None
        digest = hashlib.sha256()
        total = 0
        with os.fdopen(descriptor, "rb") as stream:
            descriptor = None
            while True:
                chunk = stream.read(64 * 1024)
                if not chunk:
                    break
                total += len(chunk)
                if total > maximum:
                    return None
                digest.update(chunk)
        return digest.hexdigest()
    except OSError:
        return None
    finally:
        if descriptor is not None:
            os.close(descriptor)


def contained_evidence_file(repository: Path, relative: Any) -> Path | None:
    if not isinstance(relative, str) or not relative or "\\" in relative:
        return None
    candidate = Path(relative)
    if candidate.is_absolute() or any(part in {"", ".", ".."} for part in candidate.parts):
        return None
    root = repository.resolve()
    path = repository / candidate
    try:
        if path.is_symlink():
            return None
        resolved = path.resolve(strict=True)
        resolved.relative_to(root)
        if not resolved.is_file():
            return None
        return resolved
    except (OSError, ValueError):
        return None


def manifest_metadata(repository: Path, files: list[Path]) -> dict[str, dict[str, Any]]:
    metadata: dict[str, dict[str, Any]] = {}
    candidates = {
        "asset-manifest.json", "assets-manifest.json", "fonts-manifest.json",
        "manifest.assets.json", "manifest.fonts.json",
        "assets/manifest.json", "fonts/manifest.json", "catalogue/fonts.json",
    }
    for path in files:
        relative_manifest = path.relative_to(repository).as_posix()
        if path.name.lower() not in candidates and relative_manifest.lower() not in candidates:
            continue
        raw = read_text(path, 4_000_000)
        if raw is None:
            continue
        try:
            document = json.loads(raw)
        except json.JSONDecodeError:
            continue
        records = document if isinstance(document, list) else (
            document.get("assets", document.get("fonts", [])) if isinstance(document, dict) else []
        )
        if not isinstance(records, list):
            continue
        for record in records:
            if not isinstance(record, dict):
                continue
            asset_path = record.get("path")
            if isinstance(asset_path, str):
                relative = asset_path.replace("\\", "/").lstrip("./")
                metadata[relative] = record
            # Brightdesk Fonts catalogue records store binary files in files[].
            for face in record.get("files", []) if isinstance(record.get("files"), list) else []:
                if not isinstance(face, dict) or not isinstance(face.get("path"), str):
                    continue
                relative = face["path"].replace("\\", "/").lstrip("./")
                metadata[relative] = {
                    "source": record.get("source"),
                    "license": record.get("license"),
                    "rights": record.get("rights"),
                    "sha256": face.get("sha256"),
                    "fontFamily": record.get("family"),
                    "fontFile": face,
                }
    return metadata


def has_complete_asset_evidence(
    record: Any, repository: Path | None = None, asset: Path | None = None
) -> bool:
    if not isinstance(record, dict):
        return False

    # Brightdesk's approved asset manifest uses nested source and rights
    # objects, not a single source URL and SPDX string. Validate that contract
    # directly and verify both recorded digests against the checked-out files.
    source = record.get("source")
    rights = record.get("rights")
    digest = record.get("sha256") or record.get("SHA256")
    if isinstance(source, dict) and isinstance(rights, dict):
        source_type = source.get("type")
        source_complete = (
            source_type in {"original", "generated", "third-party"}
            and isinstance(source.get("creator"), str) and bool(source["creator"].strip())
            and isinstance(source.get("reference"), str) and bool(source["reference"].strip())
        )
        rights_complete = (
            isinstance(rights.get("name"), str) and bool(rights["name"].strip())
            and rights.get("redistribution") == "approved"
            and rights.get("bundleAllowed") is True
            and isinstance(rights.get("evidenceSha256"), str)
            and re.fullmatch(r"[a-fA-F0-9]{64}", rights["evidenceSha256"]) is not None
        )
        if not source_complete or not rights_complete:
            return False
        if not isinstance(digest, str) or re.fullmatch(r"[a-fA-F0-9]{64}", digest) is None:
            return False
        if repository is None or asset is None:
            return True
        evidence_file = contained_evidence_file(repository, rights.get("evidencePath"))
        if evidence_file is None:
            return False
        evidence_digest = file_sha256(evidence_file)
        asset_digest = file_sha256(asset)
        return bool(
            evidence_digest
            and asset_digest
            and evidence_digest.lower() == rights["evidenceSha256"].lower()
            and asset_digest.lower() == digest.lower()
        )

    # Brightdesk Fonts catalogue records use structured publisher/source and
    # exact licence-file references. Their own verifier checks full licence
    # text semantics; this portfolio scan additionally confirms that the
    # declared source, rights flags, local licence file and binary hash agree.
    source_value = record.get("source") or record.get("sourceUrl") or record.get("origin")
    licence = record.get("license") or record.get("licence") or record.get("spdx")
    if isinstance(source_value, dict) and isinstance(licence, dict):
        source_complete = (
            isinstance(source_value.get("name"), str) and bool(source_value["name"].strip())
            and isinstance(source_value.get("url"), str) and source_value["url"].startswith("https://")
            and isinstance(source_value.get("retrievedAt"), str) and bool(source_value["retrievedAt"].strip())
        )
        license_file = contained_evidence_file(repository, licence.get("textFile")) if repository else None
        license_text = read_text(license_file, 2_000_000) if license_file else None
        license_complete = (
            isinstance(licence.get("spdxId"), str) and bool(licence["spdxId"].strip())
            and isinstance(licence.get("licenseUrl"), str) and licence["licenseUrl"].startswith("https://")
            and isinstance(licence.get("copyright"), str) and bool(licence["copyright"].strip())
            and isinstance(licence.get("author"), str) and bool(licence["author"].strip())
            and licence.get("redistributionAllowed") is True
            and licence.get("embeddingAllowed") is True
            and isinstance(licence.get("modificationAllowed"), bool)
            and isinstance(licence.get("reservedFontName"), bool)
            and isinstance(license_text, str) and bool(license_text.strip())
        )
        if not source_complete or not license_complete:
            return False
        if not isinstance(digest, str) or re.fullmatch(r"[a-fA-F0-9]{64}", digest) is None:
            return False
        if asset is None:
            return True
        actual = file_sha256(asset)
        return bool(actual and actual.lower() == digest.lower())

    # Generic manifest contract for other third-party assets.
    redistribution = record.get("redistributionAllowed", record.get("redistributable"))
    embedding = record.get("embeddingAllowed", True)
    if not (
        isinstance(source_value, str) and bool(source_value.strip())
        and isinstance(licence, str) and bool(licence.strip())
        and isinstance(digest, str) and re.fullmatch(r"[a-fA-F0-9]{64}", digest) is not None
        and redistribution is True
        and (not asset or asset.suffix.lower() not in FONT_SUFFIXES or embedding is True)
    ):
        return False
    if asset is not None:
        actual = file_sha256(asset)
        if not actual or actual.lower() != digest.lower():
            return False
    return True


def has_complete_sidecar(asset: Path, is_font: bool = False) -> bool:
    sidecar = Path(str(asset) + ".license")
    content = read_text(sidecar, 16_384)
    if content is None:
        return False
    has_source = re.search(r"(?im)^\s*source\s*:\s*\S+", content)
    has_license = re.search(r"(?im)^\s*(?:spdx-license-identifier|license|licence)\s*:\s*\S+", content)
    expected_hash = re.search(r"(?im)^\s*sha256\s*:\s*([a-f0-9]{64})\s*$", content)
    has_redistribution = re.search(r"(?im)^\s*redistribution(?:-allowed)?\s*:\s*(?:yes|true|allowed|permitted)\s*$", content)
    has_embedding = re.search(r"(?im)^\s*embedding(?:-allowed)?\s*:\s*(?:yes|true|allowed|permitted)\s*$", content)
    actual_hash = file_sha256(asset)
    return bool(
        has_source and has_license and expected_hash and has_redistribution
        and (not is_font or has_embedding)
        and actual_hash and actual_hash.lower() == expected_hash.group(1).lower()
    )


def scan_asset_evidence(repository: Path, files: list[Path]) -> dict[str, Any]:
    manifests = manifest_metadata(repository, files)
    assets = [path for path in files if path.suffix.lower() in MEDIA_SUFFIXES]
    missing: list[dict[str, str]] = []
    unregistered: list[dict[str, str]] = []
    approved = 0
    fonts = 0
    for path in assets:
        relative = path.relative_to(repository).as_posix()
        is_font = path.suffix.lower() in FONT_SUFFIXES
        fonts += int(is_font)
        record = manifests.get(relative)
        if has_complete_asset_evidence(record, repository, path) or has_complete_sidecar(path, is_font):
            approved += 1
        elif record is not None or path.with_name(path.name + ".license").exists():
            missing.append({
                "path": relative,
                "kind": "font" if is_font else "image-asset",
                "reason": "registered-rights-evidence-or-sha256-validation-failed",
            })
        else:
            unregistered.append({
                "path": relative,
                "kind": "font" if is_font else "image-asset",
                "status": "not-approved-for-bundling",
            })
    return {
        "assetCount": len(assets),
        "fontCount": fonts,
        "approvedAssetCount": approved,
        "evidenceMissing": missing,
        "unregisteredAssets": unregistered,
        "manifestRecords": len(manifests),
    }


def api_contract_changes(repository: Path, files: list[Path], base_ref: str) -> dict[str, Any]:
    contracts = sorted(
        path.relative_to(repository).as_posix()
        for path in files
        if API_CONTRACT.search(path.relative_to(repository).as_posix())
    )
    if not (repository / ".git").exists():
        return {"baselineAvailable": False, "baseRef": base_ref, "contractFiles": contracts, "changedContractFiles": [], "status": "baseline-unavailable"}
    ref_parts = base_ref.split("/") if isinstance(base_ref, str) else []
    if (
        not isinstance(base_ref, str)
        or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._/-]{0,254}", base_ref)
        or ".." in base_ref
        or "//" in base_ref
        or any(not part or part.startswith(".") or part.endswith(".") or part.endswith(".lock") for part in ref_parts)
    ):
        return {"baselineAvailable": False, "baseRef": base_ref, "contractFiles": contracts, "changedContractFiles": [], "status": "baseline-unavailable"}
    try:
        result = subprocess.run(
            ["git", "diff", "--no-ext-diff", "--no-textconv", "--name-status", "--no-renames", base_ref + "...HEAD", "--"],
            cwd=repository, capture_output=True, text=True, timeout=8, check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return {"baselineAvailable": False, "baseRef": base_ref, "contractFiles": contracts, "changedContractFiles": [], "status": "baseline-unavailable"}
    if result.returncode != 0:
        return {"baselineAvailable": False, "baseRef": base_ref, "contractFiles": contracts, "changedContractFiles": [], "status": "baseline-unavailable"}
    changed: list[str] = []
    for line in result.stdout.splitlines():
        parts = line.split("\t", 1)
        if len(parts) == 2 and API_CONTRACT.search(parts[1]):
            changed.append({"change": parts[0], "path": parts[1]})
    return {
        "baselineAvailable": True,
        "baseRef": base_ref,
        "contractFiles": contracts,
        "changedContractFiles": changed,
        "status": "review-required" if changed else "no-contract-file-changes-detected",
    }


def release_readiness(repository: Path, files: list[Path], licence: dict[str, Any]) -> dict[str, Any]:
    relative = [path.relative_to(repository).as_posix() for path in files]
    workflow_files = [path for path in relative if path.startswith(".github/workflows/") and path.lower().endswith((".yml", ".yaml"))]
    workflow_text = "\n".join(read_text(repository / path, 1_000_000) or "" for path in workflow_files).lower()
    platform_targets = {
        "windows": bool(re.search(r"windows-(?:latest|20\d\d)", workflow_text)),
        "macos": bool(re.search(r"macos-(?:latest|1[0-9]+)", workflow_text)),
        "linux": bool(re.search(r"ubuntu-(?:latest|[0-9]+\.04)", workflow_text)),
    }
    package = {}
    package_text = read_text(repository / "package.json")
    if package_text:
        try:
            package = json.loads(package_text)
        except json.JSONDecodeError:
            package = {}
    test_command = bool(
        isinstance(package, dict) and isinstance(package.get("scripts"), dict)
        and isinstance(package["scripts"].get("test"), str)
        or (repository / "Cargo.toml").is_file()
        or (repository / "pyproject.toml").is_file()
        or (repository / "go.mod").is_file()
    )
    release_workflow = any(
        any(word in Path(path).name.lower() for word in ("release", "publish", "distribution"))
        for path in workflow_files
    )
    return {
        "readmePresent": "README.md" in relative,
        "licenceEvidence": licence["status"],
        "testOrBuildManifestPresent": test_command,
        "ciWorkflowPresent": bool(workflow_files),
        "releaseWorkflowPresent": release_workflow,
        "platformWorkflowTargets": platform_targets,
        "nativeBuildsVerified": False,
        "note": "Workflow files show intended targets only; successful native builds must be verified from current platform-specific CI runs.",
    }


def toolchain_evidence(repository: Path, files: list[Path]) -> dict[str, Any]:
    """Compare declared Brightdesk pins without installing or executing dependencies."""
    checks: list[dict[str, str]] = []
    by_relative = {path.relative_to(repository).as_posix(): path for path in files}
    package: dict[str, Any] = {}
    package_text = read_text(repository / "package.json")
    if package_text:
        try:
            parsed = json.loads(package_text)
            if isinstance(parsed, dict):
                package = parsed
        except json.JSONDecodeError:
            checks.append({"id": "package-json", "status": "unknown", "expected": "valid JSON", "actual": "invalid JSON"})
    engines = package.get("engines", {}) if isinstance(package.get("engines"), dict) else {}
    node_declared = bool(package_text)
    node_expected = TOOLCHAIN_STANDARDS["toolchains"]["node"]["version"]
    if node_declared:
        actual = engines.get("node")
        status = "pass" if actual == node_expected else "mismatch"
        checks.append({
            "id": "node-engine",
            "status": status,
            "expected": node_expected,
            "actual": str(actual) if actual is not None else "not declared",
        })

    for name in (".node-version", ".nvmrc"):
        path = repository / name
        if name in by_relative:
            text = read_text(path, 256)
            actual = text.strip() if text is not None else "unreadable"
            checks.append({
                "id": name,
                "status": "pass" if actual.removeprefix("v") == node_expected else "mismatch",
                "expected": node_expected,
                "actual": actual or "empty",
            })

    lock: dict[str, Any] = {}
    lock_text = read_text(repository / "package-lock.json", 8_000_000)
    if lock_text:
        try:
            lock_data = json.loads(lock_text)
            if isinstance(lock_data, dict) and isinstance(lock_data.get("packages"), dict):
                lock = lock_data["packages"]
        except json.JSONDecodeError:
            checks.append({"id": "npm-lock", "status": "unknown", "expected": "valid package-lock.json", "actual": "invalid JSON"})

    sections = ("dependencies", "devDependencies", "optionalDependencies")
    declared = {
        name: next((package.get(section, {}).get(name)
                    for section in sections
                    if isinstance(package.get(section), dict)
                    and isinstance(package.get(section, {}).get(name), str)), None)
        for name in ("electron", "electron-builder")
    }
    for name, standard_key in (("electron", "electron"), ("electron-builder", "electronBuilder")):
        expected = TOOLCHAIN_STANDARDS["toolchains"][standard_key]["version"]
        if declared[name] is not None:
            actual = declared[name]
            checks.append({
                "id": name,
                "status": "pass" if actual == expected else "mismatch",
                "expected": expected,
                "actual": actual,
            })
            lock_entry = lock.get("node_modules/" + name)
            resolved = lock_entry.get("version") if isinstance(lock_entry, dict) else None
            checks.append({
                "id": name + "-resolved",
                "status": "pass" if resolved == expected else "mismatch",
                "expected": expected,
                "actual": str(resolved) if resolved is not None else "not resolved in package-lock.json",
            })

    cargo_manifests = [path for path in by_relative if Path(path).name == "Cargo.toml"]
    if cargo_manifests:
        toolchain_candidates = [
            path for path in by_relative
            if Path(path).name in {"rust-toolchain", "rust-toolchain.toml"}
        ]
        nearest: list[tuple[int, str, str]] = []
        for manifest in cargo_manifests:
            manifest_parts = Path(manifest).parts[:-1]
            matches = []
            for candidate in toolchain_candidates:
                candidate_parts = Path(candidate).parts[:-1]
                if len(candidate_parts) <= len(manifest_parts) and manifest_parts[:len(candidate_parts)] == candidate_parts:
                    matches.append((len(candidate_parts), candidate))
            if matches:
                _, selected = max(matches)
                raw = read_text(repository / selected, 512) or ""
                if selected.endswith(".toml"):
                    match = re.search(r'(?m)^\s*channel\s*=\s*["\']([^"\']+)["\']', raw)
                    actual = match.group(1) if match else "channel not declared"
                else:
                    actual = raw.strip().split()[0] if raw.strip() else "channel not declared"
                nearest.append((len(manifest_parts), manifest, actual))
            else:
                nearest.append((0, manifest, "toolchain file missing"))
        for _, manifest, actual in nearest:
            checks.append({
                "id": "rust-toolchain",
                "status": "pass" if actual == TOOLCHAIN_STANDARDS["toolchains"]["rust"]["version"] else "mismatch",
                "expected": TOOLCHAIN_STANDARDS["toolchains"]["rust"]["version"],
                "actual": actual + " (" + manifest + ")",
            })

    # Sort source paths so one component's representative file is stable
    # across filesystem enumeration order and operating systems.
    rust_sources = sorted(
        relative for relative in by_relative
        if Path(relative).suffix.lower() == ".rs"
    )
    checked_rust_components: set[str] = set()
    for source in rust_sources:
        source_parts = Path(source).parts[:-1]
        has_cargo_ancestor = any(
            ((Path(*source_parts[:depth]) / "Cargo.toml").as_posix() if depth else "Cargo.toml") in by_relative
            for depth in range(len(source_parts), -1, -1)
        )
        if has_cargo_ancestor:
            continue
        selected = None
        for depth in range(len(source_parts), -1, -1):
            parent = Path(*source_parts[:depth])
            for name in ("rust-toolchain.toml", "rust-toolchain"):
                candidate = (parent / name).as_posix() if depth else name
                if candidate in by_relative:
                    selected = candidate
                    break
            if selected:
                break
        crate_root_parts = source_parts[:source_parts.index("src")] if "src" in source_parts else source_parts
        component_key = selected or (Path(*crate_root_parts).as_posix() if crate_root_parts else "<root>")
        if component_key in checked_rust_components:
            continue
        checked_rust_components.add(component_key)
        raw = read_text(repository / selected, 512) if selected else ""
        if selected and selected.endswith(".toml"):
            match = re.search(r"(?m)^\s*channel\s*=\s*['\"]([^'\"]+)['\"]", raw or "")
            actual = match.group(1) if match else "channel not declared"
        else:
            actual = (raw or "").strip().split()[0] if (raw or "").strip() else "toolchain file missing"
        expected = TOOLCHAIN_STANDARDS["toolchains"]["rust"]["version"]
        checks.append({
            "id": "rust-toolchain",
            "status": "pass" if actual == expected else "mismatch",
            "expected": expected,
            "actual": actual + " (" + (selected or source) + ")",
        })

    workflow_pins: list[tuple[str, str]] = []
    for relative in by_relative:
        if not relative.startswith(".github/workflows/") or not relative.lower().endswith((".yml", ".yaml")):
            continue
        raw = read_text(repository / relative, 1_000_000) or ""
        if not re.search(r"(?m)^\s*uses\s*:\s*actions/setup-node@", raw):
            continue
        for match in re.finditer(r'(?m)^\s*node-version\s*:\s*["\']?([^\s"\'#]+)', raw):
            workflow_pins.append((relative, match.group(1)))
    for relative, actual in workflow_pins:
        checks.append({
            "id": "workflow-node-version",
            "status": "pass" if actual == node_expected else "mismatch",
            "expected": node_expected,
            "actual": actual + " (" + relative + ")",
        })


    runtime_specs = (
        ("python", {".py"}, (".python-version",), "Python"),
        ("ruby", {".rb"}, (".ruby-version",), "Ruby"),
        ("swift", {".swift"}, (".swift-version",), "Swift"),
        ("powershell", {".ps1", ".psm1", ".psd1"}, (".powershell-version",), "PowerShell"),
    )
    for standard_key, suffixes, pin_names, label in runtime_specs:
        source_files = [
            relative for relative in by_relative
            if Path(relative).suffix.lower() in suffixes
            or (standard_key == "ruby" and (Path(relative).name == "Gemfile" or Path(relative).name.endswith(".gemspec")))
            or (standard_key == "swift" and Path(relative).name == "Package.swift")
        ]
        if not source_files:
            continue
        expected = TOOLCHAIN_STANDARDS["toolchains"][standard_key]["version"]
        selected_pins: set[str] = set()
        for source in source_files:
            parts = Path(source).parts[:-1]
            selected = next((
                (Path(*parts[:depth]) / pin_names[0]).as_posix() if depth else pin_names[0]
                for depth in range(len(parts), -1, -1)
                if ((Path(*parts[:depth]) / pin_names[0]).as_posix() if depth else pin_names[0]) in by_relative
            ), None)
            selected_pins.add(selected or "<missing>")
        for selected in sorted(selected_pins):
            raw = read_text(repository / selected, 256) if selected != "<missing>" else None
            actual = raw.strip() if raw is not None else "version pin missing"
            checks.append({
                "id": standard_key + "-version",
                "status": "pass" if actual.removeprefix("v") == expected else "mismatch",
                "expected": expected,
                "actual": actual + ("" if selected == "<missing>" else " (" + selected + ")"),
            })

    cmake_present = any(
        Path(relative).name == "CMakeLists.txt" or Path(relative).suffix.lower() == ".cmake"
        for relative in by_relative
    )
    if cmake_present:
        checks.append({
            "id": "cmake-runner-version",
            "status": "unknown",
            "expected": TOOLCHAIN_STANDARDS["toolchains"]["cmake"]["version"] + " on native CI runners",
            "actual": "not executed by this read-only source audit",
        })

    cpp_suffixes = {".c", ".h", ".cc", ".cpp", ".cxx", ".hpp", ".hh", ".hxx", ".m", ".mm"}
    if any(Path(relative).suffix.lower() in cpp_suffixes for relative in by_relative):
        checks.append({
            "id": "c-cpp-compiler",
            "status": "unknown",
            "expected": "native runner compiler version recorded per OS",
            "actual": TOOLCHAIN_STANDARDS["toolchains"]["cCpp"]["note"],
        })

    mismatches = sum(item["status"] == "mismatch" for item in checks)
    unknown = sum(item["status"] == "unknown" for item in checks)
    return {
        "status": "mismatch" if mismatches else "incomplete" if unknown else "consistent",
        "mismatchCount": mismatches,
        "unknownCount": unknown,
        "checks": checks,
    }


def audit_repository(repository: Path, role: str, base_ref: str) -> dict[str, Any]:
    try:
        mode = repository.lstat().st_mode
    except OSError:
        return {"present": False}
    if stat.S_ISLNK(mode) or not stat.S_ISDIR(mode):
        return {"present": False}
    files = list(iter_regular_files(repository))
    licence = license_evidence(repository, files)
    return {
        "present": True,
        "role": role,
        "fileCount": len(files),
        "secretFindings": scan_secrets(files, repository),
        "licence": licence,
        "assetEvidence": scan_asset_evidence(repository, files),
        "toolchainEvidence": toolchain_evidence(repository, files),
        "apiContracts": api_contract_changes(repository, files, base_ref),
        "releaseReadiness": release_readiness(repository, files, licence),
    }


def build_report(root: Path, base_ref: str = "main") -> dict[str, Any]:
    if not isinstance(base_ref, str) or not SAFE_REF.fullmatch(base_ref) or base_ref.startswith("-"):
        raise ValueError("Base ref must be a simple Git ref name.")
    root = root.resolve()
    portfolio = load_portfolio(root)
    repositories: dict[str, Any] = {}
    for entry in portfolio:
        full_name = entry["fullName"]
        repositories[full_name] = audit_repository(
            checkout_path(root, full_name), str(entry.get("role", "unknown")), base_ref
        )
    present = [item for item in repositories.values() if item.get("present")]
    secret_count = sum(len(item.get("secretFindings", [])) for item in present)
    missing_licences = sum(item.get("licence", {}).get("status") == "missing" for item in present)
    missing_asset_evidence = sum(len(item.get("assetEvidence", {}).get("evidenceMissing", [])) for item in present)
    unregistered_assets = sum(len(item.get("assetEvidence", {}).get("unregisteredAssets", [])) for item in present)
    toolchain_mismatches = sum(item.get("toolchainEvidence", {}).get("mismatchCount", 0) for item in present)
    toolchain_unknowns = sum(item.get("toolchainEvidence", {}).get("unknownCount", 0) for item in present)
    return {
        "owner": OWNER,
        "repositoryCount": len(portfolio),
        "scannedCount": len(present),
        "missingRepositories": [name for name, item in repositories.items() if not item.get("present")],
        "summary": {
            "secretFindings": secret_count,
            "repositoriesMissingLicenceEvidence": missing_licences,
            "assetsMissingProvenanceEvidence": missing_asset_evidence,
            "assetsNotApprovedForBundling": unregistered_assets,
            "toolchainMismatches": toolchain_mismatches,
            "toolchainUnknowns": toolchain_unknowns,
            "apiContractsNeedingReview": sum(
                len(item.get("apiContracts", {}).get("changedContractFiles", [])) for item in present
            ),
            "nativeBuildsVerified": 0,
        },
        "repositories": repositories,
        "limitations": [
            "Secret scanning uses high-confidence text patterns and is not a substitute for a dedicated full-history secret scanner.",
            "Licence and asset checks report evidence gaps; they do not provide legal advice or infer redistribution rights.",
            "API checks identify changed contract files against the selected local Git base ref; they do not prove semantic compatibility.",
            "Platform workflow labels are not build results. Successful Windows, macOS and Linux builds require current CI run evidence.",
            "Only local checkouts named in the checked-in conz20 allowlist are inspected. Missing checkouts are reported, never silently skipped.",
            "CMake and C/C++/Objective-C toolchain versions remain unknown until actual native runner evidence is recorded; unknown is not a passing result.",
            "Repository files are read only. No project script, build, install, network request or repository write is performed.",
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, help="Directory containing the approved Brightdesk checkouts.")
    parser.add_argument("--base-ref", default="main", help="Local Git base ref for API-contract path comparison.")
    parser.add_argument("--json", action="store_true", help="Print machine-readable JSON.")
    parser.add_argument("--strict", action="store_true", help="Fail on secret hits, missing licence or asset evidence, mismatches or unknown toolchain evidence, or missing local checkouts.")
    args = parser.parse_args()
    root = args.root or (Path.cwd().parent if Path.cwd().name == "Brightdesk-Developer-Tools" else Path.cwd())
    try:
        report = build_report(root, args.base_ref)
    except (OSError, ValueError, json.JSONDecodeError) as error:
        parser.error(str(error))
    if args.json:
        print(json.dumps(report, indent=2, sort_keys=True))
    else:
        summary = report["summary"]
        print(f"Brightdesk portfolio audit: {report['scannedCount']}/{report['repositoryCount']} checkouts scanned")
        print(f"  Secret pattern matches: {summary['secretFindings']}")
        print(f"  Repositories without licence evidence: {summary['repositoriesMissingLicenceEvidence']}")
        print(f"  Registered assets with invalid rights/hash evidence: {summary['assetsMissingProvenanceEvidence']}")
        print(f"  Unregistered assets not approved for bundling: {summary['assetsNotApprovedForBundling']}")
        print(f"  Toolchain pin mismatches: {summary['toolchainMismatches']}")
        print(f"  Unknown toolchain evidence: {summary['toolchainUnknowns']}")
        print(f"  API contract changes needing review: {summary['apiContractsNeedingReview']}")
        print("  Verified native builds: 0 (current platform CI evidence required)")
        if report["missingRepositories"]:
            print("Not checked out locally:")
            for name in report["missingRepositories"]:
                print("  - " + name)
        for name, item in report["repositories"].items():
            if not item.get("present"):
                continue
            print(f"\n{name}:")
            if item["secretFindings"]:
                print(f"  Secret findings: {len(item['secretFindings'])} (values withheld)")
            if item["licence"]["status"] == "missing":
                print("  Licence evidence: missing")
            if item["assetEvidence"]["evidenceMissing"]:
                print(f"  Registered assets with invalid rights/hash evidence: {len(item['assetEvidence']['evidenceMissing'])}")
            if item["assetEvidence"].get("unregisteredAssets"):
                print(f"  Unregistered assets not approved for bundling: {len(item['assetEvidence']['unregisteredAssets'])}")
            if item["apiContracts"]["status"] == "review-required":
                print(f"  API contract files changed: {len(item['apiContracts']['changedContractFiles'])}")
    if args.strict:
        summary = report["summary"]
        return int(bool(
            report["missingRepositories"] or summary["secretFindings"]
            or summary["repositoriesMissingLicenceEvidence"] or summary["assetsMissingProvenanceEvidence"]
            or summary["toolchainMismatches"] or summary["toolchainUnknowns"]
        ))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
