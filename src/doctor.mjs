import fs from 'node:fs';
import path from 'node:path';

const PLATFORM_NAMES = new Map([
  ['darwin', 'macOS'],
  ['win32', 'Windows'],
  ['linux', 'Linux']
]);
const LOCKFILES = [
  { name: 'npm', file: 'package-lock.json' },
  { name: 'npm', file: 'npm-shrinkwrap.json' },
  { name: 'pnpm', file: 'pnpm-lock.yaml' },
  { name: 'yarn', file: 'yarn.lock' }
];

function addCheck(checks, id, label, status, message) {
  checks.push({ id, label, status, message });
}

function readJson(filePath) {
  try {
    return { value: JSON.parse(fs.readFileSync(filePath, 'utf8')), error: null };
  } catch (error) {
    return { value: null, error };
  }
}

function readRustChannel(rootDir) {
  const tomlPath = path.join(rootDir, 'rust-toolchain.toml');
  const legacyPath = path.join(rootDir, 'rust-toolchain');
  if (fs.existsSync(tomlPath)) {
    const text = fs.readFileSync(tomlPath, 'utf8');
    const match = text.match(/^\s*channel\s*=\s*["']([^"']+)["']/m);
    return match ? { file: 'rust-toolchain.toml', channel: match[1] } : { file: 'rust-toolchain.toml', channel: null };
  }
  if (fs.existsSync(legacyPath)) {
    const channel = fs.readFileSync(legacyPath, 'utf8').trim().split(/\s+/)[0];
    return { file: 'rust-toolchain', channel: channel || null };
  }
  return null;
}

function exactNodeVersion(value) {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^v?(\d+\.\d+\.\d+)$/);
  return match ? match[1] : null;
}

export function inspectProject({ rootDir = process.cwd(), nodeVersion = process.version, platform = process.platform } = {}) {
  const absoluteRoot = path.resolve(rootDir);
  const checks = [];
  const platformName = PLATFORM_NAMES.get(platform);
  addCheck(checks, 'platform', 'Operating system', platformName ? 'pass' : 'fail', platformName || ('Unsupported Node platform: ' + platform));

  const readmePath = path.join(absoluteRoot, 'README.md');
  const readmeExists = fs.existsSync(readmePath) && fs.statSync(readmePath).isFile();
  addCheck(checks, 'readme', 'Repository README', readmeExists ? 'pass' : 'fail', readmeExists ? 'README.md is present.' : 'README.md is missing.');

  const packagePath = path.join(absoluteRoot, 'package.json');
  let packageJson = null;
  let packageManager = null;
  let runtimeRequired = null;
  if (fs.existsSync(packagePath)) {
    const parsed = readJson(packagePath);
    if (parsed.error) {
      addCheck(checks, 'package-json', 'Package metadata', 'fail', 'package.json could not be parsed: ' + parsed.error.message);
    } else if (!parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
      addCheck(checks, 'package-json', 'Package metadata', 'fail', 'package.json must contain an object.');
    } else {
      packageJson = parsed.value;
      addCheck(checks, 'package-json', 'Package metadata', 'pass', 'package.json is valid JSON.');
      packageManager = typeof packageJson.packageManager === 'string' ? packageJson.packageManager.split('@')[0] : null;
      const rawEngine = packageJson.engines?.node;
      runtimeRequired = exactNodeVersion(rawEngine);
      if (rawEngine) {
        if (!runtimeRequired) {
          addCheck(checks, 'node-engine', 'Node.js requirement', 'warn', 'The declared Node.js engine is not a single exact version: ' + rawEngine);
        } else {
          const actual = String(nodeVersion).replace(/^v/, '');
          addCheck(checks, 'node-version', 'Node.js runtime', actual === runtimeRequired ? 'pass' : 'fail', actual === runtimeRequired ? 'Node.js ' + runtimeRequired + ' is active.' : 'Requires Node.js ' + runtimeRequired + '; found ' + actual + '.');
        }
      } else {
        addCheck(checks, 'node-engine', 'Node.js requirement', 'warn', 'package.json does not declare engines.node.');
      }
      if (!packageJson.scripts || typeof packageJson.scripts.test !== 'string') {
        addCheck(checks, 'test-script', 'Test command', 'warn', 'No npm test script is declared.');
      } else {
        addCheck(checks, 'test-script', 'Test command', 'pass', 'A test script is declared.');
      }
    }
  } else {
    addCheck(checks, 'package-json', 'Package metadata', 'skip', 'No package.json is present; this may be a non-Node repository.');
  }

  const detectedLockfiles = LOCKFILES.filter(item => fs.existsSync(path.join(absoluteRoot, item.file)));
  if (detectedLockfiles.length > 1) {
    addCheck(checks, 'lockfile-conflict', 'Dependency lockfile', 'fail', 'Multiple lockfiles are present: ' + detectedLockfiles.map(item => item.file).join(', ') + '.');
  } else if (packageJson && detectedLockfiles.length === 0) {
    addCheck(checks, 'package-lock', 'Dependency lockfile', 'fail', 'package.json exists but no supported lockfile was found.');
  } else if (detectedLockfiles.length === 1) {
    const lock = detectedLockfiles[0];
    if (packageManager && packageManager !== lock.name) {
      addCheck(checks, 'package-lock', 'Dependency lockfile', 'fail', 'packageManager declares ' + packageManager + ' but the detected lockfile is ' + lock.file + '.');
    } else if (lock.name === 'npm') {
      const parsedLock = readJson(path.join(absoluteRoot, lock.file));
      addCheck(checks, 'package-lock', 'Dependency lockfile', parsedLock.error ? 'fail' : 'pass', parsedLock.error ? lock.file + ' could not be parsed: ' + parsedLock.error.message : lock.file + ' is valid JSON.');
    } else {
      addCheck(checks, 'package-lock', 'Dependency lockfile', 'pass', lock.file + ' is present.');
    }
  } else {
    addCheck(checks, 'package-lock', 'Dependency lockfile', 'skip', 'No JavaScript package manifest requires a lockfile.');
  }

  const cargoTomlPath = path.join(absoluteRoot, 'Cargo.toml');
  if (fs.existsSync(cargoTomlPath)) {
    const cargoLockPath = path.join(absoluteRoot, 'Cargo.lock');
    addCheck(checks, 'cargo-lock', 'Rust dependency lockfile', fs.existsSync(cargoLockPath) ? 'pass' : 'fail', fs.existsSync(cargoLockPath) ? 'Cargo.lock is present.' : 'Cargo.toml exists but Cargo.lock is missing.');
    const rustToolchain = readRustChannel(absoluteRoot);
    if (!rustToolchain) {
      addCheck(checks, 'rust-toolchain', 'Rust toolchain pin', 'fail', 'Cargo.toml exists but no rust-toolchain.toml or rust-toolchain file is present.');
    } else if (!rustToolchain.channel) {
      addCheck(checks, 'rust-toolchain', 'Rust toolchain pin', 'fail', rustToolchain.file + ' does not declare a channel.');
    } else if (!/^\d+\.\d+\.\d+$/.test(rustToolchain.channel)) {
      addCheck(checks, 'rust-toolchain', 'Rust toolchain pin', 'warn', 'Rust toolchain is named ' + rustToolchain.channel + ', not pinned to an exact release number.');
    } else {
      addCheck(checks, 'rust-toolchain', 'Rust toolchain pin', 'pass', 'Rust ' + rustToolchain.channel + ' is pinned in ' + rustToolchain.file + '.');
    }
  } else {
    addCheck(checks, 'cargo-project', 'Rust project', 'skip', 'No Cargo.toml is present.');
  }

  const workflowsPath = path.join(absoluteRoot, '.github', 'workflows');
  if (fs.existsSync(workflowsPath) && fs.statSync(workflowsPath).isDirectory()) {
    addCheck(checks, 'ci-workflows', 'CI workflows', 'pass', 'A GitHub Actions workflows directory is present.');
  } else {
    addCheck(checks, 'ci-workflows', 'CI workflows', 'warn', 'No .github/workflows directory was found.');
  }

  return {
    tool: 'brightdesk-dev',
    root: absoluteRoot,
    ok: checks.every(check => check.status !== 'fail'),
    runtime: { actual: nodeVersion, required: runtimeRequired },
    platform: { id: platform, name: platformName || null },
    checks
  };
}
