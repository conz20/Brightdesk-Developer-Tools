import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('no GitHub CLI authentication workflow depends on a self-hosted Mac runner', () => {
  const workflowPath = new URL('../.github/workflows/github-cli-auth-smoke.yml', import.meta.url);
  assert.equal(fs.existsSync(workflowPath), false);
  const workflowDirectory = new URL('../.github/workflows/', import.meta.url);
  const files = fs.readdirSync(workflowDirectory).filter(name => /\.ya?ml$/i.test(name));
  for (const name of files) {
    const source = fs.readFileSync(new URL(name, workflowDirectory), 'utf8');
    assert.doesNotMatch(source, /runs-on:\s*\[?\s*self-hosted/i, name);
  }
});

test('GitHub CLI auth-check remains an optional local read-only command', () => {
  const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const cli = fs.readFileSync(new URL('../bin/brightdesk-dev.mjs', import.meta.url), 'utf8');
  assert.ok(readme.includes('brightdesk-dev auth-check'));
  assert.ok(readme.includes('Run it locally from a terminal with an authenticated GitHub CLI session'));
  assert.ok(cli.includes('auth-check'));
});
