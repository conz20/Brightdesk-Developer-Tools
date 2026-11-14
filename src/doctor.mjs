import fs from 'node:fs';
import path from 'node:path';

const PLATFORM_NAMES = new Map([
  ['darwin', 'macOS'],
  ['win32', 'Windows'],
  ['linux', 'Linux']
]);
const BRIGHTDESK_TOOLCHAIN = Object.freeze({ node: '24.22.2', electron: '45.2.1', electronBuilder: '26.18.0', rust: '1.99.1' });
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

function readRustChannel(rootDir, manifestDir = rootDir) {
  let directory = path.resolve(manifestDir);
  const root = path.resolve(rootDir);
  while (directory === root || directory.startsWith(root + path.sep)) {
    for (const file of ['rust-toolchain.toml', 'rust-toolchain']) {
      const filePath = path.join(directory, file);
      if (!fs.existsSync(filePath)) continue;
      if (file === 'rust-toolchain.toml') {
        const text = fs.readFileSync(filePath, 'utf8');
        const match = text.match(/^\s*channel\s*=\s*["']([^"']+)["']/m);
        return {
          file: path.relative(root, filePath).split(path.sep).join('/'),
          channel: match ? match[1] : null
        };
      }
      const channel = fs.readFileSync(filePath, 'utf8').trim().split(/\s+/)[0];
      return {
        file: path.relative(root, filePath).split(path.sep).join('/'),
        channel: channel || null
      };
    }
    if (directory === root) break;
    directory = path.dirname(directory);
  }
  return null;
}

function findCargoWorkspaces(rootDir) {
  const candidates = [rootDir, path.join(rootDir, 'rust'), path.join(rootDir, 'native')];
  return candidates
    .map(directory => path.join(directory, 'Cargo.toml'))
    .filter(manifestPath => fs.existsSync(manifestPath) && fs.statSync(manifestPath).isFile())
    .map(manifestPath => ({
      directory: path.dirname(manifestPath),
      relativeManifest: path.relative(rootDir, manifestPath).split(path.sep).join('/')
    }));
}

function exactNodeVersion(value) {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^v?(\d+\.\d+\.\d+)$/);
  return match ? match[1] : null;
}


function declaredDependency(packageJson, name) {
  for (const section of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    const value = packageJson?.[section]?.[name];
    if (typeof value === 'string') return value;
  }
  return null;
}

function inspectNodeVersionFiles(rootDir, checks) {
  for (const [file, id] of [['.node-version', 'node-version-file'], ['.nvmrc', 'nvmrc']]) {
    const filePath = path.join(rootDir, file);
    if (!fs.existsSync(filePath)) continue;
    const value = exactNodeVersion(fs.readFileSync(filePath, 'utf8').trim());
    const status = value === BRIGHTDESK_TOOLCHAIN.node ? 'pass' : 'fail';
    addCheck(checks, id, file + ' runtime pin', status,
      status === 'pass'
        ? file + ' selects Node.js ' + BRIGHTDESK_TOOLCHAIN.node + '.'
        : file + ' must select exactly Node.js ' + BRIGHTDESK_TOOLCHAIN.node + '.');
  }
}

function inspectElectronDependencies(packageJson, lockJson, checks) {
  const electron = declaredDependency(packageJson, 'electron');
  const builder = declaredDependency(packageJson, 'electron-builder');
  if (!electron && !builder) return;

  if (electron) {
    const status = electron === BRIGHTDESK_TOOLCHAIN.electron ? 'pass' : 'fail';
    addCheck(checks, 'electron-version', 'Electron version', status,
      status === 'pass'
        ? 'Electron ' + BRIGHTDESK_TOOLCHAIN.electron + ' is pinned exactly.'
        : 'Brightdesk requires Electron ' + BRIGHTDESK_TOOLCHAIN.electron + ' exactly; package.json declares ' + electron + '.');
  }
  if (builder) {
    const status = builder === BRIGHTDESK_TOOLCHAIN.electronBuilder ? 'pass' : 'fail';
    addCheck(checks, 'electron-builder-version', 'electron-builder version', status,
      status === 'pass'
        ? 'electron-builder ' + BRIGHTDESK_TOOLCHAIN.electronBuilder + ' is pinned exactly.'
        : 'Brightdesk requires electron-builder ' + BRIGHTDESK_TOOLCHAIN.electronBuilder + ' exactly; package.json declares ' + builder + '.');
  } else if (electron) {
    addCheck(checks, 'electron-builder-version', 'electron-builder version', 'fail',
      'An Electron desktop product must declare electron-builder ' + BRIGHTDESK_TOOLCHAIN.electronBuilder + ' exactly.');
  }
  if (!electron && builder) {
    addCheck(checks, 'electron-version', 'Electron version', 'fail',
      'electron-builder is declared without the required Electron ' + BRIGHTDESK_TOOLCHAIN.electron + ' runtime.');
  }

  const packages = lockJson?.packages;
  for (const item of [
    { dependency: electron, name: 'electron', id: 'electron-lock-version', expected: BRIGHTDESK_TOOLCHAIN.electron },
    { dependency: builder, name: 'electron-builder', id: 'electron-builder-lock-version', expected: BRIGHTDESK_TOOLCHAIN.electronBuilder }
  ]) {
    if (!item.dependency) continue;
    const actual = packages?.['node_modules/' + item.name]?.version;
    const status = actual === item.expected ? 'pass' : 'fail';
    addCheck(checks, item.id, item.name + ' lockfile version', status,
      status === 'pass'
        ? item.name + ' ' + item.expected + ' is resolved in package-lock.json.'
        : 'package-lock.json must resolve ' + item.name + ' ' + item.expected + ' exactly; found ' + (actual || 'no locked package entry') + '.');
  }
}

function inspectWorkflowNodePins(rootDir, checks) {
  const workflowsPath = path.join(rootDir, '.github', 'workflows');
  if (!fs.existsSync(workflowsPath) || !fs.statSync(workflowsPath).isDirectory()) return;
  const files = fs.readdirSync(workflowsPath).filter(file => /\.ya?ml$/i.test(file));
  const issues = [];
  let setupNodeSteps = 0;

  for (const file of files) {
    const content = fs.readFileSync(path.join(workflowsPath, file), 'utf8');
    const lines = content.split(/\r?\n/);
    for (let index = 0; index < lines.length; index++) {
      const match = lines[index].match(/^(\s*)-\s+uses:\s*actions\/setup-node@/);
      if (!match) continue;
      setupNodeSteps++;
      const indent = match[1].length;
      const boundary = new RegExp('^ {' + indent + '}-\\s+');
      let end = index + 1;
      while (end < lines.length && !boundary.test(lines[end])) end++;
      const step = lines.slice(index, end).join('\n');
      const directPin = step.match(/^\s*node-version:\s*['"]?([^'"\s#]+)/m);
      if (directPin) {
        if (directPin[1] !== BRIGHTDESK_TOOLCHAIN.node) {
          issues.push(file + ' selects Node.js ' + directPin[1] + ' instead of ' + BRIGHTDESK_TOOLCHAIN.node + '.');
        }
        continue;
      }
      const filePin = step.match(/^\s*node-version-file:\s*['"]?([^'"\s#]+)/m);
      if (filePin) {
        const pinPath = path.resolve(rootDir, filePin[1]);
        if (!fs.existsSync(pinPath) || exactNodeVersion(fs.readFileSync(pinPath, 'utf8').trim()) !== BRIGHTDESK_TOOLCHAIN.node) {
          issues.push(file + ' references ' + filePin[1] + ', which does not pin Node.js ' + BRIGHTDESK_TOOLCHAIN.node + '.');
        }
      } else {
        issues.push(file + ' has an actions/setup-node step without an exact Node.js ' + BRIGHTDESK_TOOLCHAIN.node + ' pin.');
      }
    }
  }

  if (!setupNodeSteps) {
    addCheck(checks, 'ci-node-version', 'CI Node.js version', 'skip', 'No actions/setup-node steps were found.');
  } else if (issues.length) {
    addCheck(checks, 'ci-node-version', 'CI Node.js version', 'fail', issues.join(' '));
  } else {
    addCheck(checks, 'ci-node-version', 'CI Node.js version', 'pass',
      'All ' + setupNodeSteps + ' actions/setup-node step(s) use Node.js ' + BRIGHTDESK_TOOLCHAIN.node + '.');
  }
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
      runtimeRequired = BRIGHTDESK_TOOLCHAIN.node;
      const declaredEngine = exactNodeVersion(rawEngine);
      if (declaredEngine === BRIGHTDESK_TOOLCHAIN.node) {
        addCheck(checks, 'node-engine', 'Node.js requirement', 'pass', 'package.json pins Node.js ' + BRIGHTDESK_TOOLCHAIN.node + ' exactly.');
      } else {
        addCheck(checks, 'node-engine', 'Node.js requirement', 'fail',
          rawEngine
            ? 'Brightdesk requires engines.node to be exactly ' + BRIGHTDESK_TOOLCHAIN.node + '; package.json declares ' + rawEngine + '.'
            : 'package.json must declare engines.node as exactly ' + BRIGHTDESK_TOOLCHAIN.node + '.');
      }
      const actual = String(nodeVersion).replace(/^v/, '');
      addCheck(checks, 'node-version', 'Node.js runtime', actual === BRIGHTDESK_TOOLCHAIN.node ? 'pass' : 'fail',
        actual === BRIGHTDESK_TOOLCHAIN.node
          ? 'Node.js ' + BRIGHTDESK_TOOLCHAIN.node + ' is active.'
          : 'Brightdesk requires Node.js ' + BRIGHTDESK_TOOLCHAIN.node + '; found ' + actual + '.');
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

  const npmLock = detectedLockfiles.find(item => item.name === 'npm');
  let npmLockJson = null;
  if (npmLock) {
    npmLockJson = readJson(path.join(absoluteRoot, npmLock.file)).value;
  }
  if (packageJson) inspectElectronDependencies(packageJson, npmLockJson, checks);
  inspectNodeVersionFiles(absoluteRoot, checks);
  inspectWorkflowNodePins(absoluteRoot, checks);

  const cargoWorkspaces = findCargoWorkspaces(absoluteRoot);
  if (cargoWorkspaces.length) {
    cargoWorkspaces.forEach(workspace => {
      const suffix = cargoWorkspaces.length > 1
        ? ':' + workspace.relativeManifest.replace(/[^a-z0-9]+/gi, '-')
        : '';
      const labelPrefix = cargoWorkspaces.length > 1 ? workspace.relativeManifest + ' — ' : '';
      const cargoLockPath = path.join(workspace.directory, 'Cargo.lock');
      const lockExists = fs.existsSync(cargoLockPath) && fs.statSync(cargoLockPath).isFile();
      addCheck(checks, 'cargo-lock' + suffix, labelPrefix + 'Rust dependency lockfile',
        lockExists ? 'pass' : 'fail',
        lockExists
          ? workspace.relativeManifest + ' has its adjacent Cargo.lock.'
          : workspace.relativeManifest + ' exists but its adjacent Cargo.lock is missing.');

      const rustToolchain = readRustChannel(absoluteRoot, workspace.directory);
      const toolchainId = 'rust-toolchain' + suffix;
      if (!rustToolchain) {
        addCheck(checks, toolchainId, labelPrefix + 'Rust toolchain pin', 'fail',
          workspace.relativeManifest + ' has no applicable rust-toolchain.toml or rust-toolchain file.');
      } else if (!rustToolchain.channel) {
        addCheck(checks, toolchainId, labelPrefix + 'Rust toolchain pin', 'fail',
          rustToolchain.file + ' does not declare a channel.');
      } else if (rustToolchain.channel !== BRIGHTDESK_TOOLCHAIN.rust) {
        addCheck(checks, toolchainId, labelPrefix + 'Rust toolchain pin', 'fail',
          'Brightdesk requires Rust ' + BRIGHTDESK_TOOLCHAIN.rust + ' exactly; ' + rustToolchain.file + ' declares ' + rustToolchain.channel + '.');
      } else {
        addCheck(checks, toolchainId, labelPrefix + 'Rust toolchain pin', 'pass',
          'Rust ' + BRIGHTDESK_TOOLCHAIN.rust + ' is pinned in ' + rustToolchain.file + '.');
      }
    });
  } else {
    addCheck(checks, 'cargo-project', 'Rust project', 'skip', 'No Cargo.toml was found at the repository root, rust/ or native/.');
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
