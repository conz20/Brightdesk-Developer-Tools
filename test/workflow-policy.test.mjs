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
  assert.match(workflow, /actions\/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1/);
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

test('repository runtime files and lock metadata match the approved Node.js pin', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
  assert.equal(manifest.engines.node, '26.14.0');
  assert.equal(lock.packages[''].engines.node, '26.14.0');
  assert.equal(fs.readFileSync(new URL('../.nvmrc', import.meta.url), 'utf8').trim(), '26.14.0');
  assert.equal(fs.readFileSync(new URL('../.node-version', import.meta.url), 'utf8').trim(), '26.14.0');
  assert.equal(fs.readFileSync(new URL('../.npmrc', import.meta.url), 'utf8').trim(), 'engine-strict=true');
});

test('contributor guidance records the latest stable Brightdesk toolchain baselines', () => {
  const agents = fs.readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8');
  for (const baseline of ['Node.js 26.14.0 LTS', 'Rust 1.100.1', 'Electron 45.5.0', 'electron-builder 26.18.1']) {
    assert.ok(agents.includes(baseline), baseline);
  }
  assert.ok(agents.includes('Alpha, Beta, Release Candidate, Nightly'));
});
