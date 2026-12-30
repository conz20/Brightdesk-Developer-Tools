import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));
const cliPath = path.join(repositoryRoot, 'bin', 'brightdesk-dev.mjs');

test('CLI help documents the native GUI launch command', () => {
  const result = spawnSync(process.execPath, [cliPath, '--help'], {
    cwd: repositoryRoot,
    encoding: 'utf8'
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /brightdesk-dev gui \[--release\]/);
});

test('GUI command rejects unknown options without starting Cargo', () => {
  const result = spawnSync(process.execPath, [cliPath, 'gui', '--unknown'], {
    cwd: repositoryRoot,
    encoding: 'utf8'
  });

  assert.equal(result.status, 2);
  assert.match(result.stderr, /Use gui with only the optional --release flag/);
});
