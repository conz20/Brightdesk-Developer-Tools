import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const cliPath = fileURLToPath(new URL('../bin/brightdesk-dev.mjs', import.meta.url));
const source = fs.readFileSync(cliPath, 'utf8');

test('CLI advertises the live read-only toolchain audit', () => {
  const output = execFileSync(process.execPath, [cliPath, '--help'], {
    encoding: 'utf8',
    timeout: 5000
  });
  assert.match(output, /brightdesk-dev toolchains \[--json\] \[--markdown\]/);
  assert.match(output, /GitHub API GET requests only/);
});

test('toolchains CLI loads the canonical standards and the live read-only client', () => {
  assert.match(source, /createGitHubToolchainAuditClient/);
  assert.match(source, /formatGitHubToolchainAuditMarkdown/);
  assert.match(source, /config\/toolchain-standards\.json/);
  assert.match(source, /createGitHubRateLimitAwareRunner/);
  assert.match(source, /args\[0\] === 'toolchains'/);
  assert.match(source, /loadBrightdeskRepositoryAllowlist\(\)/);
});

test('toolchains CLI rejects unknown options before any remote request', () => {
  const result = spawnSync(process.execPath, [cliPath.pathname, 'toolchains', '--unsafe'], {
    encoding: 'utf8',
    timeout: 5000
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Use toolchains with either --json or --markdown/);
});
