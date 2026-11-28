import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const workflow = fs.readFileSync(new URL('../.github/workflows/quality.yml', import.meta.url), 'utf8');

test('quality workflow uses a GitHub-hosted Linux runner with a bounded timeout', () => {
  assert.match(workflow, /^\s*runs-on:\s*ubuntu-slim\s*$/m);
  assert.match(workflow, /^\s*timeout-minutes:\s*10\s*$/m);
  assert.doesNotMatch(workflow, /self-hosted|macOS|ARM64|windows-latest|macos-latest/);
});

test('hosted quality job runs only for the repository owner', () => {
  const job = workflow.split('jobs:\n')[1];
  assert.ok(job, 'quality job definition must exist');
  assert.match(job, /if:\s*github\.actor\s*==\s*github\.repository_owner/);
});

test('quality workflow keeps repository permissions read-only', () => {
  assert.match(workflow, /permissions:\s*\n\s+contents:\s*read/);
});
