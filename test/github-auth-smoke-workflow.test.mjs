import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workflow = await readFile(new URL('../.github/workflows/github-cli-auth-smoke.yml', import.meta.url), 'utf8');

test('GitHub CLI smoke workflow is restricted to owner-triggered private macOS runs', () => {
  assert.match(workflow, /if:\\s*github\\.actor\\s*==\\s*github\\.repository_owner/);
  assert.match(workflow, /runs-on:\\s*\\[self-hosted,\\s*macOS,\\s*ARM64\\]/);
  assert.match(workflow, /permissions:\\s*\\n\\s+contents:\\s*read/);
  assert.doesNotMatch(workflow, /ubuntu-latest|windows-latest|macos-latest/);
});

test('GitHub CLI smoke workflow only reads approved authentication metadata', () => {
  assert.match(workflow, /node bin\\/brightdesk-dev\\.mjs auth-check --json/);
  assert.match(workflow, /workflow_dispatch/);
  assert.doesNotMatch(workflow, /secrets\\.|GH_TOKEN|GITHUB_TOKEN|--method POST|--method PATCH|--method DELETE/);
});
