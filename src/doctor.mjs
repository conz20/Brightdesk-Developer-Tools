import fs from 'node:fs';
import path from 'node:path';

const PLATFORM_NAMES = new Map([
  ['darwin', 'macOS'],
  ['win32', 'Windows'],
  ['linux', 'Linux']
]);
const BRIGHTDESK_TOOLCHAIN = Object.freeze({ node: '24.22.3', electron: '45.2.1', electronBuilder: '26.18.0', rust: '1.100.1' });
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

const MAX_NODE_VERSION_FILE_BYTES = 256;
const MAX_WORKFLOW_FILE_BYTES = 1024 * 1024;

function readContainedRegularFile(rootDir, relativePath, maxBytes) {
  if (typeof relativePath !== 'string' || relativePath.length === 0 ||
      relativePath.includes('\\') ||
      path.posix.isAbsolute(relativePath) ||
      path.win32.isAbsolute(relativePath) ||
      /^[A-Za-z]:/.test(relativePath) ||
      relativePath.includes(String.fromCharCode(0))) {
    return { content: null, error: 'path must be a safe relative POSIX path inside the inspected repository' };
  }

  const segments = relativePath.split('/');
  if (segments.some(segment => segment.length === 0 || segment === '.' || segment === '..')) {
    return { content: null, error: 'path contains an empty, dot or parent segment' };
  }

  let realRoot;
  try {
    realRoot = fs.realpathSync(rootDir);
  } catch {
    return { content: null, error: 'repository root cannot be resolved' };
  }

  let current = realRoot;
  try {
    for (let index = 0; index < segments.length; index++) {
      current = path.join(current, segments[index]);
      const stat = fs.lstatSync(current);
      if (stat.isSymbolicLink()) {
        return { content: null, error: 'path resolves through a symbolic link' };
      }
      if (index < segments.length - 1 && !stat.isDirectory()) {
        return { content: null, error: 'an intermediate path segment is not a directory' };
      }
      if (index === segments.length - 1 && !stat.isFile()) {
        return { content: null, error: 'path does not name a regular file' };
      }
    }

    const realPath = fs.realpathSync(current);
    const relative = path.relative(realRoot, realPath);
    if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
      return { content: null, error: 'resolved file is outside the inspected repository' };
    }

    const before = fs.lstatSync(current);
    if (before.isSymbolicLink() || !before.isFile() || before.size > maxBytes) {
      return { content: null, error: before.size > maxBytes ? 'file exceeds the permitted size' : 'file is not a regular non-symlink file' };
    }

    let descriptor = null;
    try {
      const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0);
      descriptor = fs.openSync(realPath, flags);
      const opened = fs.fstatSync(descriptor);
      const after = fs.lstatSync(current);
      if (!opened.isFile() || after.isSymbolicLink() || !after.isFile() ||
          opened.dev !== before.dev || opened.ino !== before.ino ||
          opened.size !== before.size || after.dev !== opened.dev ||
          after.ino !== opened.ino || after.size !== opened.size) {
        return { content: null, error: 'file changed during safe inspection' };
      }
      return { content: fs.readFileSync(descriptor, 'utf8'), error: null };
    } finally {
      if (descriptor !== null) fs.closeSync(descriptor);
    }
  } catch {
    return { content: null, error: 'file cannot be safely read inside the inspected repository' };
  }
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
    const read = readContainedRegularFile(rootDir, file, MAX_NODE_VERSION_FILE_BYTES);
    const value = read.error ? null : exactNodeVersion(read.content.trim());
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
  let workflowsStat;
  try {
    workflowsStat = fs.lstatSync(workflowsPath);
  } catch {
    return;
  }
  if (workflowsStat.isSymbolicLink() || !workflowsStat.isDirectory()) return;
  const files = fs.readdirSync(workflowsPath).filter(file => /\.ya?ml$/i.test(file));
  const issues = [];
  let setupNodeSteps = 0;

  for (const file of files) {
    const workflowRelativePath = path.relative(rootDir, path.join(workflowsPath, file)).split(path.sep).join('/');
    const workflowRead = readContainedRegularFile(rootDir, workflowRelativePath, MAX_WORKFLOW_FILE_BYTES);
    if (workflowRead.error) {
      issues.push(file + ' is not a safe regular workflow file inside the inspected repository: ' + workflowRead.error + '.');
      continue;
    }
    const content = workflowRead.content;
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
        const pinRead = readContainedRegularFile(rootDir, filePin[1], MAX_NODE_VERSION_FILE_BYTES);
        if (pinRead.error) {
          issues.push(file + ' references ' + filePin[1] + ', which is not a safe regular file inside the inspected repository: ' + pinRead.error + '.');
        } else if (exactNodeVersion(pinRead.content.trim()) !== BRIGHTDESK_TOOLCHAIN.node) {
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
