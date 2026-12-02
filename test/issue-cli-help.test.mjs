import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cliPath = fileURLToPath(new URL('../bin/brightdesk-dev.mjs', import.meta.url));

test('help output keeps issue and authentication guidance on separate lines', () => {
  const result = spawnSync(process.execPath, [cliPath, '--help'], {
    encoding: 'utf8',
    timeout: 10_000,
    windowsHide: true
  });

  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr);
  const lines = result.stdout.split(/\r?\n/);
  assert.ok(lines.includes(
    'The issues command reads open issue metadata from the approved repository allowlist using GET requests only. Use --rank for deterministic priorities or --duplicates for human-review suggestions.'
  ));
  assert.ok(lines.includes(
    'Use auth-check to verify the signed-in GitHub identity and read access to every approved repository. It performs GET requests only and never displays credentials.'
  ));
});
