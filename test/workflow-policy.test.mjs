import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const workflow = fs.readFileSync(new URL('../.github/workflows/quality.yml', import.meta.url), 'utf8');

test('quality workflow runs on a GitHub-hosted Ubuntu runner', () => {
  assert.match(workflow, /^\\s*runs-on:\\s*ubuntu-latest\\s*$/m);
  assert.match(workflow, /timeout-minutes:\\s*15/);
  assert.doesNotMatch(workflow, /self-hosted|macOS|ARM64/);
});
test('quality workflow does not depend on the repository owner's computer', () => {
  assert.doesNotMatch(workflow, /github\\.actor\\s*==\\s*github\\.repository_owner/);
});
test('quality workflow keeps repository permissions read-only', () => {
  assert.match(workflow, /permissions:\s*\n\s+contents:\s*read/);
});
