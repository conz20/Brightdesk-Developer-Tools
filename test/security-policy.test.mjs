import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const agents = fs.readFileSync(new URL('../AGENTS.md', import.meta.url), 'utf8');
const security = fs.readFileSync(new URL('../SECURITY.md', import.meta.url), 'utf8');
const codeowners = fs.readFileSync(new URL('../.github/CODEOWNERS', import.meta.url), 'utf8');

test('contributor guidance uses the current approved stable toolchain pins', () => {
  assert.match(agents, /Node\.js 26\.14\.0 LTS/);
  assert.match(agents, /Rust 1\.100\.1/);
  assert.match(agents, /Electron 45\.6\.1/);
  assert.match(agents, /electron-builder 26\.18\.1/);
  assert.match(agents, /Python 3\.15\.2/);
  assert.match(agents, /PowerShell 7\.7\.0/);
  assert.match(agents, /CMake 4\.5\.1/);
  assert.doesNotMatch(agents, /Node\.js 24\.22\.2/);
});

test('contributor guidance preserves the exact ten-product portfolio boundary', () => {
  for (const product of ['Pages', 'Sheets', 'Decks', 'Notes', 'Database', 'Forms', 'Lists', 'Planner', 'To Do', 'Workspace']) {
    assert.ok(agents.includes(product), product + ' must remain in the approved product scope');
  }
  assert.match(agents, /exactly ten products/);
  assert.match(agents, /Brightdesk-AI is private engineering tooling/);
});

test('security policy explains that private vulnerability reporting must be enabled in GitHub', () => {
  assert.match(security, /only when private vulnerability reporting is visible and enabled/i);
  assert.match(security, /A SECURITY\.md file does not enable that GitHub setting/);
});

test('security policy separates application path guards from GitHub credential permissions', () => {
  assert.match(security, /application guard, not a GitHub file-level permission boundary/i);
  assert.match(security, /actual scopes and repository permissions have been verified/i);
});

test('security policy prohibits untrusted PR execution and unintended customer-data uploads', () => {
  assert.match(security, /Never run untrusted PR code as part of review/);
  assert.match(security, /customer-content uploads/);
  assert.match(security, /paid runners/);
});

test('CODEOWNERS is explicit that GitHub branch rules enforce review requirements', () => {
  assert.match(codeowners, /^\* @conz20$/m);
  assert.match(codeowners, /does not enforce branch protection/i);
  assert.match(codeowners, /matching GitHub branch rule/i);
});
