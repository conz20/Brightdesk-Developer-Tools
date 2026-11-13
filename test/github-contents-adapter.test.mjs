import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGitHubContentsAdapter,
  DASHBOARD_HISTORY_BRANCH,
  DASHBOARD_HISTORY_STORAGE_REPOSITORY
} from '../src/github-contents-adapter.mjs';

const allowlist = [
  'conz20/Brightdesk-Developer-Tools',
  'conz20/Brightdesk-Pages'
];
const historyPath = '.brightdesk/dashboard-history/conz20/Brightdesk-Pages/pull-12.json';

function fakeRunner(steps) {
  const calls = [];
  return {
    calls,
    run: async args => {
      calls.push(args);
      const step = steps.shift();
      if (!step) throw new Error('Unexpected GitHub CLI call.');
      if (step.error) throw step.error;
      return { stdout: step.stdout ?? '', stderr: '' };
    }
  };
}

function adapter(run) {
  return createGitHubContentsAdapter({ allowlistedRepositories: allowlist, run });
}

test('rejects foreign-owner repositories in the history allowlist before any GitHub call', async () => {
  const { run, calls } = fakeRunner([]);
  assert.throws(() => createGitHubContentsAdapter({
    allowlistedRepositories: [
      'conz20/Brightdesk-Developer-Tools',
      'other-owner/Brightdesk-Pages'
    ],
    run
  }), /owned by conz20/i);
  assert.equal(calls.length, 0);
});

test('reads and decodes an allowlisted history file from the dedicated branch', async () => {
  const json = '{"schemaVersion":1}';
  const { run, calls } = fakeRunner([
    { stdout: JSON.stringify({ ref: 'refs/heads/dashboard-history' }) },
    { stdout: JSON.stringify({
      type: 'file',
      encoding: 'base64',
      content: Buffer.from(json, 'utf8').toString('base64'),
      sha: 'a'.repeat(40)
    }) }
  ]);

  const result = await adapter(run).readFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: DASHBOARD_HISTORY_BRANCH,
    path: historyPath
  });

  assert.deepEqual(result, { content: json, sha: 'a'.repeat(40) });
  assert.equal(calls.length, 2);
  assert.ok(calls[0].some(arg => arg.includes('git/ref/heads/dashboard-history')));
  assert.ok(calls[1].some(arg => arg.includes('contents/.brightdesk/dashboard-history/')));
});

test('returns null for a missing history file only after confirming the history branch exists', async () => {
  const { run, calls } = fakeRunner([
    { stdout: JSON.stringify({ ref: 'refs/heads/dashboard-history' }) },
    { error: Object.assign(new Error('not found'), { status: 404 }) }
  ]);

  const result = await adapter(run).readFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: DASHBOARD_HISTORY_BRANCH,
    path: historyPath
  });

  assert.equal(result, null);
  assert.equal(calls.length, 2);
});

test('does not confuse a missing history branch with a missing history file', async () => {
  const { run, calls } = fakeRunner([
    { error: Object.assign(new Error('not found'), { status: 404 }) }
  ]);

  await assert.rejects(() => adapter(run).readFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: DASHBOARD_HISTORY_BRANCH,
    path: historyPath
  }), /history branch does not exist/);
  assert.equal(calls.length, 1);
});

test('rejects a malformed base64 GitHub contents response', async () => {
  const { run } = fakeRunner([
    { stdout: JSON.stringify({ ref: 'refs/heads/dashboard-history' }) },
    { stdout: JSON.stringify({ encoding: 'base64', content: 'not base64!', sha: 'a'.repeat(40) }) }
  ]);

  await assert.rejects(() => adapter(run).readFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: DASHBOARD_HISTORY_BRANCH,
    path: historyPath
  }), /base64/);
});

test('rejects invalid UTF-8 in stored history content instead of replacing bytes', async () => {
  const malformedUtf8 = Buffer.from([0x7b, 0x22, 0x61, 0x22, 0x3a, 0x22, 0xc3, 0x28, 0x22, 0x7d]);
  const { run } = fakeRunner([
    { stdout: JSON.stringify({ ref: 'refs/heads/dashboard-history' }) },
    { stdout: JSON.stringify({
      type: 'file',
      encoding: 'base64',
      content: malformedUtf8.toString('base64'),
      sha: 'c'.repeat(40)
    }) }
  ]);

  await assert.rejects(() => adapter(run).readFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: DASHBOARD_HISTORY_BRANCH,
    path: historyPath
  }), /valid UTF-8/i);
});

test('rejects oversized stored history content before returning it to the history parser', async () => {
  const oversized = Buffer.alloc(256 * 1024 + 1, 0x61);
  const { run, calls } = fakeRunner([
    { stdout: JSON.stringify({ ref: 'refs/heads/dashboard-history' }) },
    { stdout: JSON.stringify({
      type: 'file',
      encoding: 'base64',
      content: oversized.toString('base64'),
      sha: 'b'.repeat(40)
    }) }
  ]);

  await assert.rejects(() => adapter(run).readFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: DASHBOARD_HISTORY_BRANCH,
    path: historyPath
  }), /no larger than 256 KiB/i);
  assert.equal(calls.length, 2);
});

test('creates a history file on the dedicated branch with UTF-8 content encoded as base64', async () => {
  const body = '{"schemaVersion":1}';
  const { run, calls } = fakeRunner([
    { stdout: JSON.stringify({ ref: 'refs/heads/dashboard-history' }) },
    { stdout: JSON.stringify({ content: { sha: 'b'.repeat(40) } }) }
  ]);

  const result = await adapter(run).writeFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: DASHBOARD_HISTORY_BRANCH,
    path: historyPath,
    sha: null,
    content: body,
    message: 'chore: save dashboard history'
  });

  assert.deepEqual(result, { sha: 'b'.repeat(40) });
  const put = calls[1];
  assert.ok(put.includes('--method'));
  assert.ok(put.includes('PUT'));
  assert.ok(put.includes('branch=dashboard-history'));
  assert.ok(put.includes('message=chore: save dashboard history'));
  assert.ok(put.includes('content=' + Buffer.from(body, 'utf8').toString('base64')));
  assert.equal(put.some(arg => arg.startsWith('sha=')), false);
});

test('updates an existing history file with the exact current blob SHA', async () => {
  const currentSha = 'c'.repeat(40);
  const { run, calls } = fakeRunner([
    { stdout: JSON.stringify({ ref: 'refs/heads/dashboard-history' }) },
    { stdout: JSON.stringify({ content: { sha: 'd'.repeat(40) } }) }
  ]);

  await adapter(run).writeFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: DASHBOARD_HISTORY_BRANCH,
    path: historyPath,
    sha: currentSha,
    content: '{"schemaVersion":1}',
    message: 'chore: update dashboard history'
  });

  assert.ok(calls[1].includes('sha=' + currentSha));
});

test('does not retry or hide a GitHub write conflict', async () => {
  const { run, calls } = fakeRunner([
    { stdout: JSON.stringify({ ref: 'refs/heads/dashboard-history' }) },
    { error: Object.assign(new Error('conflict'), { status: 409 }) }
  ]);

  await assert.rejects(() => adapter(run).writeFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: DASHBOARD_HISTORY_BRANCH,
    path: historyPath,
    sha: 'e'.repeat(40),
    content: '{}',
    message: 'chore: update dashboard history'
  }), /conflict/);
  assert.equal(calls.length, 2);
});

test('refuses another repository, branch or non-history path before calling GitHub', async () => {
  const { run, calls } = fakeRunner([]);

  await assert.rejects(() => adapter(run).readFile({
    repository: 'conz20/Brightdesk-Pages',
    branch: DASHBOARD_HISTORY_BRANCH,
    path: historyPath
  }), /storage repository/);

  await assert.rejects(() => adapter(run).readFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: 'main',
    path: historyPath
  }), /history branch/);

  await assert.rejects(() => adapter(run).writeFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: DASHBOARD_HISTORY_BRANCH,
    path: '.github/workflows/quality.yml',
    sha: null,
    content: '{}',
    message: 'not allowed'
  }), /dashboard history path/);

  assert.equal(calls.length, 0);
});

test('refuses a history path for a repository outside the owner-approved allowlist', async () => {
  const { run, calls } = fakeRunner([]);

  await assert.rejects(() => adapter(run).readFile({
    repository: DASHBOARD_HISTORY_STORAGE_REPOSITORY,
    branch: DASHBOARD_HISTORY_BRANCH,
    path: '.brightdesk/dashboard-history/someone/else/pull-1.json'
  }), /allowlist/);

  assert.equal(calls.length, 0);
});
