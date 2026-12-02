const OWNER = 'conz20';
const IGNORED = new Set(['.git', 'node_modules', 'vendor', 'dist', 'build', 'target', 'coverage']);
const CONFIG_NAMES = new Set([
  'package.json', 'package-lock.json', 'npm-shrinkwrap.json',
  '.node-version', '.nvmrc', '.python-version', '.ruby-version', '.swift-version', '.powershell-version',
  'rust-toolchain', 'rust-toolchain.toml', 'Cargo.toml', 'Cargo.lock',
  'CMakeLists.txt'
]);
const SOURCE_SUFFIXES = Object.freeze({
  node: new Set(['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx']),
  python: new Set(['.py']),
  ruby: new Set(['.rb']),
  swift: new Set(['.swift']),
  powershell: new Set(['.ps1', '.psm1', '.psd1']),
  rust: new Set(['.rs']),
  cpp: new Set(['.c', '.h', '.cc', '.cpp', '.cxx', '.hpp', '.hh', '.hxx', '.m', '.mm'])
});
const SHA = /^[a-f0-9]{40}$/i;
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

export class GitHubToolchainAuditError extends Error {
  constructor(kind) {
    super('Toolchain audit incomplete: ' + kind);
    this.name = 'GitHubToolchainAuditError';
    this.kind = kind;
  }
}

function validateRepositories(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new TypeError('A non-empty approved repository allowlist is required.');
  }
  const seen = new Set();
  for (const value of values) {
    if (typeof value !== 'string') throw new TypeError('The repository allowlist contains an invalid entry.');
    const parts = value.split('/');
    if (parts.length !== 2 || parts[0] !== OWNER
        || !/^[A-Za-z0-9_.-]{1,100}$/.test(parts[1])
        || parts[1] === '.' || parts[1] === '..' || seen.has(value)) {
      throw new TypeError('The repository allowlist contains an invalid or duplicate repository.');
    }
    seen.add(value);
  }
  return [...seen].sort();
}

function validateStandards(value) {
  const required = ['node', 'rust', 'electron', 'electronBuilder', 'python', 'ruby', 'swift', 'powershell', 'cmake'];
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || value.schemaVersion !== 1
      || value.policy !== 'latest-official-stable-non-prerelease'
      || !value.toolchains || typeof value.toolchains !== 'object') {
    throw new TypeError('The canonical toolchain standards are invalid.');
  }
  for (const key of required) {
    const item = value.toolchains[key];
    if (!item || typeof item.version !== 'string' || !VERSION_PATTERN.test(item.version)
        || !['stable', 'LTS'].includes(item.channel)
        || typeof item.sourceUrl !== 'string' || !item.sourceUrl.startsWith('https://')) {
      throw new TypeError('A canonical stable toolchain record is missing or invalid: ' + key);
    }
  }
  if (!value.toolchains.cCpp || value.toolchains.cCpp.versionPolicy !== 'runner-managed') {
    throw new TypeError('C/C++ compiler policy must remain runner-managed.');
  }
  return value;
}

function parseHttpResponse(stdout) {
  if (typeof stdout !== 'string') throw new GitHubToolchainAuditError('empty-http-response');
  const split = stdout.search(/\r?\n\r?\n/);
  if (split < 0) throw new GitHubToolchainAuditError('invalid-http-response');
  const headers = stdout.slice(0, split).split(/\r?\n/);
  const status = Number(headers.shift()?.match(/^HTTP\/\S+\s+(\d{3})/)?.[1]);
  if (!Number.isInteger(status)) throw new GitHubToolchainAuditError('invalid-http-status');
  const body = stdout.slice(split).replace(/^\r?\n\r?\n/, '');
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    throw new GitHubToolchainAuditError('invalid-json-response');
  }
  return { status, data };
}

function decodeBlob(content, expectedSize) {
  if (typeof content !== 'string' || !Number.isSafeInteger(expectedSize)
      || expectedSize < 0 || expectedSize > 1024 * 1024) {
    throw new GitHubToolchainAuditError('invalid-blob-content');
  }
  const value = content.replace(/\s+/g, '');
  if (value.length > 1_400_000) throw new GitHubToolchainAuditError('toolchain-file-size-limit');
  if (value.length % 4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new GitHubToolchainAuditError('invalid-base64');
  }
  const bytes = Buffer.from(value, 'base64');
  if (bytes.toString('base64') !== value) throw new GitHubToolchainAuditError('invalid-base64');
  if (bytes.byteLength !== expectedSize) throw new GitHubToolchainAuditError('blob-size-mismatch');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new GitHubToolchainAuditError('invalid-utf8');
  }
}

function isSafePath(value) {
  if (typeof value !== 'string' || !value || value.startsWith('/') || value.includes('\\')) return false;
  const parts = value.split('/');
  return parts.every(part => part && part !== '.' && part !== '..');
}

function isIgnoredPath(path) {
  return path.split('/').some(part => IGNORED.has(part));
}

function isSourceFile(path, language) {
  return SOURCE_SUFFIXES[language].has(path.slice(path.lastIndexOf('.')).toLowerCase());
}

function parentDirectories(directory) {
  const parts = directory ? directory.split('/') : [];
  const result = [];
  while (parts.length) {
    result.push(parts.join('/'));
    parts.pop();
  }
  result.push('');
  return result;
}

function dirname(path) {
  const index = path.lastIndexOf('/');
  return index < 0 ? '' : path.slice(0, index);
}

function findNearestFile(fileMap, sourcePath, names) {
  for (const directory of parentDirectories(dirname(sourcePath))) {
    for (const name of names) {
      const candidate = directory ? directory + '/' + name : name;
      if (fileMap.has(candidate)) return candidate;
    }
  }
  return null;
}

function findNearestFiles(fileMap, sourcePath, names) {
  for (const directory of parentDirectories(dirname(sourcePath))) {
    const found = names.map(name => directory ? directory + '/' + name : name)
      .filter(candidate => fileMap.has(candidate));
    if (found.length) return found;
  }
  return [];
}

function addCheck(checks, repository, id, status, expected, actual, path = null) {
  checks.push({
    repository,
    id,
    status,
    expected,
    actual,
    ...(path ? { path } : {})
  });
}

function readVersion(text) {
  return typeof text === 'string' ? text.trim().replace(/^v/, '') : '';
}

function packageEntries(files) {
  const entries = [];
  for (const [path, source] of files) {
    if (path.split('/').at(-1) !== 'package.json') continue;
    let data;
    try {
      data = JSON.parse(source);
    } catch {
      entries.push({ path, error: 'invalid-package-json' });
      continue;
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      entries.push({ path, error: 'invalid-package-json' });
      continue;
    }
    entries.push({ path, data });
  }
  return entries;
}


function workspacePatterns(manifest) {
  const configured = manifest?.workspaces;
  if (Array.isArray(configured)) return configured.filter(item => typeof item === 'string');
  if (configured && typeof configured === 'object' && Array.isArray(configured.packages)) {
    return configured.packages.filter(item => typeof item === 'string');
  }
  return [];
}

function workspaceGlobMatches(pattern, directory) {
  const normalized = pattern.trim().replace(/^\.\//, '').replace(/\/+$/, '');
  if (!normalized || normalized.startsWith('!')) return false;
  let expression = '';
  for (let index = 0; index < normalized.length; index += 1) {
    const character = normalized[index];
    if (character === '*' && normalized[index + 1] === '*') {
      if (normalized[index + 2] === '/') {
        expression += '(?:.*/)?';
        index += 2;
      } else {
        expression += '.*';
        index += 1;
      }
    } else if (character === '*') {
      expression += '[^/]*';
    } else if (character === '?') {
      expression += '[^/]';
    } else {
      expression += character.replace(/[|\\{}()[\]^$+?.]/g, '\\function checkWorkflowPins(workflows, files, standards, checks, repository) {');
    }
  }
  return new RegExp('^' + expression + '
  for (const [path, source] of workflows) {
    const setupNodeBlocks = source.match(/^[ \t]*uses[ \t]*:[ \t]*actions\/setup-node@[^\s#]+/gm) ?? [];
    const setupPythonBlocks = source.match(/^[ \t]*uses[ \t]*:[ \t]*actions\/setup-python@[^\s#]+/gm) ?? [];
    if (setupNodeBlocks.length) {
      const versions = [...source.matchAll(/^[ \t]*node-version[ \t]*:[ \t]*["']?([^\s"'#]+)/gm)].map(match => match[1]);
      const versionFiles = [...source.matchAll(/^[ \t]*node-version-file[ \t]*:[ \t]*["']?([^\s"'#]+)/gm)].map(match => match[1]);
      if (versions.length) {
        for (const actual of versions) {
          addCheck(checks, repository, 'workflow-node-version',
            actual === standards.toolchains.node.version ? 'pass' : 'mismatch',
            standards.toolchains.node.version, actual, path);
        }
      }
      for (const file of versionFiles) {
        const content = files.get(file);
        const actual = readVersion(content);
        addCheck(checks, repository, 'workflow-node-version-file',
          actual === standards.toolchains.node.version ? 'pass' : 'mismatch',
          standards.toolchains.node.version,
          actual || 'version file missing or unreadable: ' + file, path);
      }
      if (!versions.length && !versionFiles.length) {
        addCheck(checks, repository, 'workflow-node-version', 'unknown',
          standards.toolchains.node.version, 'setup-node action does not declare a verifiable version', path);
      }
    }
    if (setupPythonBlocks.length) {
      const versions = [...source.matchAll(/^[ \t]*python-version[ \t]*:[ \t]*["']?([^\s"'#]+)/gm)].map(match => match[1]);
      const versionFiles = [...source.matchAll(/^[ \t]*python-version-file[ \t]*:[ \t]*["']?([^\s"'#]+)/gm)].map(match => match[1]);
      if (versions.length) {
        for (const actual of versions) {
          addCheck(checks, repository, 'workflow-python-version',
            actual === standards.toolchains.python.version ? 'pass' : 'mismatch',
            standards.toolchains.python.version, actual, path);
        }
      }
      for (const file of versionFiles) {
        const actual = readVersion(files.get(file));
        addCheck(checks, repository, 'workflow-python-version-file',
          actual === standards.toolchains.python.version ? 'pass' : 'mismatch',
          standards.toolchains.python.version,
          actual || 'version file missing or unreadable: ' + file, path);
      }
      if (!versions.length && !versionFiles.length) {
        addCheck(checks, repository, 'workflow-python-version', 'unknown',
          standards.toolchains.python.version, 'setup-python action does not declare a verifiable version', path);
      }
    }
  }
}

function inspectRepositoryFiles(repository, role, sourcePaths, files, standards, treeSha) {
  const checks = [];
  const warnings = [];
  const packages = packageEntries(files);
  const cargoManifests = [...files.keys()].filter(path => path.split('/').at(-1) === 'Cargo.toml');
  const nodeSources = sourcePaths.filter(path => isSourceFile(path, 'node'));
  const pythonSources = sourcePaths.filter(path => isSourceFile(path, 'python'));
  const rubySources = sourcePaths.filter(path => isSourceFile(path, 'ruby')
    || path.split('/').at(-1) === 'Gemfile' || path.endsWith('.gemspec'));
  const swiftSources = sourcePaths.filter(path => isSourceFile(path, 'swift'));
  const powershellSources = sourcePaths.filter(path => isSourceFile(path, 'powershell'));
  const rustSources = sourcePaths.filter(path => isSourceFile(path, 'rust'));
  const cppSources = sourcePaths.filter(path => isSourceFile(path, 'cpp'));
  const cmakeSources = sourcePaths.filter(path => path.split('/').at(-1) === 'CMakeLists.txt' || path.endsWith('.cmake'));

  for (const item of packages) {
    if (item.error) {
      addCheck(checks, repository, 'package-json', 'mismatch', 'valid package.json', item.error, item.path);
      continue;
    }
    const manifest = item.data;
    const workspace = findWorkspaceRoot(item.path, packages);
    const expectedNode = standards.toolchains.node.version;
    const declaredNode = typeof manifest.engines?.node === 'string' ? manifest.engines.node : '';
    const inheritedNode = typeof workspace?.data?.engines?.node === 'string'
      ? workspace.data.engines.node
      : '';
    const actualNode = declaredNode || inheritedNode;
    const actualNodeLabel = declaredNode || (inheritedNode
      ? inheritedNode + ' (inherited from ' + workspace.path + ')'
      : 'missing engines.node');
    addCheck(checks, repository, 'node-engine',
      actualNode === expectedNode ? 'pass' : 'mismatch',
      expectedNode, actualNodeLabel, item.path);

    for (const name of ['electron', 'electron-builder']) {
      const sections = ['dependencies', 'devDependencies', 'optionalDependencies'];
      const declared = sections.map(section => manifest[section]?.[name]).find(value => typeof value === 'string');
      if (declared === undefined) continue;
      const standardKey = name === 'electron' ? 'electron' : 'electronBuilder';
      const expected = standards.toolchains[standardKey].version;
      addCheck(checks, repository, name + '-declared',
        declared === expected ? 'pass' : 'mismatch', expected, declared, item.path);

      const manifestDirectory = dirname(item.path);
      const lockCandidates = ['package-lock.json', 'npm-shrinkwrap.json']
        .map(name => manifestDirectory ? manifestDirectory + '/' + name : name);
      const localLockPath = lockCandidates.find(candidate => files.has(candidate)) ?? null;
      const workspaceDirectory = workspace ? dirname(workspace.path) : null;
      const workspaceLockCandidates = workspace
        ? ['package-lock.json', 'npm-shrinkwrap.json'].map(name =>
          workspaceDirectory ? workspaceDirectory + '/' + name : name)
        : [];
      const workspaceLockPath = workspaceLockCandidates.find(candidate => files.has(candidate)) ?? null;
      const lockPath = localLockPath ?? workspaceLockPath;
      if (!lockPath) {
        addCheck(checks, repository, name + '-resolved', 'unknown',
          expected, 'no matching package-lock.json or npm-shrinkwrap.json', item.path);
      } else {
        let lock;
        try {
          lock = JSON.parse(files.get(lockPath));
        } catch {
          addCheck(checks, repository, name + '-resolved', 'unknown',
            expected, 'invalid lockfile JSON', lockPath);
          continue;
        }
        const resolved = lock?.packages?.['node_modules/' + name]?.version
          ?? lock?.dependencies?.[name]?.version
          ?? null;
        addCheck(checks, repository, name + '-resolved',
          resolved === expected ? 'pass' : 'mismatch',
          expected, resolved ?? 'not resolved in matching lockfile', lockPath);
      }
    }
  }

  const rustTargets = [...new Set([...cargoManifests, ...rustSources])];
  const checkedRustPins = new Set();
  for (const target of rustTargets) {
    const targetParts = target.split('/');
    const targetIsCargoManifest = targetParts.at(-1) === 'Cargo.toml';
    const targetDirectory = targetIsCargoManifest ? targetParts.slice(0, -1) : targetParts.slice(0, -1);
    const cargoAncestor = targetIsCargoManifest ? target : (() => {
      for (let depth = targetDirectory.length; depth >= 0; depth -= 1) {
        const candidate = (targetDirectory.slice(0, depth).join('/') + (depth ? '/' : '') + 'Cargo.toml');
        if (files.has(candidate)) return candidate;
      }
      return null;
    })();
    const sourceRoot = targetDirectory.includes('src')
      ? targetDirectory.slice(0, targetDirectory.indexOf('src')).join('/')
      : targetDirectory.join('/');
    const toolchainPath = findNearestFile(files, target, ['rust-toolchain.toml', 'rust-toolchain']);
    const checkKey = toolchainPath ?? cargoAncestor ?? ('source-root:' + (sourceRoot || '<root>'));
    if (checkedRustPins.has(checkKey)) continue;
    checkedRustPins.add(checkKey);
    const source = toolchainPath ? files.get(toolchainPath) : '';
    const channel = toolchainPath?.endsWith('.toml')
      ? source.match(/^[ \t]*channel[ \t]*=[ \t]*["']([^"']+)["']/m)?.[1] ?? ''
      : readVersion(source);
    const expected = standards.toolchains.rust.version;
    addCheck(checks, repository, 'rust-toolchain',
      channel === expected ? 'pass' : 'mismatch',
      expected, channel || 'toolchain pin missing', toolchainPath ?? target);
  }

  const nodeTargets = [
    ...packages.filter(item => item.data).map(item => item.path),
    ...nodeSources
  ];
  const checkedNodeSelectors = new Set();
  for (const target of nodeTargets) {
    const selectorPaths = findNearestFiles(files, target, ['.node-version', '.nvmrc']);
    if (!selectorPaths.length) {
      if (nodeSources.includes(target) && !packages.some(item => item.path === target)) {
        addCheck(checks, repository, 'node-runtime-selector', 'mismatch',
          standards.toolchains.node.version, 'no .node-version or .nvmrc selector found', target);
      }
      continue;
    }
    for (const selectorPath of selectorPaths) {
      if (checkedNodeSelectors.has(selectorPath)) continue;
      checkedNodeSelectors.add(selectorPath);
      const actual = readVersion(files.get(selectorPath));
      addCheck(checks, repository, 'node-runtime-selector',
        actual === standards.toolchains.node.version ? 'pass' : 'mismatch',
        standards.toolchains.node.version, actual || 'empty selector', selectorPath);
    }
  }

  const selectors = [
    ['python', pythonSources, '.python-version'],
    ['ruby', rubySources, '.ruby-version'],
    ['swift', swiftSources, '.swift-version'],
    ['powershell', powershellSources, '.powershell-version']
  ];
  for (const [language, sources, selectorName] of selectors) {
    if (!sources.length) continue;
    const expected = standards.toolchains[language].version;
    const uniquePaths = new Set(sources.map(source => findNearestFile(files, source, [selectorName]) ?? '<missing>'));
    for (const selectorPath of uniquePaths) {
      const actual = selectorPath === '<missing>' ? '' : readVersion(files.get(selectorPath));
      addCheck(checks, repository, language + '-version',
        actual === expected ? 'pass' : 'mismatch',
        expected, actual || selectorName + ' missing', selectorPath === '<missing>' ? null : selectorPath);
    }
  }

  if (cmakeSources.length) {
    addCheck(checks, repository, 'cmake-runner-version', 'unknown',
      standards.toolchains.cmake.version,
      'source tree uses CMake; exact native runner version has not been observed');
  }
  if (cppSources.length) {
    addCheck(checks, repository, 'c-cpp-compiler', 'unknown',
      'native runner compiler version recorded per OS',
      'C/C++/Objective-C compiler is runner-managed and is not inferred from source files');
  }

  const workflows = [...files.entries()].filter(([path]) =>
    path.startsWith('.github/workflows/') && /\.(?:yml|yaml)$/i.test(path));
  checkWorkflowPins(workflows, files, standards, checks, repository);

  const hasApplicableWork = Boolean(
    packages.length || cargoManifests.length || rustSources.length || nodeSources.length || pythonSources.length
    || rubySources.length || swiftSources.length || powershellSources.length || cppSources.length || cmakeSources.length
    || workflows.length
  );
  const mismatchCount = checks.filter(item => item.status === 'mismatch').length;
  const unknownCount = checks.filter(item => item.status === 'unknown').length;
  const status = mismatchCount ? 'mismatch' : unknownCount ? 'incomplete' : 'consistent';
  return {
    repository,
    role,
    mainTreeSha: treeSha,
    status: hasApplicableWork ? status : 'not-applicable',
    applicable: hasApplicableWork,
    checkCount: checks.length,
    mismatchCount,
    unknownCount,
    checks,
    warnings
  };
}

function markdownCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/[\r\n]/g, ' ').replace(String.fromCharCode(96), '\\' + String.fromCharCode(96));
}

export function formatGitHubToolchainAuditMarkdown(report) {
  const lines = [
    '# Brightdesk live toolchain audit',
    '',
    '- Generated: ' + report.generatedAt,
    '- Branch: ' + report.branch,
    '- Repositories: ' + report.summary.repositoriesChecked + '/' + report.summary.repositoriesExpected + ' read successfully',
    '- Complete: ' + (report.complete ? 'yes' : 'no'),
    '',
    '## Repository results',
    '',
    '| Repository | Role | Status | Checks | Mismatches | Unknown |',
    '|---|---|---|---:|---:|---:|'
  ];
  for (const item of report.repositories) {
    lines.push('| ' + markdownCell(item.repository) + ' | ' + markdownCell(item.role)
      + ' | ' + markdownCell(item.status) + ' | ' + item.checkCount
      + ' | ' + item.mismatchCount + ' | ' + item.unknownCount + ' |');
  }
  const findings = report.repositories.flatMap(item => item.checks
    .filter(check => check.status !== 'pass')
    .map(check => ({ repository: item.repository, check })));
  if (findings.length) {
    lines.push('', '## Items requiring attention', '', '| Repository | Check | Status | Expected | Actual | File |', '|---|---|---|---|---|---|');
    for (const item of findings) {
      lines.push('| ' + markdownCell(item.repository) + ' | ' + markdownCell(item.check.id)
        + ' | ' + markdownCell(item.check.status) + ' | ' + markdownCell(item.check.expected)
        + ' | ' + markdownCell(item.check.actual) + ' | ' + markdownCell(item.check.path ?? 'not supplied') + ' |');
    }
  }
  lines.push('', 'This is a read-only GitHub main-branch file audit. It does not clone repositories, install toolchains, run builds, execute project code, or write to GitHub. Unknown native CMake and C/C++/Objective-C runner versions are not treated as passing.');
  return lines.join('\n') + '\n';
}

export function createGitHubToolchainAuditClient({
  allowlistedRepositories,
  repositoryRoles = {},
  standards,
  run,
  concurrency = 4,
  now = () => new Date()
} = {}) {
  const repositories = validateRepositories(allowlistedRepositories);
  const baseline = validateStandards(standards);
  if (typeof run !== 'function') throw new TypeError('A GitHub CLI runner is required.');
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) {
    throw new TypeError('concurrency must be between 1 and 8.');
  }
  if (typeof now !== 'function') throw new TypeError('now must be a function.');

  async function request(repository, path) {
    const prefix = '/repos/' + repository + '/git/';
    const isTree = path === prefix + 'trees/main?recursive=1';
    const isBlob = /^\/repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/git\/blobs\/[a-f0-9]{40}$/i.test(path);
    if (!repositories.includes(repository) || (!isTree && !isBlob)) {
      throw new GitHubToolchainAuditError('endpoint-not-allowlisted');
    }
    const response = await run(['api', '--include', path]);
    if (response?.status >= 400) throw new GitHubToolchainAuditError('http-' + response.status);
    const parsed = parseHttpResponse(response?.stdout);
    if (parsed.status !== 200) {
      throw new GitHubToolchainAuditError(parsed.status === 403 ? 'forbidden-or-rate-limited' : 'http-' + parsed.status);
    }
    return parsed.data;
  }

  async function inspect(repository) {
    try {
      const tree = await request(repository, '/repos/' + repository + '/git/trees/main?recursive=1');
      if (!Array.isArray(tree.tree) || tree.truncated !== false || !SHA.test(tree.sha ?? '')) {
        throw new GitHubToolchainAuditError('git-tree-truncated-or-invalid');
      }
      const sourcePaths = [];
      const relevant = [];
      for (const entry of tree.tree) {
        if (!entry || entry.type !== 'blob' || typeof entry.path !== 'string') continue;
        if (!isSafePath(entry.path) || isIgnoredPath(entry.path)) continue;
        const base = entry.path.split('/').at(-1);
        const isWorkflow = entry.path.startsWith('.github/workflows/') && /\.(?:yml|yaml)$/i.test(entry.path);
        const isConfig = CONFIG_NAMES.has(base) || isWorkflow || entry.path.endsWith('.cmake');
        const isSource = Object.values(SOURCE_SUFFIXES).some(set => set.has(entry.path.slice(entry.path.lastIndexOf('.')).toLowerCase()))
          || base === 'CMakeLists.txt' || base === 'Gemfile' || base.endsWith('.gemspec') || entry.path.endsWith('.cmake');
        if (isSource) sourcePaths.push(entry.path);
        if (isConfig) relevant.push(entry);
      }
      if (relevant.length > 120) throw new GitHubToolchainAuditError('too-many-toolchain-files');
      for (const entry of relevant) {
        if (entry.mode === '120000') throw new GitHubToolchainAuditError('toolchain-file-symlink');
        if (!SHA.test(entry.sha ?? '')) throw new GitHubToolchainAuditError('invalid-blob-sha');
        if (!Number.isSafeInteger(entry.size) || entry.size > 1024 * 1024) {
          throw new GitHubToolchainAuditError('toolchain-file-size-limit');
        }
      }
      const filesArray = new Array(relevant.length);
      let cursor = 0;
      await Promise.all(Array.from({ length: Math.min(concurrency, relevant.length) }, async () => {
        while (cursor < relevant.length) {
          const index = cursor++;
          const entry = relevant[index];
          const blob = await request(repository, '/repos/' + repository + '/git/blobs/' + entry.sha);
          if (!Number.isSafeInteger(blob.size) || blob.size !== entry.size) {
            throw new GitHubToolchainAuditError('blob-size-mismatch');
          }
          filesArray[index] = [entry.path, decodeBlob(blob.content, entry.size)];
        }
      }));
      const files = new Map(filesArray);
      return inspectRepositoryFiles(repository, repositoryRoles[repository] ?? 'unknown',
        sourcePaths, files, baseline, tree.sha);
    } catch (error) {
      const kind = error instanceof GitHubToolchainAuditError ? error.kind : 'request-failed';
      return {
        repository,
        role: repositoryRoles[repository] ?? 'unknown',
        status: 'unavailable',
        applicable: null,
        checkCount: 0,
        mismatchCount: 0,
        unknownCount: 0,
        checks: [],
        warnings: [kind]
      };
    }
  }

  async function auditPortfolio() {
    const results = new Array(repositories.length);
    let cursor = 0;
    await Promise.all(Array.from({ length: Math.min(concurrency, repositories.length) }, async () => {
      while (cursor < repositories.length) {
        const index = cursor++;
        results[index] = await inspect(repositories[index]);
      }
    }));
    const unavailable = results.filter(item => item.status === 'unavailable').length;
    const mismatch = results.filter(item => item.status === 'mismatch').length;
    const incomplete = results.filter(item => item.status === 'incomplete').length;
    return {
      schemaVersion: 1,
      generatedAt: now().toISOString(),
      branch: 'main',
      owner: OWNER,
      standardsVerifiedOn: baseline.verifiedOn ?? null,
      complete: unavailable === 0 && mismatch === 0 && incomplete === 0,
      summary: {
        repositoriesExpected: repositories.length,
        repositoriesChecked: repositories.length - unavailable,
        repositoriesUnavailable: unavailable,
        repositoriesWithMismatches: mismatch,
        repositoriesIncomplete: incomplete,
        repositoriesNotApplicable: results.filter(item => item.status === 'not-applicable').length,
        checksPassed: results.reduce((total, item) => total + item.checks.filter(check => check.status === 'pass').length, 0),
        checksMismatched: results.reduce((total, item) => total + item.mismatchCount, 0),
        checksUnknown: results.reduce((total, item) => total + item.unknownCount, 0)
      },
      repositories: results
    };
  }

  return Object.freeze({ auditPortfolio });
}
).test(directory);
}

function workspaceIncludes(patterns, directory) {
  const included = patterns.filter(pattern => !pattern.startsWith('!'));
  const excluded = patterns.filter(pattern => pattern.startsWith('!')).map(pattern => pattern.slice(1));
  return included.some(pattern => workspaceGlobMatches(pattern, directory))
    && !excluded.some(pattern => workspaceGlobMatches(pattern, directory));
}

function findWorkspaceRoot(packagePath, packages) {
  const packageDirectory = dirname(packagePath);
  for (const directory of parentDirectories(packageDirectory)) {
    if (directory === packageDirectory) continue;
    const manifestPath = directory ? directory + '/package.json' : 'package.json';
    const ancestor = packages.find(item => item.path === manifestPath && item.data);
    if (!ancestor) continue;
    const patterns = workspacePatterns(ancestor.data);
    const relativeDirectory = directory
      ? packageDirectory.slice(directory.length + 1)
      : packageDirectory;
    if (workspaceIncludes(patterns, relativeDirectory)) {
      return { path: manifestPath, data: ancestor.data };
    }
  }
  return null;
}

function checkWorkflowPins(workflows, files, standards, checks, repository) {
  for (const [path, source] of workflows) {
    const setupNodeBlocks = source.match(/^[ \t]*uses[ \t]*:[ \t]*actions\/setup-node@[^\s#]+/gm) ?? [];
    const setupPythonBlocks = source.match(/^[ \t]*uses[ \t]*:[ \t]*actions\/setup-python@[^\s#]+/gm) ?? [];
    if (setupNodeBlocks.length) {
      const versions = [...source.matchAll(/^[ \t]*node-version[ \t]*:[ \t]*["']?([^\s"'#]+)/gm)].map(match => match[1]);
      const versionFiles = [...source.matchAll(/^[ \t]*node-version-file[ \t]*:[ \t]*["']?([^\s"'#]+)/gm)].map(match => match[1]);
      if (versions.length) {
        for (const actual of versions) {
          addCheck(checks, repository, 'workflow-node-version',
            actual === standards.toolchains.node.version ? 'pass' : 'mismatch',
            standards.toolchains.node.version, actual, path);
        }
      }
      for (const file of versionFiles) {
        const content = files.get(file);
        const actual = readVersion(content);
        addCheck(checks, repository, 'workflow-node-version-file',
          actual === standards.toolchains.node.version ? 'pass' : 'mismatch',
          standards.toolchains.node.version,
          actual || 'version file missing or unreadable: ' + file, path);
      }
      if (!versions.length && !versionFiles.length) {
        addCheck(checks, repository, 'workflow-node-version', 'unknown',
          standards.toolchains.node.version, 'setup-node action does not declare a verifiable version', path);
      }
    }
    if (setupPythonBlocks.length) {
      const versions = [...source.matchAll(/^[ \t]*python-version[ \t]*:[ \t]*["']?([^\s"'#]+)/gm)].map(match => match[1]);
      const versionFiles = [...source.matchAll(/^[ \t]*python-version-file[ \t]*:[ \t]*["']?([^\s"'#]+)/gm)].map(match => match[1]);
      if (versions.length) {
        for (const actual of versions) {
          addCheck(checks, repository, 'workflow-python-version',
            actual === standards.toolchains.python.version ? 'pass' : 'mismatch',
            standards.toolchains.python.version, actual, path);
        }
      }
      for (const file of versionFiles) {
        const actual = readVersion(files.get(file));
        addCheck(checks, repository, 'workflow-python-version-file',
          actual === standards.toolchains.python.version ? 'pass' : 'mismatch',
          standards.toolchains.python.version,
          actual || 'version file missing or unreadable: ' + file, path);
      }
      if (!versions.length && !versionFiles.length) {
        addCheck(checks, repository, 'workflow-python-version', 'unknown',
          standards.toolchains.python.version, 'setup-python action does not declare a verifiable version', path);
      }
    }
  }
}

function inspectRepositoryFiles(repository, role, sourcePaths, files, standards, treeSha) {
  const checks = [];
  const warnings = [];
  const packages = packageEntries(files);
  const cargoManifests = [...files.keys()].filter(path => path.split('/').at(-1) === 'Cargo.toml');
  const nodeSources = sourcePaths.filter(path => isSourceFile(path, 'node'));
  const pythonSources = sourcePaths.filter(path => isSourceFile(path, 'python'));
  const rubySources = sourcePaths.filter(path => isSourceFile(path, 'ruby')
    || path.split('/').at(-1) === 'Gemfile' || path.endsWith('.gemspec'));
  const swiftSources = sourcePaths.filter(path => isSourceFile(path, 'swift'));
  const powershellSources = sourcePaths.filter(path => isSourceFile(path, 'powershell'));
  const rustSources = sourcePaths.filter(path => isSourceFile(path, 'rust'));
  const cppSources = sourcePaths.filter(path => isSourceFile(path, 'cpp'));
  const cmakeSources = sourcePaths.filter(path => path.split('/').at(-1) === 'CMakeLists.txt' || path.endsWith('.cmake'));

  for (const item of packages) {
    if (item.error) {
      addCheck(checks, repository, 'package-json', 'mismatch', 'valid package.json', item.error, item.path);
      continue;
    }
    const manifest = item.data;
    const expectedNode = standards.toolchains.node.version;
    const actualNode = typeof manifest.engines?.node === 'string' ? manifest.engines.node : '';
    addCheck(checks, repository, 'node-engine',
      actualNode === expectedNode ? 'pass' : 'mismatch',
      expectedNode, actualNode || 'missing engines.node', item.path);

    for (const name of ['electron', 'electron-builder']) {
      const sections = ['dependencies', 'devDependencies', 'optionalDependencies'];
      const declared = sections.map(section => manifest[section]?.[name]).find(value => typeof value === 'string');
      if (declared === undefined) continue;
      const standardKey = name === 'electron' ? 'electron' : 'electronBuilder';
      const expected = standards.toolchains[standardKey].version;
      addCheck(checks, repository, name + '-declared',
        declared === expected ? 'pass' : 'mismatch', expected, declared, item.path);

      const manifestDirectory = dirname(item.path);
      const lockCandidates = ['package-lock.json', 'npm-shrinkwrap.json']
        .map(name => manifestDirectory ? manifestDirectory + '/' + name : name);
      const lockPath = lockCandidates.find(candidate => files.has(candidate)) ?? null;
      if (!lockPath) {
        addCheck(checks, repository, name + '-resolved', 'unknown',
          expected, 'no matching package-lock.json or npm-shrinkwrap.json', item.path);
      } else {
        let lock;
        try {
          lock = JSON.parse(files.get(lockPath));
        } catch {
          addCheck(checks, repository, name + '-resolved', 'unknown',
            expected, 'invalid lockfile JSON', lockPath);
          continue;
        }
        const resolved = lock?.packages?.['node_modules/' + name]?.version
          ?? lock?.dependencies?.[name]?.version
          ?? null;
        addCheck(checks, repository, name + '-resolved',
          resolved === expected ? 'pass' : 'mismatch',
          expected, resolved ?? 'not resolved in matching lockfile', lockPath);
      }
    }
  }

  const rustTargets = [...new Set([...cargoManifests, ...rustSources])];
  const checkedRustPins = new Set();
  for (const target of rustTargets) {
    const targetParts = target.split('/');
    const targetIsCargoManifest = targetParts.at(-1) === 'Cargo.toml';
    const targetDirectory = targetIsCargoManifest ? targetParts.slice(0, -1) : targetParts.slice(0, -1);
    const cargoAncestor = targetIsCargoManifest ? target : (() => {
      for (let depth = targetDirectory.length; depth >= 0; depth -= 1) {
        const candidate = (targetDirectory.slice(0, depth).join('/') + (depth ? '/' : '') + 'Cargo.toml');
        if (files.has(candidate)) return candidate;
      }
      return null;
    })();
    const sourceRoot = targetDirectory.includes('src')
      ? targetDirectory.slice(0, targetDirectory.indexOf('src')).join('/')
      : targetDirectory.join('/');
    const toolchainPath = findNearestFile(files, target, ['rust-toolchain.toml', 'rust-toolchain']);
    const checkKey = toolchainPath ?? cargoAncestor ?? ('source-root:' + (sourceRoot || '<root>'));
    if (checkedRustPins.has(checkKey)) continue;
    checkedRustPins.add(checkKey);
    const source = toolchainPath ? files.get(toolchainPath) : '';
    const channel = toolchainPath?.endsWith('.toml')
      ? source.match(/^[ \t]*channel[ \t]*=[ \t]*["']([^"']+)["']/m)?.[1] ?? ''
      : readVersion(source);
    const expected = standards.toolchains.rust.version;
    addCheck(checks, repository, 'rust-toolchain',
      channel === expected ? 'pass' : 'mismatch',
      expected, channel || 'toolchain pin missing', toolchainPath ?? target);
  }

  const nodeTargets = [
    ...packages.filter(item => item.data).map(item => item.path),
    ...nodeSources
  ];
  const checkedNodeSelectors = new Set();
  for (const target of nodeTargets) {
    const selectorPaths = findNearestFiles(files, target, ['.node-version', '.nvmrc']);
    if (!selectorPaths.length) {
      if (nodeSources.includes(target) && !packages.some(item => item.path === target)) {
        addCheck(checks, repository, 'node-runtime-selector', 'mismatch',
          standards.toolchains.node.version, 'no .node-version or .nvmrc selector found', target);
      }
      continue;
    }
    for (const selectorPath of selectorPaths) {
      if (checkedNodeSelectors.has(selectorPath)) continue;
      checkedNodeSelectors.add(selectorPath);
      const actual = readVersion(files.get(selectorPath));
      addCheck(checks, repository, 'node-runtime-selector',
        actual === standards.toolchains.node.version ? 'pass' : 'mismatch',
        standards.toolchains.node.version, actual || 'empty selector', selectorPath);
    }
  }

  const selectors = [
    ['python', pythonSources, '.python-version'],
    ['ruby', rubySources, '.ruby-version'],
    ['swift', swiftSources, '.swift-version'],
    ['powershell', powershellSources, '.powershell-version']
  ];
  for (const [language, sources, selectorName] of selectors) {
    if (!sources.length) continue;
    const expected = standards.toolchains[language].version;
    const uniquePaths = new Set(sources.map(source => findNearestFile(files, source, [selectorName]) ?? '<missing>'));
    for (const selectorPath of uniquePaths) {
      const actual = selectorPath === '<missing>' ? '' : readVersion(files.get(selectorPath));
      addCheck(checks, repository, language + '-version',
        actual === expected ? 'pass' : 'mismatch',
        expected, actual || selectorName + ' missing', selectorPath === '<missing>' ? null : selectorPath);
    }
  }

  if (cmakeSources.length) {
    addCheck(checks, repository, 'cmake-runner-version', 'unknown',
      standards.toolchains.cmake.version,
      'source tree uses CMake; exact native runner version has not been observed');
  }
  if (cppSources.length) {
    addCheck(checks, repository, 'c-cpp-compiler', 'unknown',
      'native runner compiler version recorded per OS',
      'C/C++/Objective-C compiler is runner-managed and is not inferred from source files');
  }

  const workflows = [...files.entries()].filter(([path]) =>
    path.startsWith('.github/workflows/') && /\.(?:yml|yaml)$/i.test(path));
  checkWorkflowPins(workflows, files, standards, checks, repository);

  const hasApplicableWork = Boolean(
    packages.length || cargoManifests.length || rustSources.length || nodeSources.length || pythonSources.length
    || rubySources.length || swiftSources.length || powershellSources.length || cppSources.length || cmakeSources.length
    || workflows.length
  );
  const mismatchCount = checks.filter(item => item.status === 'mismatch').length;
  const unknownCount = checks.filter(item => item.status === 'unknown').length;
  const status = mismatchCount ? 'mismatch' : unknownCount ? 'incomplete' : 'consistent';
  return {
    repository,
    role,
    mainTreeSha: treeSha,
    status: hasApplicableWork ? status : 'not-applicable',
    applicable: hasApplicableWork,
    checkCount: checks.length,
    mismatchCount,
    unknownCount,
    checks,
    warnings
  };
}

function markdownCell(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/[\r\n]/g, ' ').replace(String.fromCharCode(96), '\\' + String.fromCharCode(96));
}

export function formatGitHubToolchainAuditMarkdown(report) {
  const lines = [
    '# Brightdesk live toolchain audit',
    '',
    '- Generated: ' + report.generatedAt,
    '- Branch: ' + report.branch,
    '- Repositories: ' + report.summary.repositoriesChecked + '/' + report.summary.repositoriesExpected + ' read successfully',
    '- Complete: ' + (report.complete ? 'yes' : 'no'),
    '',
    '## Repository results',
    '',
    '| Repository | Role | Status | Checks | Mismatches | Unknown |',
    '|---|---|---|---:|---:|---:|'
  ];
  for (const item of report.repositories) {
    lines.push('| ' + markdownCell(item.repository) + ' | ' + markdownCell(item.role)
      + ' | ' + markdownCell(item.status) + ' | ' + item.checkCount
      + ' | ' + item.mismatchCount + ' | ' + item.unknownCount + ' |');
  }
  const findings = report.repositories.flatMap(item => item.checks
    .filter(check => check.status !== 'pass')
    .map(check => ({ repository: item.repository, check })));
  if (findings.length) {
    lines.push('', '## Items requiring attention', '', '| Repository | Check | Status | Expected | Actual | File |', '|---|---|---|---|---|---|');
    for (const item of findings) {
      lines.push('| ' + markdownCell(item.repository) + ' | ' + markdownCell(item.check.id)
        + ' | ' + markdownCell(item.check.status) + ' | ' + markdownCell(item.check.expected)
        + ' | ' + markdownCell(item.check.actual) + ' | ' + markdownCell(item.check.path ?? 'not supplied') + ' |');
    }
  }
  lines.push('', 'This is a read-only GitHub main-branch file audit. It does not clone repositories, install toolchains, run builds, execute project code, or write to GitHub. Unknown native CMake and C/C++/Objective-C runner versions are not treated as passing.');
  return lines.join('\n') + '\n';
}

export function createGitHubToolchainAuditClient({
  allowlistedRepositories,
  repositoryRoles = {},
  standards,
  run,
  concurrency = 4,
  now = () => new Date()
} = {}) {
  const repositories = validateRepositories(allowlistedRepositories);
  const baseline = validateStandards(standards);
  if (typeof run !== 'function') throw new TypeError('A GitHub CLI runner is required.');
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) {
    throw new TypeError('concurrency must be between 1 and 8.');
  }
  if (typeof now !== 'function') throw new TypeError('now must be a function.');

  async function request(repository, path) {
    const prefix = '/repos/' + repository + '/git/';
    const isTree = path === prefix + 'trees/main?recursive=1';
    const isBlob = /^\/repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/git\/blobs\/[a-f0-9]{40}$/i.test(path);
    if (!repositories.includes(repository) || (!isTree && !isBlob)) {
      throw new GitHubToolchainAuditError('endpoint-not-allowlisted');
    }
    const response = await run(['api', '--include', path]);
    if (response?.status >= 400) throw new GitHubToolchainAuditError('http-' + response.status);
    const parsed = parseHttpResponse(response?.stdout);
    if (parsed.status !== 200) {
      throw new GitHubToolchainAuditError(parsed.status === 403 ? 'forbidden-or-rate-limited' : 'http-' + parsed.status);
    }
    return parsed.data;
  }

  async function inspect(repository) {
    try {
      const tree = await request(repository, '/repos/' + repository + '/git/trees/main?recursive=1');
      if (!Array.isArray(tree.tree) || tree.truncated !== false || !SHA.test(tree.sha ?? '')) {
        throw new GitHubToolchainAuditError('git-tree-truncated-or-invalid');
      }
      const sourcePaths = [];
      const relevant = [];
      for (const entry of tree.tree) {
        if (!entry || entry.type !== 'blob' || typeof entry.path !== 'string') continue;
        if (!isSafePath(entry.path) || isIgnoredPath(entry.path)) continue;
        const base = entry.path.split('/').at(-1);
        const isWorkflow = entry.path.startsWith('.github/workflows/') && /\.(?:yml|yaml)$/i.test(entry.path);
        const isConfig = CONFIG_NAMES.has(base) || isWorkflow || entry.path.endsWith('.cmake');
        const isSource = Object.values(SOURCE_SUFFIXES).some(set => set.has(entry.path.slice(entry.path.lastIndexOf('.')).toLowerCase()))
          || base === 'CMakeLists.txt' || base === 'Gemfile' || base.endsWith('.gemspec') || entry.path.endsWith('.cmake');
        if (isSource) sourcePaths.push(entry.path);
        if (isConfig) relevant.push(entry);
      }
      if (relevant.length > 120) throw new GitHubToolchainAuditError('too-many-toolchain-files');
      for (const entry of relevant) {
        if (entry.mode === '120000') throw new GitHubToolchainAuditError('toolchain-file-symlink');
        if (!SHA.test(entry.sha ?? '')) throw new GitHubToolchainAuditError('invalid-blob-sha');
        if (!Number.isSafeInteger(entry.size) || entry.size > 1024 * 1024) {
          throw new GitHubToolchainAuditError('toolchain-file-size-limit');
        }
      }
      const filesArray = new Array(relevant.length);
      let cursor = 0;
      await Promise.all(Array.from({ length: Math.min(concurrency, relevant.length) }, async () => {
        while (cursor < relevant.length) {
          const index = cursor++;
          const entry = relevant[index];
          const blob = await request(repository, '/repos/' + repository + '/git/blobs/' + entry.sha);
          if (!Number.isSafeInteger(blob.size) || blob.size !== entry.size) {
            throw new GitHubToolchainAuditError('blob-size-mismatch');
          }
          filesArray[index] = [entry.path, decodeBlob(blob.content, entry.size)];
        }
      }));
      const files = new Map(filesArray);
      return inspectRepositoryFiles(repository, repositoryRoles[repository] ?? 'unknown',
        sourcePaths, files, baseline, tree.sha);
    } catch (error) {
      const kind = error instanceof GitHubToolchainAuditError ? error.kind : 'request-failed';
      return {
        repository,
        role: repositoryRoles[repository] ?? 'unknown',
        status: 'unavailable',
        applicable: null,
        checkCount: 0,
        mismatchCount: 0,
        unknownCount: 0,
        checks: [],
        warnings: [kind]
      };
    }
  }

  async function auditPortfolio() {
    const results = new Array(repositories.length);
    let cursor = 0;
    await Promise.all(Array.from({ length: Math.min(concurrency, repositories.length) }, async () => {
      while (cursor < repositories.length) {
        const index = cursor++;
        results[index] = await inspect(repositories[index]);
      }
    }));
    const unavailable = results.filter(item => item.status === 'unavailable').length;
    const mismatch = results.filter(item => item.status === 'mismatch').length;
    const incomplete = results.filter(item => item.status === 'incomplete').length;
    return {
      schemaVersion: 1,
      generatedAt: now().toISOString(),
      branch: 'main',
      owner: OWNER,
      standardsVerifiedOn: baseline.verifiedOn ?? null,
      complete: unavailable === 0 && mismatch === 0 && incomplete === 0,
      summary: {
        repositoriesExpected: repositories.length,
        repositoriesChecked: repositories.length - unavailable,
        repositoriesUnavailable: unavailable,
        repositoriesWithMismatches: mismatch,
        repositoriesIncomplete: incomplete,
        repositoriesNotApplicable: results.filter(item => item.status === 'not-applicable').length,
        checksPassed: results.reduce((total, item) => total + item.checks.filter(check => check.status === 'pass').length, 0),
        checksMismatched: results.reduce((total, item) => total + item.mismatchCount, 0),
        checksUnknown: results.reduce((total, item) => total + item.unknownCount, 0)
      },
      repositories: results
    };
  }

  return Object.freeze({ auditPortfolio });
}
