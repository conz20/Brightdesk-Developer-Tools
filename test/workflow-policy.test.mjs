import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const workflow = fs.readFileSync(new URL('../.github/workflows/quality.yml', import.meta.url), 'utf8');

test('quality workflow uses the approved private macOS ARM64 runner labels', () => {
  const match = workflow.match(/^\s*runs-on:\s*\[([^\]]+)\]\s*$/m);
  assert.ok(match, 'quality workflow must declare an explicit runner label list');
  const labels = match[1].split(',').map(label => label.trim());
  for (const required of ['self-hosted', 'macOS', 'ARM64']) {
    assert.ok(labels.includes(required), `runner must include the ${required} label`);
  }
  assert.doesNotMatch(workflow, /ubuntu-latest|windows-latest|macos-latest/);
});

test('private self-hosted quality job runs only for the repository owner', () => {
  const job = workflow.split('jobs:\\n')[1];
  assert.ok(job, 'quality job definition must exist');
  assert.match(job, /if:\\s*github\\.actor\\s*==\\s*github\\.repository_owner/);
});

test('quality workflow keeps repository permissions read-only', () => {
  assert.match(workflow, /permissions:\s*\n\s+contents:\s*read/);
});
