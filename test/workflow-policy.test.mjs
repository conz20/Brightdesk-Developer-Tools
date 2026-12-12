import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const workflow = fs.readFileSync(new URL('../.github/workflows/quality.yml', import.meta.url), 'utf8');

test('quality workflow checks the CLI on GitHub-hosted Windows macOS and Linux runners', () => {
  assert.match(workflow, /runs-on:\s*\$\{\{\s*matrix\.os\s*\}\}/);
  assert.match(workflow, /os:\s*\[ubuntu-latest, windows-latest, macos-latest\]/);
  assert.match(workflow, /fail-fast:\s*false/);
  assert.match(workflow, /timeout-minutes:\s*15/);
  assert.doesNotMatch(workflow, /self-hosted/);
});

test('quality workflow pins the approved Brightdesk Node.js runtime', () => {
  assert.match(workflow, /name: Set up Node\.js 26\.14\.0/);
  assert.match(workflow, /node-version:\s*26\.14\.0/);
});
test('quality workflow pins current verified GitHub Actions releases', () => {
  assert.match(workflow, /actions\/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1/);
  assert.match(workflow, /actions\/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce/);
});

test('quality workflow does not depend on the repository owner\'s computer', () => {
  assert.doesNotMatch(workflow, /github\.actor\s*==\s*github\.repository_owner/);
});

test('all GitHub Actions workflows retain read-only repository permissions', () => {
  assert.match(workflow, /permissions:\s*\n\s+contents:\s*read/);
});

test('the Python audit regression suite is run on a GitHub-hosted Linux worker', () => {
  assert.match(workflow, /portfolio-audit-tests:[\s\S]*?runs-on:\s*ubuntu-latest[\s\S]*?python3 -m unittest discover/);
});

test('the Python audit suite uses the pinned stable Python runtime and action', () => {
  assert.match(workflow, /actions\/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0/);
  assert.match(workflow, /python-version-file:\s*\.python-version/);
  assert.equal(fs.readFileSync(new URL('../.python-version', import.meta.url), 'utf8').trim(), '3.15.2');
});

test('the canonical toolchain standards record current stable releases and their sources', () => {
  const standards = JSON.parse(fs.readFileSync(new URL('../config/toolchain-standards.json', import.meta.url), 'utf8'));
  assert.equal(standards.policy, 'latest-official-stable-non-prerelease');
  const expected = {
    node: '26.14.0',
    rust: '1.100.1',
    electron: '45.6.1',
    electronBuilder: '26.18.1',
    python: '3.15.2',
    ruby: '4.0.10',
    swift: '6.4.3',
    powershell: '7.7.0',
    cmake: '4.5.1'
  };
  for (const [name, version] of Object.entries(expected)) {
    assert.equal(standards.toolchains[name].version, version, name);
    assert.ok(standards.toolchains[name].sourceUrl.startsWith('https://'), name + ' source URL');
    assert.ok(['LTS', 'stable'].includes(standards.toolchains[name].channel), name + ' stable channel');
  }
  assert.equal(standards.toolchains.electron.bundledNodeVersion, '24.23.0');
  assert.equal(standards.toolchains.cCpp.versionPolicy, 'runner-managed');
});

test('repository runtime files and lock metadata match the approved Node.js pin', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
  assert.equal(manifest.engines.node, '26.14.0');
  assert.equal(lock.packages[''].engines.node, '26.14.0');
  assert.equal(fs.readFileSync(new URL('../.nvmrc', import.meta.url), 'utf8').trim(), '26.14.0');
  assert.equal(fs.readFileSync(new URL('../.node-version', import.meta.url), 'utf8').trim(), '26.14.0');
  assert.equal(fs.readFileSync(new URL('../.npmrc', import.meta.url), 'utf8').trim(), 'engine-strict=true');
});

test('README labels current Node.js and Electron prerelease channels correctly', () => {
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes('Node.js 27 and Electron 46 remain prerelease lines'));
});

test('the remote dependency audit reads Node.js from the canonical toolchain standards', () => {
  const packageAudit = fs.readFileSync(new URL('../src/github-package-audit.mjs', import.meta.url), 'utf8');
  assert.match(packageAudit, /config\/toolchain-standards\.json/);
  assert.match(packageAudit, /EXPECTED_NODE_VERSION = TOOLCHAIN_STANDARDS\.toolchains\.node\.version/);
  assert.doesNotMatch(packageAudit, /EXPECTED_NODE_VERSION = ['"]26\.14\.0['"]/);
});

test('contributor guidance records the latest stable Brightdesk toolchain baselines', () => {
  const agents = fs.readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8');
  for (const baseline of ['Node.js 26.14.0 LTS', 'Rust 1.100.1', 'Electron 45.6.1', 'electron-builder 26.18.1', 'PowerShell 7.7.0 (stable)']) {
    assert.ok(agents.includes(baseline), baseline);
  }
  assert.ok(agents.includes('Alpha, Beta, Release Candidate, Nightly'));
});

test('no repository workflow requires a self-hosted or personal-device runner', () => {
  const workflowDirectory = new URL('../.github/workflows/', import.meta.url);
  const workflowFiles = fs.readdirSync(workflowDirectory)
    .filter(name => /\.ya?ml$/i.test(name));
  assert.ok(workflowFiles.length > 0);
  assert.ok(!workflowFiles.includes('github-cli-auth-smoke.yml'));
  for (const name of workflowFiles) {
    const source = fs.readFileSync(new URL(name, workflowDirectory), 'utf8');
    assert.doesNotMatch(source, /runs-on:\s*\[?\s*self-hosted/i, name);
  }
});

test('the optional auth-check command remains local and read-only', () => {
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  assert.ok(readme.includes('brightdesk-dev auth-check'));
  assert.ok(readme.includes('Run it locally from a terminal with an authenticated GitHub CLI session'));
});


test('quality checks run before merge without duplicate post-merge runner usage', () => {
  assert.match(workflow, /on:\\s*\\n\\s+pull_request:/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /^\\s+push:/m);
  assert.match(workflow, /concurrency:\\s*\\n\\s+group:/);
  assert.match(workflow, /cancel-in-progress:\\s*true/);
});

test('egui experiment checks run before merge and cancel superseded PR runs', () => {
  const experimentWorkflow = fs.readFileSync(new URL('../.github/workflows/egui-experiment.yml', import.meta.url), 'utf8');
  assert.match(experimentWorkflow, /pull_request:/);
  assert.match(experimentWorkflow, /workflow_dispatch:/);
  assert.doesNotMatch(experimentWorkflow, /^\\s+push:/m);
  assert.match(experimentWorkflow, /concurrency:\\s*\\n\\s+group:/);
  assert.match(experimentWorkflow, /cancel-in-progress:\\s*true/);
});
