import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGitHubPackageAuditClient,
  formatPackageAuditMarkdown
} from '../src/github-package-audit.mjs';

function httpResponse(data, status = 200, headers = {}) {
  const headerLines = Object.entries({ 'content-type': 'application/json', ...headers })
    .map(([name, value]) => name + ': ' + value);
  return { stdout: ['HTTP/2 ' + status + ' ' + (status === 200 ? 'OK' : 'ERROR'), ...headerLines, '', JSON.stringify(data)].join('\r\n') };
}

function blobEntry(path, source, sha) {
  return {
    path,
    mode: '100644',
    type: 'blob',
    sha,
    size: Buffer.byteLength(source, 'utf8')
  };
}

function buildRepoFixture({ packageVersion = '4.4.0', nodeVersion = '24.22.3', includeCargo = false, includeNpmDependencies = true, includeWorkspace = false } = {}) {
  const files = new Map();
  let counter = 0;
  function add(path, source) {
    const sha = (++counter).toString(16).padStart(40, '0');
    files.set(sha, source);
    return blobEntry(path, source, sha);
  }
  const packageJson = JSON.stringify({
    name: 'brightdesk-fixture',
    version: '0.1.0',
    engines: { node: nodeVersion },
    ...(includeNpmDependencies ? { dependencies: { exceljs: '^4.4.0', ...(includeWorkspace ? { '@brightdesk/ui': 'workspace:*' } : {}) }, devDependencies: { electron: '45.2.1' } } : {})
  });
  const packageLock = JSON.stringify({
    name: 'brightdesk-fixture',
    lockfileVersion: 3,
    packages: {
      '': { dependencies: { exceljs: '^4.4.0' }, devDependencies: { electron: '45.2.1' } },
      'node_modules/exceljs': { version: packageVersion },
      'node_modules/electron': { version: '45.2.1' },
      'node_modules/transitive-fixture': { version: '1.2.3' }
    }
  });
  const tree = [add('package.json', packageJson), add('package-lock.json', packageLock)];
  if (includeWorkspace) {
    tree.push(add('packages/ui/package.json', JSON.stringify({
      name: '@brightdesk/ui',
      version: '0.1.0'
    })));
  }
  if (includeCargo) {
    tree.push(add('rust/Cargo.toml', '[package]\nname = "fixture-engine"\nversion = "0.1.0"\n\n[dependencies]\nnapi = { version = "=3.16.1", features = ["napi8"] }\n'));
    tree.push(add('rust/Cargo.lock', '# generated\nversion = 4\n\n[[package]]\nname = "napi"\nversion = "3.16.1"\n\n[[package]]\nname = "napi-sys"\nversion = "3.4.1"\n'));
  }
  tree.push({ path: 'src/main.js', mode: '100644', type: 'blob', sha: 'ignored-source', size: 200 });
  return { files, tree, blobPayload: sha => ({ encoding: 'base64', content: Buffer.from(files.get(sha), 'utf8').toString('base64') }) };
}

function createRunner(fixtures, { unavailable = new Set(), truncated = new Set() } = {}) {
  const calls = [];
  const run = async args => {
    assert.deepEqual(args.slice(0, 2), ['api', '--include']);
    const path = args[2];
    calls.push(path);
    const match = path.match(/^\/repos\/(conz20)\/([^/]+)\/git\/(trees\/main\?recursive=1|blobs\/([a-f0-9]{40}))$/);
    assert.ok(match, 'unexpected API endpoint: ' + path);
    const repository = match[1] + '/' + match[2];
    if (unavailable.has(repository)) return httpResponse({ message: 'forbidden' }, 403, { 'x-ratelimit-remaining': '4998' });
    const fixture = fixtures[repository];
    assert.ok(fixture, 'unexpected repository: ' + repository);
    if (match[3] === 'trees/main?recursive=1') {
      return httpResponse({ sha: 'tree-' + match[2], truncated: truncated.has(repository), tree: fixture.tree });
    }
    const sha = match[4];
    if (sha === 'ignored-source') return httpResponse({ encoding: 'base64', content: '' });
    return httpResponse(fixture.blobPayload(sha));
  };
  return { run, calls };
}

test('audits NPM and Cargo manifests from only the allowlisted main branches', async () => {
  const repositories = ['conz20/Brightdesk-Pages', 'conz20/Brightdesk-Sheets'];
  const fixtures = {
    [repositories[0]]: buildRepoFixture({ includeCargo: true }),
    [repositories[1]]: buildRepoFixture({ packageVersion: '4.4.0' })
  };
  const { run, calls } = createRunner(fixtures);
  const audit = createGitHubPackageAuditClient({
    allowlistedRepositories: repositories,
    repositoryRoles: { [repositories[0]]: 'application', [repositories[1]]: 'application' },
    run,
    now: () => new Date('2026-11-28T00:00:00.000Z')
  });
  const result = await audit.auditPortfolio();

  assert.equal(result.complete, true);
  assert.equal(result.summary.repositoriesExpected, 2);
  assert.equal(result.summary.repositoriesChecked, 2);
  assert.deepEqual(result.repositories[0].nodeEnginePins, ['24.22.3']);
  assert.equal(result.npmDirectPackages.find(item => item.name === 'exceljs').repositoryCount, 2);
  assert.deepEqual(result.npmDirectPackages.find(item => item.name === 'exceljs').versions, ['4.4.0']);
  assert.equal(result.npmDirectPackages.find(item => item.name === 'electron').repositoryCount, 2);
  assert.equal(result.cargoDirectPackages.find(item => item.name === 'napi').repositoryCount, 1);
  assert.ok(result.npmResolvedPackages.some(item => item.name === 'transitive-fixture'));
  assert.ok(calls.every(path => path.startsWith('/repos/conz20/')));
  assert.equal(calls.filter(path => path.includes('/git/trees/')).length, 2);
});

test('flags an application Node engine pin that differs from its exact product runtime', async () => {
  const repository = 'conz20/Brightdesk-Design-System';
  const { run } = createRunner({ [repository]: buildRepoFixture({ nodeVersion: '24.23.0' }) });
  const report = await createGitHubPackageAuditClient({
    allowlistedRepositories: [repository], repositoryRoles: { [repository]: 'application' }, run
  }).auditPortfolio();

  assert.equal(report.expectedNodeVersion, '24.22.3');
  assert.equal(report.complete, false);
  assert.equal(report.repositories[0].status, 'review-needed');
  assert.ok(report.repositories[0].warnings.join(' ').includes('expected exactly 24.22.3'));
});


test('does not misclassify the Developer Tools runtime as a customer-product runtime', async () => {
  const repository = 'conz20/Brightdesk-Developer-Tools';
  const { run } = createRunner({ [repository]: buildRepoFixture({ nodeVersion: '26.14.0' }) });
  const report = await createGitHubPackageAuditClient({
    allowlistedRepositories: [repository], repositoryRoles: { [repository]: 'engineering' }, run
  }).auditPortfolio();

  assert.equal(report.repositories[0].status, 'checked');
  assert.deepEqual(report.repositories[0].warnings, []);
});

test('separates internal workspace links from external NPM dependencies and shows repository usage', async () => {
  const repository = 'conz20/Brightdesk-suite';
  const fixture = buildRepoFixture({ includeWorkspace: true });
  const { run } = createRunner({ [repository]: fixture });
  const report = await createGitHubPackageAuditClient({
    allowlistedRepositories: [repository], run
  }).auditPortfolio();

  assert.equal(report.npmDirectPackages.some(item => item.name === '@brightdesk/ui'), false);
  assert.equal(report.npmWorkspaceLinks.find(item => item.name === '@brightdesk/ui').declarations[0].repository, repository);
  const markdown = formatPackageAuditMarkdown(report);
  assert.ok(markdown.includes('conz20/Brightdesk-suite: package.json (runtime; declared'));
  assert.match(markdown, /Internal Brightdesk workspace links/);
});

test('reports missing lockfiles as review-needed, not as a successful dependency state', async () => {
  const repository = 'conz20/Brightdesk-Pages';
  const fixture = buildRepoFixture();
  fixture.tree = fixture.tree.filter(item => item.path !== 'package-lock.json');
  const { run } = createRunner({ [repository]: fixture });
  const report = await createGitHubPackageAuditClient({
    allowlistedRepositories: [repository], run
  }).auditPortfolio();
  assert.equal(report.complete, false);
  assert.equal(report.repositories[0].status, 'review-needed');
  assert.ok(report.repositories[0].warnings.join(' ').includes('without a matching supported lockfile'));
});

test('does not require an NPM lockfile when a manifest declares no NPM dependencies', async () => {
  const repository = 'conz20/Brightdesk-Assets';
  const fixture = buildRepoFixture({ includeNpmDependencies: false });
  fixture.tree = fixture.tree.filter(item => item.path !== 'package-lock.json');
  const { run } = createRunner({ [repository]: fixture });
  const report = await createGitHubPackageAuditClient({
    allowlistedRepositories: [repository], run
  }).auditPortfolio();
  assert.equal(report.complete, true);
  assert.equal(report.repositories[0].status, 'checked');
  assert.deepEqual(report.repositories[0].warnings, []);
});

test('does not treat an unreadable private repository as an empty repository', async () => {
  const repositories = ['conz20/Brightdesk-Pages', 'conz20/Brightdesk-Sheets'];
  const fixtures = { [repositories[0]]: buildRepoFixture(), [repositories[1]]: buildRepoFixture() };
  const { run } = createRunner(fixtures, { unavailable: new Set([repositories[1]]) });
  const report = await createGitHubPackageAuditClient({ allowlistedRepositories: repositories, run }).auditPortfolio();
  assert.equal(report.complete, false);
  assert.equal(report.summary.repositoriesUnavailable, 1);
  assert.equal(report.repositories.find(item => item.repository === repositories[1]).status, 'unavailable');
});

test('fails closed when a Git tree is truncated', async () => {
  const repository = 'conz20/Brightdesk-Pages';
  const { run } = createRunner({ [repository]: buildRepoFixture() }, { truncated: new Set([repository]) });
  const report = await createGitHubPackageAuditClient({ allowlistedRepositories: [repository], run }).auditPortfolio();
  assert.equal(report.complete, false);
  assert.equal(report.repositories[0].status, 'unavailable');
  assert.ok(report.repositories[0].warnings.includes('git-tree-truncated'));
});

test('rejects repositories outside the conz20 allowlist before making requests', () => {
  let calls = 0;
  assert.throws(() => createGitHubPackageAuditClient({
    allowlistedRepositories: ['someone-else/private-repo'],
    run: async () => { calls += 1; return httpResponse({}); }
  }), /invalid or duplicate repository/);
  assert.equal(calls, 0);
});

test('rejects malformed Git blob identifiers instead of ignoring dependency files', async () => {
  const repository = 'conz20/Brightdesk-Pages';
  const fixture = buildRepoFixture();
  fixture.tree[0].sha = '../../unexpected-endpoint';
  const { run } = createRunner({ [repository]: fixture });
  const report = await createGitHubPackageAuditClient({ allowlistedRepositories: [repository], run }).auditPortfolio();
  assert.equal(report.complete, false);
  assert.equal(report.repositories[0].status, 'unavailable');
  assert.ok(report.repositories[0].warnings.includes('invalid-blob-sha'));
});

test('renders the dependency register in readable Markdown', async () => {
  const repository = 'conz20/Brightdesk-Pages';
  const { run } = createRunner({ [repository]: buildRepoFixture() });
  const report = await createGitHubPackageAuditClient({ allowlistedRepositories: [repository], run }).auditPortfolio();
  const markdown = formatPackageAuditMarkdown(report);
  assert.match(markdown, /# Brightdesk dependency inventory/);
  assert.match(markdown, /exceljs/);
  assert.match(markdown, /Node engine pin/);
  assert.match(markdown, /Repeated dependencies across separate product repositories/);
});


test('matches direct dependency versions only to each manifest lockfile or declared workspace lock', async () => {
  const files = new Map();
  let counter = 0;
  const add = (path, source) => {
    const blobSha = (++counter).toString(16).padStart(40, '0');
    files.set(blobSha, source);
    return blobEntry(path, source, blobSha);
  };
  const npmLock = version => JSON.stringify({
    name: 'fixture',
    lockfileVersion: 3,
    packages: {
      '': {},
      'node_modules/mammoth': { version }
    }
  });
  const cargoLock = version => [
    'version = 4',
    '',
    '[[package]]',
    'name = "serde"',
    'version = "' + version + '"',
    ''
  ].join('\n');

  const tree = [
    add('package.json', JSON.stringify({
      name: 'fixture-root',
      workspaces: ['apps/*'],
      dependencies: { mammoth: '^1.0.0' }
    })),
    add('package-lock.json', npmLock('1.12.2')),
    add('apps/pages/package.json', JSON.stringify({
      name: 'fixture-pages',
      dependencies: { mammoth: '^1.0.0' }
    })),
    add('Brightdesk-Pages/package.json', JSON.stringify({
      name: 'embedded-pages',
      dependencies: { mammoth: '^1.0.0' }
    })),
    add('Brightdesk-Pages/package-lock.json', npmLock('1.13.0')),
    add('rust/Cargo.toml', '[workspace]\nmembers = ["crates/engine"]\n'),
    add('rust/Cargo.lock', cargoLock('1.0.200')),
    add('rust/crates/engine/Cargo.toml', '[package]\nname = "engine"\nversion = "0.1.0"\n\n[dependencies]\nserde = "1.0"\n'),
    add('Independent/Cargo.toml', '[package]\nname = "independent"\nversion = "0.1.0"\n\n[dependencies]\nserde = "1.0"\n'),
    add('Independent/Cargo.lock', cargoLock('1.0.210'))
  ];
  const fixture = {
    files,
    tree,
    blobPayload: blobSha => ({
      encoding: 'base64',
      content: Buffer.from(files.get(blobSha), 'utf8').toString('base64')
    })
  };
  const repository = 'conz20/Brightdesk-suite';
  const { run } = createRunner({ [repository]: fixture });
  const report = await createGitHubPackageAuditClient({
    allowlistedRepositories: [repository],
    run
  }).auditPortfolio();

  assert.equal(report.complete, true);

  const mammoth = report.npmDirectPackages.find(item => item.name === 'mammoth');
  const npmByManifest = Object.fromEntries(mammoth.declarations.map(item => [item.manifest, item]));
  assert.deepEqual(npmByManifest['package.json'].lockedVersions, ['1.12.2']);
  assert.deepEqual(npmByManifest['apps/pages/package.json'].lockedVersions, ['1.12.2']);
  assert.deepEqual(npmByManifest['Brightdesk-Pages/package.json'].lockedVersions, ['1.13.0']);
  assert.equal(npmByManifest['apps/pages/package.json'].lockfile, 'package-lock.json');
  assert.equal(npmByManifest['Brightdesk-Pages/package.json'].lockfile, 'Brightdesk-Pages/package-lock.json');

  const serde = report.cargoDirectPackages.find(item => item.name === 'serde');
  const cargoByManifest = Object.fromEntries(serde.declarations.map(item => [item.manifest, item]));
  assert.deepEqual(cargoByManifest['rust/crates/engine/Cargo.toml'].lockedVersions, ['1.0.200']);
  assert.deepEqual(cargoByManifest['Independent/Cargo.toml'].lockedVersions, ['1.0.210']);
  assert.equal(cargoByManifest['rust/crates/engine/Cargo.toml'].lockfile, 'rust/Cargo.lock');
  assert.equal(cargoByManifest['Independent/Cargo.toml'].lockfile, 'Independent/Cargo.lock');
});
