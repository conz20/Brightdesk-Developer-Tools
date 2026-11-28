const OWNER = 'conz20';
const EXPECTED_NODE_VERSION = '24.22.2';
const FILES = new Set(['package.json','package-lock.json','npm-shrinkwrap.json','pnpm-lock.yaml','yarn.lock','Cargo.toml','Cargo.lock']);
const IGNORED = new Set(['.git','node_modules','vendor','target','dist','build','coverage','.next']);

export class PackageAuditError extends Error {
  constructor(kind) { super('Package audit incomplete: ' + kind); this.name = 'PackageAuditError'; this.kind = kind; }
}

function validateAllowlist(repositories) {
  if (!Array.isArray(repositories) || repositories.length === 0) throw new TypeError('An approved repository allowlist is required.');
  const seen = new Set();
  for (const fullName of repositories) {
    const [owner, name, ...extra] = String(fullName).split('/');
    if (extra.length || owner !== OWNER || !/^[A-Za-z0-9_.-]+$/.test(name || '') || name === '.' || name === '..' || seen.has(fullName)) {
      throw new TypeError('The repository allowlist contains an invalid or duplicate repository.');
    }
    seen.add(fullName);
  }
  return [...seen];
}

function parseResponse(stdout) {
  if (typeof stdout !== 'string') throw new PackageAuditError('empty-http-response');
  const split = stdout.search(/\r?\n\r?\n/);
  if (split < 0) throw new PackageAuditError('invalid-http-response');
  const headers = stdout.slice(0, split).split(/\r?\n/);
  const status = Number(headers.shift()?.match(/^HTTP\/\S+\s+(\d{3})/)?.[1]);
  if (!Number.isInteger(status)) throw new PackageAuditError('invalid-http-status');
  const body = stdout.slice(split).replace(/^\r?\n\r?\n/, '');
  let data;
  try { data = JSON.parse(body); } catch { throw new PackageAuditError('invalid-json-response'); }
  return { status, data };
}

function decodeBlob(content) {
  if (typeof content !== 'string') throw new PackageAuditError('invalid-blob-content');
  const value = content.replace(/\s+/g, '');
  if (value.length % 4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new PackageAuditError('invalid-base64');
  }
  const bytes = Buffer.from(value, 'base64');
  if (bytes.toString('base64') !== value) throw new PackageAuditError('invalid-base64');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw new PackageAuditError('invalid-utf8'); }
}

function normalizeWorkspacePatterns(value) {
  const patterns = Array.isArray(value)
    ? value
    : Array.isArray(value?.packages)
      ? value.packages
      : [];
  return patterns.filter(pattern => typeof pattern === 'string');
}

function matchesWorkspacePattern(pattern, relativePath) {
  const patternParts = String(pattern).replace(/^\.\/+/, '').replace(/\/+$/, '').split('/');
  const pathParts = String(relativePath).replace(/^\.\/+/, '').replace(/\/+$/, '').split('/');
  if (!patternParts[0] || !pathParts[0]) return false;

  function matchSegments(patternIndex, pathIndex) {
    if (patternIndex === patternParts.length) return pathIndex === pathParts.length;
    if (patternParts[patternIndex] === '**') {
      return matchSegments(patternIndex + 1, pathIndex)
        || (pathIndex < pathParts.length && matchSegments(patternIndex, pathIndex + 1));
    }
    if (pathIndex >= pathParts.length) return false;
    const escaped = patternParts[patternIndex]
      .replace(/[|\\{}()[\]^$+?.]/g, '\\function parsePackageJson(source, path) {')
      .replace(/\*/g, '[^/]*')
      .replace(/\?/g, '[^/]');
    return new RegExp('^' + escaped + '
  let data;
  try { data = JSON.parse(source); } catch { throw new PackageAuditError('invalid-package-json'); }
  const dependencies = [];
  for (const [field, category] of [['dependencies','runtime'],['optionalDependencies','optional'],['devDependencies','development'],['peerDependencies','peer']]) {
    const values = data[field] ?? {};
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new PackageAuditError('invalid-package-dependencies');
    for (const [name, range] of Object.entries(values)) {
      if (typeof range !== 'string') throw new PackageAuditError('invalid-package-range');
      dependencies.push({ name, range, category });
    }
  }
  return { path, name: data.name ?? null, node: data.engines?.node ?? null, workspaces: normalizeWorkspacePatterns(data.workspaces), dependencies, scripts: Object.keys(data.scripts ?? {}) };
}

function parseNpmLock(source, path) {
  let data;
  try { data = JSON.parse(source); } catch { throw new PackageAuditError('invalid-package-lock'); }
  const versions = new Map();
  const add = (name, version) => {
    if (typeof name !== 'string' || typeof version !== 'string' || !version) return;
    if (!versions.has(name)) versions.set(name, new Set());
    versions.get(name).add(version);
  };
  for (const [key, value] of Object.entries(data.packages ?? {})) {
    const marker = key.lastIndexOf('node_modules/');
    if (marker >= 0) add(key.slice(marker + 13), value?.version);
  }
  function walk(dependencies) {
    for (const [name, value] of Object.entries(dependencies ?? {})) {
      add(name, value?.version);
      walk(value?.dependencies);
    }
  }
  walk(data.dependencies);
  return { path, packageCount: [...versions.values()].reduce((n, v) => n + v.size, 0), versions: Object.fromEntries([...versions].map(([k,v]) => [k,[...v].sort()])) };
}
function parseCargoToml(source, path) {
  const dependencies = [];
  const workspaceMembers = [];
  const workspaceExclude = [];
  let section = '';
  const lines = source.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    const header = line.match(/^\[([^\]]+)\]$/);
    if (header) { section = header[1]; continue; }

    if (section === 'workspace') {
      const array = line.match(/^(members|exclude)\s*=\s*(.*)$/);
      if (array) {
        let value = array[2];
        while (!value.includes(']') && index + 1 < lines.length) {
          value += '\n' + lines[++index].trim();
        }
        const entries = [...value.matchAll(/"([^"]+)"/g)].map(match => match[1]);
        if (array[1] === 'members') workspaceMembers.push(...entries);
        else workspaceExclude.push(...entries);
        continue;
      }
    }

    if (!line || line.startsWith('#') || !/(^|\.)(dependencies|dev-dependencies|build-dependencies)$/.test(section)) continue;
    const equals = line.indexOf('=');
    if (equals < 1) continue;
    const name = line.slice(0, equals).trim().replace(/^"|"/g, '');
    if (!/^[A-Za-z0-9_-]+$/.test(name)) continue;
    const value = line.slice(equals + 1);
    const version = value.match(/\bversion\s*=\s*"([^"]+)"/)?.[1]
      ?? value.match(/^\s*"([^"]+)"/)?.[1]
      ?? 'workspace-or-inline-unspecified';
    const category = section.endsWith('dev-dependencies')
      ? 'development'
      : section.endsWith('build-dependencies')
        ? 'build'
        : 'runtime';
    dependencies.push({ name, range: version, category });
  }
  return { path, dependencies, workspaceMembers, workspaceExclude };
}
function parseCargoLock(source, path) {
  const versions = new Map();
  for (const block of source.split(/(?=\[\[package\]\])/g)) {
    if (!block.startsWith('[[package]]')) continue;
    const name = block.match(/^name\s*=\s*\"([^\"]+)\"/m)?.[1];
    const version = block.match(/^version\s*=\s*\"([^\"]+)\"/m)?.[1];
    if (!name || !version) continue;
    if (!versions.has(name)) versions.set(name, new Set());
    versions.get(name).add(version);
  }
  return { path, packageCount: [...versions.values()].reduce((n,v)=>n+v.size,0), versions: Object.fromEntries([...versions].map(([k,v])=>[k,[...v].sort()])) };
}

async function mapLimit(items, limit, task) {
  const output = new Array(items.length); let cursor = 0;
  await Promise.all(Array.from({length: Math.min(limit, items.length)}, async () => {
    while (cursor < items.length) { const i = cursor++; output[i] = await task(items[i]); }
  }));
  return output;
}
function aggregate(repositories, ecosystem, resolvedOnly = false, workspaceLinksOnly = false) {
  const result = new Map();
  for (const repo of repositories) {
    const manifests = ecosystem === 'npm' ? repo.npmManifests : repo.cargoManifests;
    const locks = ecosystem === 'npm' ? repo.npmLocks : repo.cargoLocks;
    const resolved = new Map();
    if (resolvedOnly) {
      for (const lock of locks) {
        for (const [name, versions] of Object.entries(lock.versions)) {
          if (!resolved.has(name)) resolved.set(name, new Set());
          for (const version of versions) resolved.get(name).add(version);
        }
      }
    }
    const add = name => {
      if (!result.has(name)) result.set(name, { name, repositories: new Set(), versions: new Set(), declarations: [] });
      return result.get(name);
    };
    if (resolvedOnly) {
      for (const [name, versions] of resolved) {
        const item = add(name);
        item.repositories.add(repo.repository);
        for (const version of versions) item.versions.add(version);
      }
    } else {
      for (const manifest of manifests) for (const dep of manifest.dependencies) {
        if (ecosystem === 'npm' && (workspaceLinksOnly ? dep.category !== 'workspace-link' : dep.category === 'workspace-link')) continue;
        const versions = [...(manifest.lockedVersions?.[dep.name] ?? [])].sort();
        const item = add(dep.name);
        item.repositories.add(repo.repository);
        for (const version of versions) item.versions.add(version);
        item.declarations.push({
          repository: repo.repository,
          role: repo.role,
          manifest: manifest.path,
          category: dep.category,
          declaredRange: dep.range,
          lockfile: manifest.lockfile ?? null,
          lockedVersions: versions,
          lockStatus: versions.length ? 'locked' : 'not-found-in-matched-lock'
        });
      }
    }
  }
  return [...result.values()].map(item => ({
    name: item.name,
    repositoryCount: item.repositories.size,
    applicationRepositoryCount: new Set(item.declarations.filter(d => d.role === 'application').map(d => d.repository)).size,
    versions: [...item.versions].sort(),
    ...(resolvedOnly ? { repositories: [...item.repositories].sort() } : { declarations: item.declarations })
  })).sort((a, b) => a.name.localeCompare(b.name));
}

export function formatPackageAuditMarkdown(report) {
  const lines = [
    '# Brightdesk dependency inventory',
    '',
    `- Generated: ${report.generatedAt}`,
    `- Branch: ${report.branch}`,
    `- Node.js target: ${report.expectedNodeVersion}`,
    `- Repositories checked: ${report.summary.repositoriesChecked}/${report.summary.repositoriesExpected}`,
    `- Complete: ${report.complete ? 'yes' : 'no'}`,
    '',
    '## Repository coverage',
    '',
    '| Repository | Role | NPM manifests | NPM direct | Workspace links | Cargo manifests | Rust direct | Node engine pin(s) | Status |',
    '|---|---|---:|---:|---:|---:|---:|---|---|'
  ];
  for (const r of report.repositories) {
    lines.push(`| ${r.repository} | ${r.role} | ${r.npmManifestCount} | ${r.npmDirectCount} | ${r.npmWorkspaceLinkCount} | ${r.cargoManifestCount} | ${r.cargoDirectCount} | ${r.nodeEnginePins.join(', ') || 'not declared'} | ${r.status} |`);
  }

  const reviewItems = report.repositories.flatMap(r =>
    (r.warnings ?? []).map(warning => ({ repository: r.repository, warning }))
  );
  if (reviewItems.length) {
    lines.push('', '## Items requiring review', '', '| Repository | Finding |', '|---|---|');
    for (const item of reviewItems) lines.push(`| ${item.repository} | ${item.warning} |`);
  }

  const repoUsage = declarations => declarations.map(d => `${d.repository}: ${d.manifest} (${d.category}; declared ${d.declaredRange}; lockfile ${d.lockfile ?? 'not found'}; locked ${d.lockedVersions.join(', ') || 'not found'})`).join('; ');
  for (const [name, packages] of [['NPM',report.npmDirectPackages],['Rust',report.cargoDirectPackages]]) {
    lines.push('',`## Direct ${name} dependencies`,'','| Package | Used in (repository and type) | Locked versions |','|---|---|---|');
    for (const p of packages) lines.push(`| ${p.name} | ${repoUsage(p.declarations)} | ${p.versions.join(', ') || 'not found'} |`);
  }

  if (report.npmWorkspaceLinks?.length) {
    lines.push('', '## Internal Brightdesk workspace links', '', '| Workspace package | Used in |', '|---|---|');
    for (const item of report.npmWorkspaceLinks) {
      lines.push(`| ${item.name} | ${repoUsage(item.declarations)} |`);
    }
  }

  lines.push('', 'Repeated dependencies across separate product repositories are expected when each product is independently installed. Internal workspace links are shown separately from third-party packages. This tool reports manifests and lockfiles; it does not prove source imports or successful builds. Unsupported lockfile formats, missing required locks, inaccessible repositories and truncated trees are reported as incomplete.');
  return lines.join('\n') + '\n';
}
export function createGitHubPackageAuditClient({ allowlistedRepositories, repositoryRoles = {}, run, concurrency = 4, now = () => new Date() } = {}) {
  const repositories = validateAllowlist(allowlistedRepositories);
  if (typeof run !== 'function') throw new TypeError('A GitHub CLI runner is required.');
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) throw new TypeError('concurrency must be between 1 and 8.');
  async function request(repository, path) {
    const endpointPrefix = '/repos/' + repository + '/git/';
    const isTreeRead = path === endpointPrefix + 'trees/main?recursive=1';
    const isBlobRead = /^\/repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/git\/blobs\/[a-f0-9]{40}$/i.test(path);
    if (!repositories.includes(repository) || (!isTreeRead && !isBlobRead)) {
      throw new PackageAuditError('endpoint-not-allowlisted');
    }
    const response = await run(['api','--include',path]);
    if (response?.status >= 400) throw new PackageAuditError('http-' + response.status);
    const parsed = parseResponse(response?.stdout);
    if (parsed.status !== 200) throw new PackageAuditError(parsed.status === 403 ? 'forbidden-or-rate-limited' : 'http-' + parsed.status);
    return parsed.data;
  }
  async function inspect(repository) {
    const result = { repository, role: repositoryRoles[repository] ?? 'unknown', status: 'checked', npmManifests: [], npmLocks: [], cargoManifests: [], cargoLocks: [], unsupportedLockfiles: [], warnings: [] };
    try {
      const tree = await request(repository, '/repos/' + repository + '/git/trees/main?recursive=1');
      if (!Array.isArray(tree.tree) || tree.truncated) throw new PackageAuditError('git-tree-truncated');
      result.mainTreeSha = tree.sha;
      const candidates = tree.tree.filter(e => e?.type === 'blob' && typeof e.path === 'string' && FILES.has(e.path.split('/').at(-1)));
      for (const entry of candidates) {
        const segments = entry.path.split('/');
        if (entry.path.startsWith('/') || segments.some(part => !part || part === '.' || part === '..')) {
          throw new PackageAuditError('invalid-dependency-file-path');
        }
        if (entry.mode === '120000') throw new PackageAuditError('dependency-manifest-symlink');
        if (!/^[a-f0-9]{40}$/i.test(entry.sha || '')) throw new PackageAuditError('invalid-blob-sha');
      }
      const entries = candidates.filter(e => !e.path.split('/').some(p => IGNORED.has(p)));
      result.unsupportedLockfiles = entries.filter(e => ['pnpm-lock.yaml','yarn.lock'].includes(e.path.split('/').at(-1))).map(e=>e.path);
      const supported = entries.filter(e => !['pnpm-lock.yaml','yarn.lock'].includes(e.path.split('/').at(-1)));
      if (supported.length > 80) throw new PackageAuditError('too-many-dependency-files');
      const files = await mapLimit(supported, concurrency, async entry => {
        if (!Number.isSafeInteger(entry.size) || entry.size > 2*1024*1024) throw new PackageAuditError('audit-file-size-limit');
        const blob = await request(repository, '/repos/' + repository + '/git/blobs/' + entry.sha);
        return { path: entry.path, name: entry.path.split('/').at(-1), source: decodeBlob(blob.content) };
      });
      const manifests = [];
      for (const file of files) {
        if (file.name === 'package.json') manifests.push(parsePackageJson(file.source,file.path));
        if (file.name === 'package-lock.json' || file.name === 'npm-shrinkwrap.json') result.npmLocks.push(parseNpmLock(file.source,file.path));
        if (file.name === 'Cargo.toml') result.cargoManifests.push(parseCargoToml(file.source,file.path));
        if (file.name === 'Cargo.lock') result.cargoLocks.push(parseCargoLock(file.source,file.path));
      }
      const localNames = new Set(manifests.map(m=>m.name).filter(Boolean));
      result.npmManifests = manifests.map(manifest => {
        const lockfile = lockfileForManifest(manifest, manifests, result.npmLocks, 'npm');
        return {
          ...manifest,
          lockfile: lockfile?.path ?? null,
          lockedVersions: lockfile?.versions ?? {},
          dependencies: manifest.dependencies.map(dep => ({
            ...dep,
            category: dep.name.startsWith('@brightdesk/') && localNames.has(dep.name) ? 'workspace-link' : dep.category
          }))
        };
      });
      result.cargoManifests = result.cargoManifests.map(manifest => {
        const lockfile = lockfileForManifest(manifest, result.cargoManifests, result.cargoLocks, 'cargo');
        return { ...manifest, lockfile: lockfile?.path ?? null, lockedVersions: lockfile?.versions ?? {} };
      });
      for (const manifest of result.npmManifests) {
        if (manifest.node && manifest.node !== EXPECTED_NODE_VERSION) {
          result.warnings.push('Node engine pin mismatch in ' + manifest.path + ': found ' + manifest.node + ', expected exactly ' + EXPECTED_NODE_VERSION + '.');
        }
      }
      if (result.unsupportedLockfiles.length) {
        result.warnings.push('pnpm/yarn lockfiles detected but not resolved by this version: ' + result.unsupportedLockfiles.join(', ') + '.');
      }
      const npmManifestsNeedingLock = result.npmManifests.filter(manifest => manifest.dependencies.length > 0 && !manifest.lockfile);
      if (npmManifestsNeedingLock.length) {
        result.warnings.push('NPM dependencies are declared without a matching supported lockfile or declared workspace lockfile: ' + npmManifestsNeedingLock.map(manifest => manifest.path).join(', ') + '.');
      }
      const cargoManifestsNeedingLock = result.cargoManifests.filter(manifest => manifest.dependencies.length > 0 && !manifest.lockfile);
      if (cargoManifestsNeedingLock.length) {
        result.warnings.push('Cargo dependencies are declared without a matching Cargo.lock or declared workspace lockfile: ' + cargoManifestsNeedingLock.map(manifest => manifest.path).join(', ') + '.');
      }
      if (result.warnings.length) result.status = 'review-needed';
    } catch (error) { result.status = 'unavailable'; result.warnings.push(error instanceof PackageAuditError ? error.kind : 'request-failed'); }
    return result;
  }
  async function auditPortfolio() {
    const data = await mapLimit(repositories, concurrency, inspect);
    const npmDirectPackages = aggregate(data,'npm');
    const npmWorkspaceLinks = aggregate(data,'npm',false,true);
    const cargoDirectPackages = aggregate(data,'cargo');
    const npmResolvedPackages = aggregate(data,'npm',true); const cargoResolvedPackages = aggregate(data,'cargo',true);
    const repoSummary = data.map(r=>({
      repository:r.repository, role:r.role, status:r.status, mainTreeSha:r.mainTreeSha ?? null,
      npmManifestCount:r.npmManifests.length, npmLockCount:r.npmLocks.length,
      npmDirectCount:r.npmManifests.reduce((n,m)=>n+m.dependencies.filter(d=>d.category!=='workspace-link').length,0),
      npmWorkspaceLinkCount:r.npmManifests.reduce((n,m)=>n+m.dependencies.filter(d=>d.category==='workspace-link').length,0),
      cargoManifestCount:r.cargoManifests.length, cargoLockCount:r.cargoLocks.length,
      cargoDirectCount:r.cargoManifests.reduce((n,m)=>n+m.dependencies.length,0),
      nodeEnginePins:[...new Set(r.npmManifests.map(m=>m.node).filter(Boolean))],
      npmManifestPaths:r.npmManifests.map(m=>m.path), cargoManifestPaths:r.cargoManifests.map(m=>m.path),
      unsupportedLockfiles:r.unsupportedLockfiles, warnings:r.warnings
    }));
    const unavailable = data.filter(r=>r.status==='unavailable').length; const reviewNeeded = data.filter(r=>r.status==='review-needed').length;
    return {schemaVersion:1,generatedAt:now().toISOString(),branch:'main',owner:OWNER,expectedNodeVersion:EXPECTED_NODE_VERSION,complete:unavailable===0&&reviewNeeded===0,summary:{repositoriesExpected:repositories.length,repositoriesChecked:repositories.length-unavailable,repositoriesUnavailable:unavailable,repositoriesReviewNeeded:reviewNeeded,npmDirectPackages:npmDirectPackages.length,cargoDirectPackages:cargoDirectPackages.length,npmResolvedPackages:npmResolvedPackages.length,cargoResolvedPackages:cargoResolvedPackages.length},repositories:repoSummary,npmDirectPackages,npmWorkspaceLinks,cargoDirectPackages,npmResolvedPackages,cargoResolvedPackages};
  }
  return Object.freeze({auditPortfolio});
}
).test(pathParts[pathIndex])
      && matchSegments(patternIndex + 1, pathIndex + 1);
  }

  return matchSegments(0, 0);
}

function workspaceContains(patterns, excludes, relativePath) {
  let included = false;
  for (const rawPattern of patterns ?? []) {
    const pattern = rawPattern.startsWith('!') ? rawPattern.slice(1) : rawPattern;
    if (matchesWorkspacePattern(pattern, relativePath)) included = !rawPattern.startsWith('!');
  }
  if ((excludes ?? []).some(pattern => matchesWorkspacePattern(pattern, relativePath))) return false;
  return included;
}

function directoryOf(filePath) {
  const slash = filePath.lastIndexOf('/');
  return slash < 0 ? '' : filePath.slice(0, slash);
}

function parentDirectories(directory) {
  const result = [];
  let current = directory;
  while (current !== '') {
    const slash = current.lastIndexOf('/');
    current = slash < 0 ? '' : current.slice(0, slash);
    result.push(current);
  }
  return result;
}

function preferredLockfile(candidates, ecosystem) {
  if (ecosystem === 'npm') {
    return candidates.find(lock => lock.path.split('/').at(-1) === 'npm-shrinkwrap.json')
      ?? candidates.find(lock => lock.path.split('/').at(-1) === 'package-lock.json')
      ?? null;
  }
  return candidates.find(lock => lock.path.split('/').at(-1) === 'Cargo.lock') ?? null;
}

function lockfileForManifest(manifest, manifests, locks, ecosystem) {
  const directory = directoryOf(manifest.path);
  const local = preferredLockfile(
    locks.filter(lock => directoryOf(lock.path) === directory),
    ecosystem
  );
  if (local) return local;

  for (const ancestor of parentDirectories(directory)) {
    const rootManifest = manifests.find(item => directoryOf(item.path) === ancestor);
    if (!rootManifest) continue;
    const relativePath = ancestor ? directory.slice(ancestor.length + 1) : directory;
    if (!relativePath) continue;
    const patterns = ecosystem === 'npm' ? rootManifest.workspaces : rootManifest.workspaceMembers;
    const excludes = ecosystem === 'npm' ? [] : rootManifest.workspaceExclude;
    if (!workspaceContains(patterns, excludes, relativePath)) continue;
    const workspaceLock = preferredLockfile(
      locks.filter(lock => directoryOf(lock.path) === ancestor),
      ecosystem
    );
    if (workspaceLock) return workspaceLock;
  }
  return null;
}

function parsePackageJson(source, path) {
  let data;
  try { data = JSON.parse(source); } catch { throw new PackageAuditError('invalid-package-json'); }
  const dependencies = [];
  for (const [field, category] of [['dependencies','runtime'],['optionalDependencies','optional'],['devDependencies','development'],['peerDependencies','peer']]) {
    const values = data[field] ?? {};
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new PackageAuditError('invalid-package-dependencies');
    for (const [name, range] of Object.entries(values)) {
      if (typeof range !== 'string') throw new PackageAuditError('invalid-package-range');
      dependencies.push({ name, range, category });
    }
  }
  return { path, name: data.name ?? null, node: data.engines?.node ?? null, dependencies, scripts: Object.keys(data.scripts ?? {}) };
}

function parseNpmLock(source, path) {
  let data;
  try { data = JSON.parse(source); } catch { throw new PackageAuditError('invalid-package-lock'); }
  const versions = new Map();
  const add = (name, version) => {
    if (typeof name !== 'string' || typeof version !== 'string' || !version) return;
    if (!versions.has(name)) versions.set(name, new Set());
    versions.get(name).add(version);
  };
  for (const [key, value] of Object.entries(data.packages ?? {})) {
    const marker = key.lastIndexOf('node_modules/');
    if (marker >= 0) add(key.slice(marker + 13), value?.version);
  }
  function walk(dependencies) {
    for (const [name, value] of Object.entries(dependencies ?? {})) {
      add(name, value?.version);
      walk(value?.dependencies);
    }
  }
  walk(data.dependencies);
  return { path, packageCount: [...versions.values()].reduce((n, v) => n + v.size, 0), versions: Object.fromEntries([...versions].map(([k,v]) => [k,[...v].sort()])) };
}
function parseCargoToml(source, path) {
  const dependencies = [];
  let section = '';
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    const header = line.match(/^\[([^\]]+)\]$/);
    if (header) { section = header[1]; continue; }
    if (!line || line.startsWith('#') || !/(^|\.)(dependencies|dev-dependencies|build-dependencies)$/.test(section)) continue;
    const index = line.indexOf('=');
    if (index < 1) continue;
    const name = line.slice(0,index).trim().replace(/^\"|\"$/g,'');
    if (!/^[A-Za-z0-9_-]+$/.test(name)) continue;
    const value = line.slice(index+1);
    const version = value.match(/\bversion\s*=\s*\"([^\"]+)\"/)?.[1] ?? value.match(/^\s*\"([^\"]+)\"/)?.[1] ?? 'workspace-or-inline-unspecified';
    const category = section.endsWith('dev-dependencies') ? 'development' : section.endsWith('build-dependencies') ? 'build' : 'runtime';
    dependencies.push({ name, range: version, category });
  }
  return { path, dependencies };
}

function parseCargoLock(source, path) {
  const versions = new Map();
  for (const block of source.split(/(?=\[\[package\]\])/g)) {
    if (!block.startsWith('[[package]]')) continue;
    const name = block.match(/^name\s*=\s*\"([^\"]+)\"/m)?.[1];
    const version = block.match(/^version\s*=\s*\"([^\"]+)\"/m)?.[1];
    if (!name || !version) continue;
    if (!versions.has(name)) versions.set(name, new Set());
    versions.get(name).add(version);
  }
  return { path, packageCount: [...versions.values()].reduce((n,v)=>n+v.size,0), versions: Object.fromEntries([...versions].map(([k,v])=>[k,[...v].sort()])) };
}

async function mapLimit(items, limit, task) {
  const output = new Array(items.length); let cursor = 0;
  await Promise.all(Array.from({length: Math.min(limit, items.length)}, async () => {
    while (cursor < items.length) { const i = cursor++; output[i] = await task(items[i]); }
  }));
  return output;
}
function aggregate(repositories, ecosystem, resolvedOnly = false, workspaceLinksOnly = false) {
  const result = new Map();
  for (const repo of repositories) {
    const manifests = ecosystem === 'npm' ? repo.npmManifests : repo.cargoManifests;
    const locks = ecosystem === 'npm' ? repo.npmLocks : repo.cargoLocks;
    const locked = new Map();
    for (const lock of locks) for (const [name, versions] of Object.entries(lock.versions)) {
      if (!locked.has(name)) locked.set(name, new Set());
      for (const version of versions) locked.get(name).add(version);
    }
    const add = (name) => {
      if (!result.has(name)) result.set(name, { name, repositories: new Set(), versions: new Set(), declarations: [] });
      return result.get(name);
    };
    if (resolvedOnly) {
      for (const [name, versions] of locked) {
        const item = add(name); item.repositories.add(repo.repository);
        for (const version of versions) item.versions.add(version);
      }
    } else {
      for (const manifest of manifests) for (const dep of manifest.dependencies) {
        if (ecosystem === 'npm' && (workspaceLinksOnly ? dep.category !== 'workspace-link' : dep.category === 'workspace-link')) continue;
        const item = add(dep.name); const versions = [...(locked.get(dep.name) ?? [])].sort();
        item.repositories.add(repo.repository); for (const version of versions) item.versions.add(version);
        item.declarations.push({ repository: repo.repository, role: repo.role, manifest: manifest.path, category: dep.category, declaredRange: dep.range, lockedVersions: versions, lockStatus: versions.length ? 'locked' : 'not-found-in-supported-lock' });
      }
    }
  }
  return [...result.values()].map(item => ({
    name: item.name,
    repositoryCount: item.repositories.size,
    applicationRepositoryCount: new Set(item.declarations.filter(d => d.role === 'application').map(d => d.repository)).size,
    versions: [...item.versions].sort(),
    ...(resolvedOnly ? { repositories: [...item.repositories].sort() } : { declarations: item.declarations })
  })).sort((a,b)=>a.name.localeCompare(b.name));
}

export function formatPackageAuditMarkdown(report) {
  const lines = [
    '# Brightdesk dependency inventory',
    '',
    `- Generated: ${report.generatedAt}`,
    `- Branch: ${report.branch}`,
    `- Node.js target: ${report.expectedNodeVersion}`,
    `- Repositories checked: ${report.summary.repositoriesChecked}/${report.summary.repositoriesExpected}`,
    `- Complete: ${report.complete ? 'yes' : 'no'}`,
    '',
    '## Repository coverage',
    '',
    '| Repository | Role | NPM manifests | NPM direct | Workspace links | Cargo manifests | Rust direct | Node engine pin(s) | Status |',
    '|---|---|---:|---:|---:|---:|---:|---|---|'
  ];
  for (const r of report.repositories) {
    lines.push(`| ${r.repository} | ${r.role} | ${r.npmManifestCount} | ${r.npmDirectCount} | ${r.npmWorkspaceLinkCount} | ${r.cargoManifestCount} | ${r.cargoDirectCount} | ${r.nodeEnginePins.join(', ') || 'not declared'} | ${r.status} |`);
  }

  const reviewItems = report.repositories.flatMap(r =>
    (r.warnings ?? []).map(warning => ({ repository: r.repository, warning }))
  );
  if (reviewItems.length) {
    lines.push('', '## Items requiring review', '', '| Repository | Finding |', '|---|---|');
    for (const item of reviewItems) lines.push(`| ${item.repository} | ${item.warning} |`);
  }

  const repoUsage = declarations => declarations.map(d => `${d.repository}: ${d.manifest} (${d.category}; declared ${d.declaredRange}; locked ${d.lockedVersions.join(', ') || 'not found'})`).join('; ');
  for (const [name, packages] of [['NPM',report.npmDirectPackages],['Rust',report.cargoDirectPackages]]) {
    lines.push('',`## Direct ${name} dependencies`,'','| Package | Used in (repository and type) | Locked versions |','|---|---|---|');
    for (const p of packages) lines.push(`| ${p.name} | ${repoUsage(p.declarations)} | ${p.versions.join(', ') || 'not found'} |`);
  }

  if (report.npmWorkspaceLinks?.length) {
    lines.push('', '## Internal Brightdesk workspace links', '', '| Workspace package | Used in |', '|---|---|');
    for (const item of report.npmWorkspaceLinks) {
      lines.push(`| ${item.name} | ${repoUsage(item.declarations)} |`);
    }
  }

  lines.push('', 'Repeated dependencies across separate product repositories are expected when each product is independently installed. Internal workspace links are shown separately from third-party packages. This tool reports manifests and lockfiles; it does not prove source imports or successful builds. Unsupported lockfile formats, missing required locks, inaccessible repositories and truncated trees are reported as incomplete.');
  return lines.join('\n') + '\n';
}
export function createGitHubPackageAuditClient({ allowlistedRepositories, repositoryRoles = {}, run, concurrency = 4, now = () => new Date() } = {}) {
  const repositories = validateAllowlist(allowlistedRepositories);
  if (typeof run !== 'function') throw new TypeError('A GitHub CLI runner is required.');
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) throw new TypeError('concurrency must be between 1 and 8.');
  async function request(repository, path) {
    const endpointPrefix = '/repos/' + repository + '/git/';
    const isTreeRead = path === endpointPrefix + 'trees/main?recursive=1';
    const isBlobRead = /^\/repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/git\/blobs\/[a-f0-9]{40}$/i.test(path);
    if (!repositories.includes(repository) || (!isTreeRead && !isBlobRead)) {
      throw new PackageAuditError('endpoint-not-allowlisted');
    }
    const response = await run(['api','--include',path]);
    if (response?.status >= 400) throw new PackageAuditError('http-' + response.status);
    const parsed = parseResponse(response?.stdout);
    if (parsed.status !== 200) throw new PackageAuditError(parsed.status === 403 ? 'forbidden-or-rate-limited' : 'http-' + parsed.status);
    return parsed.data;
  }
  async function inspect(repository) {
    const result = { repository, role: repositoryRoles[repository] ?? 'unknown', status: 'checked', npmManifests: [], npmLocks: [], cargoManifests: [], cargoLocks: [], unsupportedLockfiles: [], warnings: [] };
    try {
      const tree = await request(repository, '/repos/' + repository + '/git/trees/main?recursive=1');
      if (!Array.isArray(tree.tree) || tree.truncated) throw new PackageAuditError('git-tree-truncated');
      result.mainTreeSha = tree.sha;
      const candidates = tree.tree.filter(e => e?.type === 'blob' && typeof e.path === 'string' && FILES.has(e.path.split('/').at(-1)));
      for (const entry of candidates) {
        const segments = entry.path.split('/');
        if (entry.path.startsWith('/') || segments.some(part => !part || part === '.' || part === '..')) {
          throw new PackageAuditError('invalid-dependency-file-path');
        }
        if (entry.mode === '120000') throw new PackageAuditError('dependency-manifest-symlink');
        if (!/^[a-f0-9]{40}$/i.test(entry.sha || '')) throw new PackageAuditError('invalid-blob-sha');
      }
      const entries = candidates.filter(e => !e.path.split('/').some(p => IGNORED.has(p)));
      result.unsupportedLockfiles = entries.filter(e => ['pnpm-lock.yaml','yarn.lock'].includes(e.path.split('/').at(-1))).map(e=>e.path);
      const supported = entries.filter(e => !['pnpm-lock.yaml','yarn.lock'].includes(e.path.split('/').at(-1)));
      if (supported.length > 80) throw new PackageAuditError('too-many-dependency-files');
      const files = await mapLimit(supported, concurrency, async entry => {
        if (!Number.isSafeInteger(entry.size) || entry.size > 2*1024*1024) throw new PackageAuditError('audit-file-size-limit');
        const blob = await request(repository, '/repos/' + repository + '/git/blobs/' + entry.sha);
        return { path: entry.path, name: entry.path.split('/').at(-1), source: decodeBlob(blob.content) };
      });
      const manifests = [];
      for (const file of files) {
        if (file.name === 'package.json') manifests.push(parsePackageJson(file.source,file.path));
        if (file.name === 'package-lock.json' || file.name === 'npm-shrinkwrap.json') result.npmLocks.push(parseNpmLock(file.source,file.path));
        if (file.name === 'Cargo.toml') result.cargoManifests.push(parseCargoToml(file.source,file.path));
        if (file.name === 'Cargo.lock') result.cargoLocks.push(parseCargoLock(file.source,file.path));
      }
      const localNames = new Set(manifests.map(m=>m.name).filter(Boolean));
      result.npmManifests = manifests.map(m=>({...m,dependencies:m.dependencies.map(d=>({...d,category:d.name.startsWith('@brightdesk/') && localNames.has(d.name) ? 'workspace-link' : d.category}))}));
      for (const manifest of result.npmManifests) {
        if (manifest.node && manifest.node !== EXPECTED_NODE_VERSION) {
          result.warnings.push('Node engine pin mismatch in ' + manifest.path + ': found ' + manifest.node + ', expected exactly ' + EXPECTED_NODE_VERSION + '.');
        }
      }
      if (result.unsupportedLockfiles.length) {
        result.warnings.push('pnpm/yarn lockfiles detected but not resolved by this version: ' + result.unsupportedLockfiles.join(', ') + '.');
      }
      const npmManifestsNeedingLock = result.npmManifests.filter(manifest => manifest.dependencies.length > 0);
      if (npmManifestsNeedingLock.length && !result.npmLocks.length) {
        result.warnings.push('NPM dependencies are declared without a supported lockfile: ' + npmManifestsNeedingLock.map(manifest => manifest.path).join(', ') + '.');
      }
      const cargoManifestsNeedingLock = result.cargoManifests.filter(manifest => manifest.dependencies.length > 0);
      if (cargoManifestsNeedingLock.length && !result.cargoLocks.length) {
        result.warnings.push('Cargo dependencies are declared without Cargo.lock: ' + cargoManifestsNeedingLock.map(manifest => manifest.path).join(', ') + '.');
      }
      if (result.warnings.length) result.status = 'review-needed';
    } catch (error) { result.status = 'unavailable'; result.warnings.push(error instanceof PackageAuditError ? error.kind : 'request-failed'); }
    return result;
  }
  async function auditPortfolio() {
    const data = await mapLimit(repositories, concurrency, inspect);
    const npmDirectPackages = aggregate(data,'npm');
    const npmWorkspaceLinks = aggregate(data,'npm',false,true);
    const cargoDirectPackages = aggregate(data,'cargo');
    const npmResolvedPackages = aggregate(data,'npm',true); const cargoResolvedPackages = aggregate(data,'cargo',true);
    const repoSummary = data.map(r=>({
      repository:r.repository, role:r.role, status:r.status, mainTreeSha:r.mainTreeSha ?? null,
      npmManifestCount:r.npmManifests.length, npmLockCount:r.npmLocks.length,
      npmDirectCount:r.npmManifests.reduce((n,m)=>n+m.dependencies.filter(d=>d.category!=='workspace-link').length,0),
      npmWorkspaceLinkCount:r.npmManifests.reduce((n,m)=>n+m.dependencies.filter(d=>d.category==='workspace-link').length,0),
      cargoManifestCount:r.cargoManifests.length, cargoLockCount:r.cargoLocks.length,
      cargoDirectCount:r.cargoManifests.reduce((n,m)=>n+m.dependencies.length,0),
      nodeEnginePins:[...new Set(r.npmManifests.map(m=>m.node).filter(Boolean))],
      npmManifestPaths:r.npmManifests.map(m=>m.path), cargoManifestPaths:r.cargoManifests.map(m=>m.path),
      unsupportedLockfiles:r.unsupportedLockfiles, warnings:r.warnings
    }));
    const unavailable = data.filter(r=>r.status==='unavailable').length; const reviewNeeded = data.filter(r=>r.status==='review-needed').length;
    return {schemaVersion:1,generatedAt:now().toISOString(),branch:'main',owner:OWNER,expectedNodeVersion:EXPECTED_NODE_VERSION,complete:unavailable===0&&reviewNeeded===0,summary:{repositoriesExpected:repositories.length,repositoriesChecked:repositories.length-unavailable,repositoriesUnavailable:unavailable,repositoriesReviewNeeded:reviewNeeded,npmDirectPackages:npmDirectPackages.length,cargoDirectPackages:cargoDirectPackages.length,npmResolvedPackages:npmResolvedPackages.length,cargoResolvedPackages:cargoResolvedPackages.length},repositories:repoSummary,npmDirectPackages,npmWorkspaceLinks,cargoDirectPackages,npmResolvedPackages,cargoResolvedPackages};
  }
  return Object.freeze({auditPortfolio});
}
