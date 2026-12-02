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

test('quality workflow pins the current stable Node.js LTS runtime', () => {
  assert.match(workflow, /name: Set up Node\.js 26\.13\.1/);
  assert.match(workflow, /node-version:\s*26\.13\.1/);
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
