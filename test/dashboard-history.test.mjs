import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendDashboardHistory,
  createDashboardHistoryRecord,
  createGitHubDashboardHistoryStore,
  DASHBOARD_HISTORY_BRANCH,
  dashboardHistoryPath,
  serializeDashboardHistory
} from '../src/dashboard-history.mjs';

const allowlist = ['conz20/Brightdesk-Developer-Tools', 'conz20/Brightdesk-Pages'];

function input(overrides = {}) {
  return {
    repository: 'conz20/Brightdesk-Developer-Tools',
    allowlistedRepositories: allowlist,
    pullRequestNumber: 7,
    pullRequestUrl: 'https://github.com/conz20/Brightdesk-Developer-Tools/pull/7',
    headSha: 'a'.repeat(40),
    observedAt: '2026-11-12T02:30:00.000Z',
    status: 'ready-for-owner-review',
    checkSummary: { total: 3, passed: 3, pending: 0, blocked: 0 },
    reviewSummary: { currentApprovals: 1, staleApprovals: 0, currentChangesRequested: 0, currentComments: 0 },
    unresolvedConversations: 0,
    unresolvedHighSeverityFindings: 0,
    ...overrides
  };
}

test('stores only the approved minimal dashboard metadata', () => {
  const record = createDashboardHistoryRecord(input({
    title: 'must not be stored',
    description: 'must not be stored',
    comments: ['must not be stored'],
    diff: 'must not be stored',
    token: 'must not be stored'
  }));
  assert.deepEqual(Object.keys(record), [
    'schemaVersion', 'repository', 'pullRequestNumber', 'pullRequestUrl', 'headSha',
    'observedAt', 'status', 'checks', 'reviews', 'unresolvedConversations',
    'unresolvedHighSeverityFindings'
  ]);
  assert.equal(JSON.stringify(record).includes('must not be stored'), false);
});

test('rejects repositories outside the explicit allowlist', () => {
  assert.throws(
    () => createDashboardHistoryRecord(input({ repository: 'someone/else' })),
    /not in the approved repository allowlist/
  );
});

test('rejects unsafe or incomplete pull-request identifiers', () => {
  assert.throws(() => createDashboardHistoryRecord(input({ pullRequestNumber: 0 })), /pullRequestNumber/);
  assert.throws(() => createDashboardHistoryRecord(input({ headSha: 'not-a-commit' })), /headSha/);
  assert.throws(() => createDashboardHistoryRecord(input({ pullRequestUrl: 'https://example.com/pr/7' })), /pullRequestUrl/);
});

test('rejects unsupported statuses and malformed count summaries', () => {
  assert.throws(() => createDashboardHistoryRecord(input({ status: 'safe-to-merge' })), /status/);
  assert.throws(() => createDashboardHistoryRecord(input({
    checkSummary: { total: 2, passed: 3, pending: 0, blocked: 0 }
  })), /checkSummary/);
});

test('rejects timestamps that are not canonical UTC timestamps', () => {
  assert.throws(() => createDashboardHistoryRecord(input({ observedAt: 'tomorrow' })), /observedAt/);
  assert.throws(() => createDashboardHistoryRecord(input({ observedAt: '2026-11-12T12:00:00+10:00' })), /observedAt/);
});

test('uses a dedicated history branch path scoped to the repository and pull request', () => {
  const record = createDashboardHistoryRecord(input());
  assert.equal(
    dashboardHistoryPath(record, allowlist),
    '.brightdesk/dashboard-history/conz20/Brightdesk-Developer-Tools/pull-7.json'
  );
});

test('appends a meaningful state change and ignores an unchanged refresh timestamp', () => {
  const first = createDashboardHistoryRecord(input());
  const initial = { schemaVersion: 1, repository: first.repository, pullRequestNumber: first.pullRequestNumber, snapshots: [first] };
  const sameState = createDashboardHistoryRecord(input({ observedAt: '2026-11-12T02:35:00.000Z' }));
  const unchanged = appendDashboardHistory(initial, sameState);
  assert.equal(unchanged.changed, false);
  assert.equal(unchanged.history.snapshots.length, 1);

  const changed = createDashboardHistoryRecord(input({
    observedAt: '2026-11-12T02:40:00.000Z',
    status: 'needs-work',
    checkSummary: { total: 3, passed: 2, pending: 0, blocked: 1 }
  }));
  const appended = appendDashboardHistory(initial, changed);
  assert.equal(appended.changed, true);
  assert.equal(appended.history.snapshots.length, 2);
  assert.equal(appended.history.snapshots[1].status, 'needs-work');
});

test('retains only the newest records when the configured history limit is reached', () => {
  const first = createDashboardHistoryRecord(input());
  const initial = { schemaVersion: 1, repository: first.repository, pullRequestNumber: first.pullRequestNumber, snapshots: [first] };
  let history = initial;
  for (let index = 1; index <= 4; index += 1) {
    const record = createDashboardHistoryRecord(input({
      observedAt: `2026-11-12T02:3${index}:00.000Z`,
      status: index % 2 === 0 ? 'needs-work' : 'reviewable',
      checkSummary: { total: 3, passed: 2, pending: 0, blocked: 1 }
    }));
    history = appendDashboardHistory(history, record, { limit: 3 }).history;
  }
  assert.equal(history.snapshots.length, 3);
  assert.equal(history.snapshots[0].observedAt, '2026-11-12T02:32:00.000Z');
});

test('serializes history as stable readable JSON with a final newline', () => {
  const record = createDashboardHistoryRecord(input());
  const history = { schemaVersion: 1, repository: record.repository, pullRequestNumber: record.pullRequestNumber, snapshots: [record] };
  const serialized = serializeDashboardHistory(history);
  assert.equal(serialized.endsWith('\n'), true);
  assert.deepEqual(JSON.parse(serialized), history);
});

test('rejects history from a different repository or pull request', () => {
  const record = createDashboardHistoryRecord(input());
  const other = createDashboardHistoryRecord(input({ pullRequestNumber: 8, pullRequestUrl: 'https://github.com/conz20/Brightdesk-Developer-Tools/pull/8' }));
  const history = { schemaVersion: 1, repository: record.repository, pullRequestNumber: record.pullRequestNumber, snapshots: [record] };
  assert.throws(() => appendDashboardHistory(history, other), /does not match/);
});


test('history paths reject repositories outside the approved allowlist', () => {
  const record = createDashboardHistoryRecord(input());
  assert.throws(() => dashboardHistoryPath(record, ['conz20/Brightdesk-Pages']), /allowlist/);
});

test('GitHub history store writes only to the private storage repository and history branch', async () => {
  const writes = [];
  const store = createGitHubDashboardHistoryStore({
    allowlistedRepositories: allowlist,
    readFile: async () => null,
    writeFile: async value => {
      writes.push(value);
      return { sha: 'saved-blob-sha' };
    }
  });

  const result = await store.save(input());
  assert.equal(result.changed, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].repository, 'conz20/Brightdesk-Developer-Tools');
  assert.equal(writes[0].branch, DASHBOARD_HISTORY_BRANCH);
  assert.equal(writes[0].path, '.brightdesk/dashboard-history/conz20/Brightdesk-Developer-Tools/pull-7.json');
  assert.equal(writes[0].sha, null);
  assert.deepEqual(JSON.parse(writes[0].content).snapshots.length, 1);
});

test('GitHub history store does not create commits for unchanged refreshes', async () => {
  const firstRecord = createDashboardHistoryRecord(input());
  let stored = {
    schemaVersion: 1,
    repository: firstRecord.repository,
    pullRequestNumber: firstRecord.pullRequestNumber,
    snapshots: [firstRecord]
  };
  const writes = [];
  const store = createGitHubDashboardHistoryStore({
    allowlistedRepositories: allowlist,
    readFile: async () => ({ content: JSON.stringify(stored), sha: 'current-blob-sha' }),
    writeFile: async value => {
      writes.push(value);
      stored = JSON.parse(value.content);
      return { sha: 'next-blob-sha' };
    }
  });

  const result = await store.save(input({ observedAt: '2026-11-12T02:35:00.000Z' }));
  assert.equal(result.changed, false);
  assert.equal(writes.length, 0);
});

test('GitHub history store appends changed states using the previous GitHub blob SHA', async () => {
  const firstRecord = createDashboardHistoryRecord(input());
  let stored = {
    schemaVersion: 1,
    repository: firstRecord.repository,
    pullRequestNumber: firstRecord.pullRequestNumber,
    snapshots: [firstRecord]
  };
  const writes = [];
  const store = createGitHubDashboardHistoryStore({
    allowlistedRepositories: allowlist,
    readFile: async () => ({ content: JSON.stringify(stored), sha: 'previous-blob-sha' }),
    writeFile: async value => {
      writes.push(value);
      stored = JSON.parse(value.content);
      return { sha: 'updated-blob-sha' };
    }
  });

  const result = await store.save(input({
    observedAt: '2026-11-12T02:40:00.000Z',
    status: 'needs-work',
    checkSummary: { total: 3, passed: 2, pending: 0, blocked: 1 }
  }));
  assert.equal(result.changed, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].sha, 'previous-blob-sha');
  assert.equal(JSON.parse(writes[0].content).snapshots.length, 2);
});

test('GitHub history store refuses a different storage repository', () => {
  assert.throws(() => createGitHubDashboardHistoryStore({
    storageRepository: 'someone/else',
    allowlistedRepositories: allowlist,
    readFile: async () => null,
    writeFile: async () => ({ sha: 'unused' })
  }), /storage repository/);
});

test('GitHub history store refuses incomplete file reads and malformed history', async () => {
  const store = createGitHubDashboardHistoryStore({
    allowlistedRepositories: allowlist,
    readFile: async () => ({ content: '{bad json', sha: 'blob-sha' }),
    writeFile: async () => {
      throw new Error('must not write corrupt history');
    }
  });
  await assert.rejects(() => store.save(input()), /valid JSON/);
});


test('rejects unsafe repository path segments even when the allowlist contains them', () => {
  assert.throws(() => createDashboardHistoryRecord(input({
    repository: 'conz20/..',
    pullRequestUrl: 'https://github.com/conz20/../pull/7',
    allowlistedRepositories: ['conz20/..']
  })), /repository/);
});

test('rejects changed history states that reuse the previous observation timestamp', () => {
  const first = createDashboardHistoryRecord(input());
  const history = { schemaVersion: 1, repository: first.repository, pullRequestNumber: first.pullRequestNumber, snapshots: [first] };
  const changed = createDashboardHistoryRecord(input({
    observedAt: first.observedAt,
    status: 'needs-work',
    checkSummary: { total: 3, passed: 2, pending: 0, blocked: 1 }
  }));
  assert.throws(() => appendDashboardHistory(history, changed), /later than the latest/);
});

test('rejects malformed historical snapshots instead of serializing them', () => {
  const record = createDashboardHistoryRecord(input());
  const history = {
    schemaVersion: 1,
    repository: record.repository,
    pullRequestNumber: record.pullRequestNumber,
    snapshots: [{ ...record, status: 'safe-to-merge' }]
  };
  assert.throws(() => serializeDashboardHistory(history), /status/);
});

test('rejects history documents that exceed the maximum retention bound', () => {
  const record = createDashboardHistoryRecord(input());
  const history = {
    schemaVersion: 1,
    repository: record.repository,
    pullRequestNumber: record.pullRequestNumber,
    snapshots: Array.from({ length: 101 }, (_, index) => ({
      ...record,
      observedAt: new Date(Date.parse(record.observedAt) + index * 1000).toISOString()
    }))
  };
  assert.throws(() => serializeDashboardHistory(history), /between 1 and 100/);
});

test('does not allow the history adapter to be created with an empty allowlist', () => {
  assert.throws(() => createGitHubDashboardHistoryStore({
    allowlistedRepositories: [],
    readFile: async () => null,
    writeFile: async () => ({ sha: 'unused' })
  }), /allowlist/);
});


test('loads and validates shared dashboard history from the private GitHub store', async () => {
  const record = createDashboardHistoryRecord(input());
  const stored = {
    schemaVersion: 1,
    repository: record.repository,
    pullRequestNumber: record.pullRequestNumber,
    snapshots: [record]
  };
  const reads = [];
  const store = createGitHubDashboardHistoryStore({
    allowlistedRepositories: allowlist,
    readFile: async location => {
      reads.push(location);
      return { content: JSON.stringify(stored), sha: 'history-blob-sha' };
    },
    writeFile: async () => {
      throw new Error('load must not write');
    }
  });

  const result = await store.load({ repository: record.repository, pullRequestNumber: record.pullRequestNumber });
  assert.deepEqual(result, stored);
  assert.equal(reads.length, 1);
  assert.equal(reads[0].repository, 'conz20/Brightdesk-Developer-Tools');
  assert.equal(reads[0].branch, DASHBOARD_HISTORY_BRANCH);
  assert.equal(reads[0].path, '.brightdesk/dashboard-history/conz20/Brightdesk-Developer-Tools/pull-7.json');
});

test('returns null when no GitHub dashboard history exists for the requested PR', async () => {
  const store = createGitHubDashboardHistoryStore({
    allowlistedRepositories: allowlist,
    readFile: async () => null,
    writeFile: async () => { throw new Error('load must not write'); }
  });
  const result = await store.load({ repository: 'conz20/Brightdesk-Pages', pullRequestNumber: 9 });
  assert.equal(result, null);
});

test('refuses to load history for repositories outside the current allowlist', async () => {
  let reads = 0;
  const store = createGitHubDashboardHistoryStore({
    allowlistedRepositories: allowlist,
    readFile: async () => { reads += 1; return null; },
    writeFile: async () => ({ sha: 'unused' })
  });
  await assert.rejects(
    () => store.load({ repository: 'someone/else', pullRequestNumber: 1 }),
    /allowlist/
  );
  assert.equal(reads, 0);
});

test('rejects malformed or mismatched GitHub history when loading', async () => {
  const record = createDashboardHistoryRecord(input());
  const malformedStore = createGitHubDashboardHistoryStore({
    allowlistedRepositories: allowlist,
    readFile: async () => ({ content: '{bad json', sha: 'history-blob-sha' }),
    writeFile: async () => { throw new Error('load must not write'); }
  });
  await assert.rejects(
    () => malformedStore.load({ repository: record.repository, pullRequestNumber: record.pullRequestNumber }),
    /valid JSON/
  );

  const mismatchedStore = createGitHubDashboardHistoryStore({
    allowlistedRepositories: allowlist,
    readFile: async () => ({
      content: JSON.stringify({
        schemaVersion: 1,
        repository: 'conz20/Brightdesk-Pages',
        pullRequestNumber: 2,
        snapshots: [record]
      }),
      sha: 'history-blob-sha'
    }),
    writeFile: async () => { throw new Error('load must not write'); }
  });
  await assert.rejects(
    () => mismatchedStore.load({ repository: record.repository, pullRequestNumber: record.pullRequestNumber }),
    /does not match/
  );
});
