import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const workflow = await readFile(new URL('../.github/workflows/github-cli-auth-smoke.yml', import.meta.url), 'utf8');

test('GitHub CLI smoke workflow is restricted to owner-triggered private macOS runs', () => {
  assert.ok(workflow.includes('if: github.actor == github.repository_owner'));
  assert.ok(workflow.includes('runs-on: [self-hosted, macOS, ARM64]'));
  assert.ok(workflow.includes('contents: read'));
  assert.ok(!workflow.includes('ubuntu-latest'));
  assert.ok(!workflow.includes('windows-latest'));
  assert.ok(!workflow.includes('macos-latest'));
});

test('GitHub CLI smoke workflow only reads approved authentication metadata', () => {
  assert.ok(workflow.includes('node bin/brightdesk-dev.mjs auth-check --json'));
  assert.ok(workflow.includes('pull_request:'));
  assert.ok(workflow.includes('push:'));
  assert.ok(workflow.includes('feat/github-cli-auth-smoke-2026-11-14'));
  assert.ok(workflow.includes('workflow_dispatch:'));
  assert.doesNotMatch(workflow, /secrets\\.|GH_TOKEN|GITHUB_TOKEN|--method POST|--method PATCH|--method DELETE/);
});
