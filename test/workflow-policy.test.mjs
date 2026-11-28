import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const workflow = fs.readFileSync(new URL('../.github/workflows/quality.yml', import.meta.url), 'utf8');

test('quality workflow uses a GitHub-hosted Ubuntu runner', () => {
  assert.match(workflow, /runs-on: ubuntu-latest/);
  assert.doesNotMatch(workflow, /self-hosted|windows-latest|macos-latest/);
});

test('quality job remains restricted to the repository owner', () => {
  const job = workflow.split('jobs:\n')[1];
  assert.ok(job, 'quality job definition must exist');
  assert.match(job, /if:\s*github\.actor\s*==\s*github\.repository_owner/);
});

test('quality workflow keeps repository permissions read-only', () => {
  assert.match(workflow, /permissions:\s*\n\s+contents:\s*read/);
});
