import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  createGitHubToolchainAuditClient,
  formatGitHubToolchainAuditMarkdown
} from '../src/github-toolchain-audit.mjs';

const standards = JSON.parse(fs.readFileSync(
  new URL('../config/toolchain-standards.json', import.meta.url), 'utf8'
));

function httpResponse(data, status = 200) {
  return {
    stdout: [
      'HTTP/2 ' + status + ' ' + (status === 200 ? 'OK' : 'ERROR'),
      'content-type: application/json',
      '',
      JSON.stringify(data)
    ].join('\r\n')
  };
}

function fixture(files = {}, extraPaths = []) {
  const blobs = new Map();
  const tree = [];
  let counter = 0;
  for (const [path, source] of Object.entries(files)) {
    const sha = (++counter).toString(16).padStart(40, '0');
    blobs.set(sha, source);
    tree.push({
      path,
      mode: '100644',
      type: 'blob',
      sha,
      size: Buffer.byteLength(source, 'utf8')
    });
  }
  for (const path of extraPaths) {
    tree.push({
      path,
      mode: '100644',
      type: 'blob',
      sha: (++counter).toString(16).padStart(40, '0'),
      size: 20
    });
  }
  return {
    tree,
    blobPayload(sha) {
      const source = blobs.get(sha);
      if (source === undefined) throw new Error('fixture blob missing');
      return { encoding: 'base64', size: Buffer.byteLength(source, 'utf8'), content: Buffer.from(source, 'utf8').toString('base64') };
    }
  };
}

function createRunner(repositories, { unavailable = new Set(), truncated = new Set() } = {}) {
  const calls = [];
  const run = async args => {
    assert.deepEqual(args.slice(0, 2), ['api', '--include']);
    const path = args[2];
    calls.push({ method: 'GET', path });
    const match = path.match(/^\/repos\/(conz20)\/([^/]+)\/git\/(trees\/main\?recursive=1|blobs\/([a-f0-9]{40}))$/);
    assert.ok(match, 'unexpected or non-read-only endpoint: ' + path);
    const repository = match[1] + '/' + match[2];
    if (unavailable.has(repository)) return httpResponse({ message: 'forbidden' }, 403);
    const item = repositories[repository];
    assert.ok(item, 'unexpected repository: ' + repository);
    if (match[3] === 'trees/main?recursive=1') {
      return httpResponse({
        sha: 'a'.repeat(40),
        truncated: truncated.has(repository),
        tree: item.tree
      });
    }
    return httpResponse(item.blobPayload(match[4]));
  };
  return { run, calls };
}

function standardProject() {
  return fixture({
    'package.json': JSON.stringify({
      name: 'brightdesk-project-fixture',
      engines: { node: '26.14.0' },
      devDependencies: { electron: '45.6.1', 'electron-builder': '26.18.1' }
    }),
    'package-lock.json': JSON.stringify({
      name: 'brightdesk-project-fixture',
      lockfileVersion: 3,
      packages: {
        '': {},
        'node_modules/electron': { version: '45.6.1' },
        'node_modules/electron-builder': { version: '26.18.1' }
      }
    }),
    '.node-version': '26.14.0\n',
    '.nvmrc': 'v26.14.0\n',
    '.python-version': '3.15.2\n',
    '.ruby-version': '4.0.10\n',
    '.swift-version': '6.4.3\n',
    '.powershell-version': '7.7.0\n',
    'rust-toolchain.toml': '[toolchain]\nchannel = "1.100.1"\n',
    'Cargo.toml': '[package]\nname = "fixture"\nversion = "0.1.0"\n',
    'CMakeLists.txt': 'cmake_minimum_required(VERSION 4.0)\n',
    '.github/workflows/quality.yml': [
      'steps:',
      '  - uses: actions/setup-node@v7',
      '    with:',
      '      node-version-file: .nvmrc',
      '  - uses: actions/setup-python@v7',
      '    with:',
      '      python-version-file: .python-version',
      ''
    ].join('\n')
  }, [
    'src/index.ts',
    'tools/audit.py',
    'scripts/release.rb',
    'Sources/main.swift',
    'tools/automation.ps1',
    'native/main.cpp',
    'src/main.rs'
  ]);
}

test('audits current stable versions across the approved GitHub main branch using GET only', async () => {
  const repository = 'conz20/Brightdesk-Developer-Tools';
  const { run, calls } = createRunner({ [repository]: standardProject() });
  const report = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    repositoryRoles: { [repository]: 'engineering' },
    standards,
    run,
    now: () => new Date('2026-12-02T05:00:00.000Z')
  }).auditPortfolio();

  const checks = report.repositories[0].checks;
  const byId = id => checks.filter(item => item.id === id);
  assert.equal(report.branch, 'main');
  assert.equal(report.complete, false);
  assert.equal(report.repositories[0].status, 'incomplete');
  assert.ok(byId('node-engine').some(item => item.status === 'pass'));
  assert.equal(byId('node-runtime-selector').filter(item => item.status === 'pass').length, 2);
  assert.ok(byId('electron-declared').some(item => item.status === 'pass'));
  assert.ok(byId('electron-resolved').some(item => item.status === 'pass'));
  assert.ok(byId('rust-toolchain').some(item => item.status === 'pass'));
  assert.ok(byId('python-version').some(item => item.status === 'pass'));
  assert.ok(byId('ruby-version').some(item => item.status === 'pass'));
  assert.ok(byId('swift-version').some(item => item.status === 'pass'));
  assert.ok(byId('powershell-version').some(item => item.status === 'pass'));
  assert.ok(byId('workflow-node-version-file').some(item => item.status === 'pass'));
  assert.ok(byId('workflow-python-version-file').some(item => item.status === 'pass'));
  assert.ok(byId('cmake-runner-version').some(item => item.status === 'unknown'));
  assert.ok(byId('c-cpp-compiler').some(item => item.status === 'unknown'));
  assert.ok(calls.every(item => item.method === 'GET'));
  assert.ok(calls.every(item => item.path.startsWith('/repos/conz20/')));
});

test('flags missing and outdated version selectors instead of treating them as current', async () => {
  const repository = 'conz20/Brightdesk-Pages';
  const data = fixture({
    'package.json': JSON.stringify({ name: 'pages', engines: { node: '26.13.1' } }),
    '.python-version': '3.15.1\n',
    '.powershell-version': '7.5.11\n',
    'rust-toolchain': '1.99.1\n',
    'native/Cargo.toml': '[package]\nname = "native-fixture"\nversion = "0.1.0"\n'
  }, ['src/main.js', 'audit.py', 'native/lib.rs', 'scripts/build.rb', 'Sources/main.swift', 'tools/build.ps1']);
  const { run } = createRunner({ [repository]: data });
  const report = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run
  }).auditPortfolio();
  const checks = report.repositories[0].checks;
  assert.ok(checks.some(item => item.id === 'node-engine' && item.status === 'mismatch'));
  assert.ok(checks.some(item => item.id === 'python-version' && item.status === 'mismatch'));
  assert.ok(checks.some(item => item.id === 'ruby-version' && item.status === 'mismatch'));
  assert.ok(checks.some(item => item.id === 'swift-version' && item.status === 'mismatch'));
  assert.ok(checks.some(item => item.id === 'powershell-version' && item.status === 'mismatch'));
  assert.ok(checks.some(item => item.id === 'rust-toolchain' && item.status === 'mismatch'));
  assert.equal(report.complete, false);
});

test('requires a Rust toolchain pin when Rust source exists without a Cargo manifest', async () => {
  const repository = 'conz20/Brightdesk-Engine';
  const data = fixture({}, ['src/lib.rs', 'src/mod.rs']);
  const { run } = createRunner({ [repository]: data });
  const report = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run
  }).auditPortfolio();
  const rustChecks = report.repositories[0].checks.filter(item => item.id === 'rust-toolchain');
  assert.equal(rustChecks.length, 1);
  assert.equal(rustChecks[0].status, 'mismatch');
  assert.equal(rustChecks[0].actual, 'toolchain pin missing');
});

test('does not borrow a root lockfile for a nested independent Electron app', async () => {
  const repository = 'conz20/Brightdesk-Suite';
  const data = fixture({
    'package.json': JSON.stringify({ name: 'suite', engines: { node: '26.14.0' } }),
    'package-lock.json': JSON.stringify({
      packages: { 'node_modules/electron': { version: '45.6.1' } }
    }),
    '.node-version': '26.14.0\n',
    'apps/pages/package.json': JSON.stringify({
      name: 'pages',
      engines: { node: '26.14.0' },
      devDependencies: { electron: '45.6.1' }
    })
  });
  const { run } = createRunner({ [repository]: data });
  const report = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run
  }).auditPortfolio();
  assert.ok(report.repositories[0].checks.some(item =>
    item.id === 'electron-resolved'
      && item.path === 'apps/pages/package.json'
      && item.status === 'unknown'
  ));
});

test('an inaccessible private repository is reported as unavailable, not empty or clean', async () => {
  const repository = 'conz20/Brightdesk-Fonts';
  const { run } = createRunner({ [repository]: fixture() }, {
    unavailable: new Set([repository])
  });
  const report = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run
  }).auditPortfolio();
  assert.equal(report.complete, false);
  assert.equal(report.summary.repositoriesUnavailable, 1);
  assert.equal(report.repositories[0].status, 'unavailable');
  assert.deepEqual(report.repositories[0].warnings, ['forbidden-or-rate-limited']);
});

test('fails closed when the Git tree is truncated', async () => {
  const repository = 'conz20/Brightdesk-Assets';
  const { run } = createRunner({ [repository]: fixture() }, {
    truncated: new Set([repository])
  });
  const report = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run
  }).auditPortfolio();
  assert.equal(report.repositories[0].status, 'unavailable');
  assert.deepEqual(report.repositories[0].warnings, ['git-tree-truncated-or-invalid']);
});

test('rejects unsafe toolchain file symlinks and malformed blob identifiers', async () => {
  const repository = 'conz20/Brightdesk-Engine';
  const linked = fixture({
    'rust-toolchain.toml': '[toolchain]\nchannel = "1.100.1"\n',
    'Cargo.toml': '[package]\nname="fixture"\n'
  });
  linked.tree.find(item => item.path === 'rust-toolchain.toml').mode = '120000';
  const first = createRunner({ [repository]: linked });
  const firstReport = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run: first.run
  }).auditPortfolio();
  assert.deepEqual(firstReport.repositories[0].warnings, ['toolchain-file-symlink']);

  const malformed = fixture({ '.python-version': '3.15.2\n' }, ['tool.py']);
  malformed.tree.find(item => item.path === '.python-version').sha = 'not-a-sha';
  const second = createRunner({ [repository]: malformed });
  const secondReport = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run: second.run
  }).auditPortfolio();
  assert.deepEqual(secondReport.repositories[0].warnings, ['invalid-blob-sha']);
});

test('rejects a Git blob whose returned size differs from the tree entry', async () => {
  const repository = 'conz20/Brightdesk-Assets';
  const data = fixture({ '.python-version': '3.15.2\\n' }, ['tools/audit.py']);
  const original = data.blobPayload;
  data.blobPayload = sha => ({ ...original(sha), size: 0 });
  const { run } = createRunner({ [repository]: data });
  const report = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run
  }).auditPortfolio();

  assert.equal(report.complete, false);
  assert.equal(report.repositories[0].status, 'unavailable');
  assert.deepEqual(report.repositories[0].warnings, ['blob-size-mismatch']);
});

test('rejects out-of-portfolio repositories and invalid standards before making requests', () => {
  let calls = 0;
  const run = async () => {
    calls += 1;
    return httpResponse({});
  };
  assert.throws(() => createGitHubToolchainAuditClient({
    allowlistedRepositories: ['outside/private'],
    standards,
    run
  }), /invalid or duplicate repository/);
  assert.throws(() => createGitHubToolchainAuditClient({
    allowlistedRepositories: ['conz20/Brightdesk-Pages'],
    standards: { schemaVersion: 1, toolchains: {} },
    run
  }), /canonical toolchain standards are invalid/);
  assert.equal(calls, 0);
});

test('renders safe Markdown and preserves unknown native toolchain evidence', async () => {
  const repository = 'conz20/Brightdesk-Pages';
  const { run } = createRunner({ [repository]: standardProject() });
  const report = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run
  }).auditPortfolio();
  const markdown = formatGitHubToolchainAuditMarkdown(report);
  assert.match(markdown, /Brightdesk live toolchain audit/);
  assert.match(markdown, /C\/C\+\+\/Objective-C compiler is runner-managed/);
  assert.match(markdown, /not treated as passing/);
});

test('rejects prerelease toolchain versions even when incorrectly labelled stable', () => {
  const invalidStandards = {
    ...standards,
    toolchains: {
      ...standards.toolchains,
      node: {
        ...standards.toolchains.node,
        version: '26.14.0-rc.1'
      }
    }
  };

  assert.throws(() => createGitHubToolchainAuditClient({
    allowlistedRepositories: ['conz20/Brightdesk-Pages'],
    standards: invalidStandards,
    run: async () => {
      throw new Error('GitHub must not be contacted for invalid standards');
    }
  }), /canonical stable toolchain record is missing or invalid: node/);
});


test('inherits the root Node.js baseline and lockfile for npm workspace packages', async () => {
  const repository = 'conz20/Brightdesk-Suite';
  const data = fixture({
    'package.json': JSON.stringify({
      name: 'suite',
      engines: { node: '26.14.0' },
      workspaces: ['apps/*', 'packages/*']
    }),
    'package-lock.json': JSON.stringify({
      name: 'suite',
      lockfileVersion: 3,
      packages: {
        '': { engines: { node: '26.14.0' } },
        'node_modules/electron': { version: '45.6.1' },
        'node_modules/electron-builder': { version: '26.18.1' }
      }
    }),
    '.node-version': '26.14.0',
    'apps/pages/package.json': JSON.stringify({
      name: '@brightdesk/pages',
      devDependencies: { electron: '45.6.1', 'electron-builder': '26.18.1' }
    })
  }, ['apps/pages/src/index.js']);
  const { run } = createRunner({ [repository]: data });
  const report = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run
  }).auditPortfolio();

  const checks = report.repositories[0].checks;
  const inheritedNode = checks.find(item => item.id === 'node-engine' && item.path === 'apps/pages/package.json');
  assert.equal(inheritedNode?.status, 'pass');
  assert.match(inheritedNode?.actual ?? '', /inherited/);
  assert.ok(checks.some(item =>
    item.id === 'electron-resolved'
      && item.path === 'package-lock.json'
      && item.status === 'pass'
  ));
  assert.ok(checks.some(item =>
    item.id === 'electron-builder-resolved'
      && item.path === 'package-lock.json'
      && item.status === 'pass'
  ));
});


test('recognizes recursive workspace patterns and respects workspace exclusions', async () => {
  const repository = 'conz20/Brightdesk-Suite';
  const data = fixture({
    'package.json': JSON.stringify({
      name: 'suite',
      engines: { node: '26.14.0' },
      workspaces: {
        packages: ['apps/*', 'packages/*', 'shared/**', '!shared/private/*']
      }
    }),
    '.node-version': '26.14.0\n',
    'shared/tools/compiler/package.json': JSON.stringify({ name: '@brightdesk/compiler' }),
    'shared/private/internal/package.json': JSON.stringify({ name: '@brightdesk/private-internal' })
  });
  const { run } = createRunner({ [repository]: data });
  const report = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run
  }).auditPortfolio();

  const checks = report.repositories[0].checks.filter(item => item.id === 'node-engine');
  const inherited = checks.find(item => item.path === 'shared/tools/compiler/package.json');
  const excluded = checks.find(item => item.path === 'shared/private/internal/package.json');

  assert.equal(inherited?.status, 'pass');
  assert.match(inherited?.actual ?? '', /inherited from package.json/);
  assert.equal(excluded?.status, 'mismatch');
  assert.equal(excluded?.actual, 'missing engines.node');
});


test('does not require a Node.js engine for a browser-only module-type marker', async () => {
  const repository = 'conz20/Brightdesk-Common-Libs';
  const data = fixture({
    'package.json': JSON.stringify({
      name: 'brightdesk-common-libs',
      engines: { node: '26.14.0' }
    }),
    '.node-version': '26.14.0\\n',
    '.nvmrc': '26.14.0\\n',
    'src/browser/package.json': JSON.stringify({ type: 'commonjs' })
  }, ['src/index.mjs', 'src/browser/language-switcher.js']);
  const { run } = createRunner({ [repository]: data });
  const report = await createGitHubToolchainAuditClient({
    allowlistedRepositories: [repository],
    standards,
    run
  }).auditPortfolio();

  const checks = report.repositories[0].checks;
  assert.equal(checks.some(item =>
    item.id === 'node-engine' && item.path === 'src/browser/package.json'
  ), false);
  assert.equal(report.repositories[0].mismatchCount, 0);
  assert.equal(report.repositories[0].status, 'consistent');
  assert.equal(report.complete, true);
});
