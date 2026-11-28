import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBrightdeskDashboardHistoryStore,
  loadBrightdeskRepositoryAllowlist
} from '../src/brightdesk-dashboard-history.mjs';
import {
  DASHBOARD_HISTORY_BRANCH,
  DASHBOARD_HISTORY_STORAGE_REPOSITORY
} from '../src/github-contents-adapter.mjs';

function fakeRunner(steps) {
  const calls = [];
  return {
    calls,
    run: async args => {
      calls.push(args);
      const step = steps.shift();
      if (!step) throw new Error('Unexpected GitHub CLI call.');
      if (step.error) throw step.error;
      return { stdout: step.stdout ?? '' };
    }
  };
}

function branchResponse() {
  return { stdout: JSON.stringify({ ref: 'refs/heads/' + DASHBOARD_HISTORY_BRANCH }) };
}

function historyInput(overrides = {}) {
  return {
    repository: 'conz20/Brightdesk-Pages',
    pullRequestNumber: 9,
    pullRequestUrl: 'https://github.com/conz20/Brightdesk-Pages/pull/9',
    headSha: 'a'.repeat(40),
    observedAt: '2026-11-12T04:00:00.000Z',
    status: 'reviewable',
    checkSummary: { total: 2, passed: 2, pending: 0, blocked: 0 },
    reviewSummary: { currentApprovals: 0, staleApprovals: 0, currentChangesRequested: 0, currentComments: 1 },
    unresolvedConversations: 0,
    unresolvedHighSeverityFindings: 0,
    ...overrides
  };
}

test('loads the checked-in owner-approved Brightdesk portfolio allowlist', () => {
  const inventory = loadBrightdeskRepositoryAllowlist();
  assert.equal(inventory.owner, 'conz20');
  assert.equal(inventory.repositories.length, 28);
  assert.equal(inventory.repositories.filter(item => item.visibility === 'public').length, 13);
  assert.equal(inventory.repositories.filter(item => item.visibility === 'private').length, 15);
  assert.equal(inventory.repositories.some(item => item.fullName === 'conz20/Brightdesk-Developer-Tools' && item.visibility === 'private'), true);
  assert.equal(inventory.repositories.filter(item => item.role === 'application').length, 10);
});

test('wires the checked-in allowlist, GitHub contents adapter and history store together', async () => {
  const bodySha = 'b'.repeat(40);
  const { run, calls } = fakeRunner([
    branchResponse(),
    { error: Object.assign(new Error('missing history file'), { status: 404 }) },
    branchResponse(),
    { stdout: JSON.stringify({ content: { sha: bodySha } }) }
  ]);
  const store = createBrightdeskDashboardHistoryStore({ run });
  const result = await store.save(historyInput());

  assert.equal(result.changed, true);
  assert.equal(result.repository, DASHBOARD_HISTORY_STORAGE_REPOSITORY);
  assert.equal(result.branch, DASHBOARD_HISTORY_BRANCH);
  assert.equal(result.path, '.brightdesk/dashboard-history/conz20/Brightdesk-Pages/pull-9.json');
  assert.equal(result.sha, bodySha);
  assert.equal(calls.length, 4);
  assert.ok(calls.every(args => args[0] === 'api'));
  assert.ok(calls.every(args => args.some(value => value.includes('repos/' + DASHBOARD_HISTORY_STORAGE_REPOSITORY))));
  assert.ok(calls[3].includes('PUT'));
});

test('rejects a repository outside the checked-in allowlist without contacting GitHub', async () => {
  const { run, calls } = fakeRunner([]);
  const store = createBrightdeskDashboardHistoryStore({ run });
  await assert.rejects(() => store.save(historyInput({
    repository: 'someone/else',
    pullRequestUrl: 'https://github.com/someone/else/pull/9'
  })), /allowlist/);
  assert.equal(calls.length, 0);
});

test('does not create data or treat a missing history branch as a missing file', async () => {
  const { run, calls } = fakeRunner([
    { error: Object.assign(new Error('missing branch'), { status: 404 }) }
  ]);
  const store = createBrightdeskDashboardHistoryStore({ run });
  await assert.rejects(() => store.save(historyInput()), /history branch does not exist/);
  assert.equal(calls.length, 1);
});
