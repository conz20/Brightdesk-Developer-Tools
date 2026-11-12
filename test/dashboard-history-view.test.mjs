import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDashboardHistoryView } from '../src/dashboard-history-view.mjs';

const queueItem = (repository, number, sha) => ({
  repository,
  number,
  url: 'https://github.com/' + repository + '/pull/' + number,
  headSha: sha,
  draft: false,
  author: 'conz20',
  updatedAt: '2026-11-12T00:00:00Z'
});

function snapshot(overrides = {}) {
  return {
    schemaVersion: 1,
    repository: 'conz20/Brightdesk-Pages',
    pullRequestNumber: 9,
    pullRequestUrl: 'https://github.com/conz20/Brightdesk-Pages/pull/9',
    headSha: 'a'.repeat(40),
    observedAt: '2026-11-12T05:00:00.000Z',
    status: 'ready-for-owner-review',
    checks: { total: 2, passed: 2, pending: 0, blocked: 0 },
    reviews: { currentApprovals: 1, staleApprovals: 0, currentChangesRequested: 0, currentComments: 0 },
    unresolvedConversations: 0,
    unresolvedHighSeverityFindings: 0,
    ...overrides
  };
}

function queue(items, complete = true) {
  return {
    complete,
    repositories: items.map(item => ({
      repository: item.repository,
      complete: true,
      pullRequests: [item]
    })),
    pullRequests: items
  };
}

test('loads only the latest minimal GitHub history summary for each open PR', async () => {
  const items = [
    queueItem('conz20/Brightdesk-Pages', 9, 'a'.repeat(40)),
    queueItem('conz20/Brightdesk-Notes', 4, 'b'.repeat(40))
  ];
  const calls = [];
  const view = await loadDashboardHistoryView({
    queueClient: { listPortfolioOpenPullRequests: async () => queue(items) },
    historyStore: {
      load: async input => {
        calls.push(input);
        if (input.repository.endsWith('Brightdesk-Notes')) return null;
        return {
          schemaVersion: 1,
          repository: 'conz20/Brightdesk-Pages',
          pullRequestNumber: 9,
          snapshots: [
            snapshot(),
            snapshot({
              observedAt: '2026-11-12T05:05:00.000Z',
              status: 'needs-work',
              checks: { total: 2, passed: 1, pending: 0, blocked: 1 }
            })
          ]
        };
      }
    }
  });

  assert.equal(view.complete, true);
  assert.equal(view.checked, 2);
  assert.deepEqual(view.items[0], {
    repository: 'conz20/Brightdesk-Pages',
    pullRequestNumber: 9,
    pullRequestUrl: 'https://github.com/conz20/Brightdesk-Pages/pull/9',
    historyStatus: 'loaded',
    snapshotCount: 2,
    latest: {
      observedAt: '2026-11-12T05:05:00.000Z',
      headSha: 'a'.repeat(40),
      status: 'needs-work',
      checks: { total: 2, passed: 1, pending: 0, blocked: 1 },
      reviews: { currentApprovals: 1, staleApprovals: 0, currentChangesRequested: 0, currentComments: 0 },
      unresolvedConversations: 0,
      unresolvedHighSeverityFindings: 0
    }
  });
  assert.deepEqual(view.items[1], {
    repository: 'conz20/Brightdesk-Notes',
    pullRequestNumber: 4,
    pullRequestUrl: 'https://github.com/conz20/Brightdesk-Notes/pull/4',
    historyStatus: 'not-recorded',
    snapshotCount: 0,
    latest: null
  });
  assert.deepEqual(calls, [
    { repository: 'conz20/Brightdesk-Pages', pullRequestNumber: 9 },
    { repository: 'conz20/Brightdesk-Notes', pullRequestNumber: 4 }
  ]);
  assert.equal(JSON.stringify(view).includes('title'), false);
});

test('does not request any history when the portfolio open-PR queue is incomplete', async () => {
  const item = queueItem('conz20/Brightdesk-Pages', 9, 'a'.repeat(40));
  let reads = 0;
  const view = await loadDashboardHistoryView({
    queueClient: { listPortfolioOpenPullRequests: async () => queue([item], false) },
    historyStore: { load: async () => { reads += 1; return null; } }
  });

  assert.equal(view.complete, false);
  assert.equal(view.reason, 'portfolio-incomplete');
  assert.equal(view.items.length, 0);
  assert.equal(reads, 0);
});

test('rejects malformed queue items before calling GitHub history storage', async () => {
  let reads = 0;
  const view = await loadDashboardHistoryView({
    queueClient: {
      listPortfolioOpenPullRequests: async () => queue([{
        ...queueItem('conz20/Brightdesk-Pages', 9, 'a'.repeat(40)),
        url: 'https://example.com/private'
      }])
    },
    historyStore: { load: async () => { reads += 1; return null; } }
  });

  assert.equal(view.complete, false);
  assert.equal(view.reason, 'portfolio-invalid');
  assert.equal(reads, 0);
});

test('stops history reads at a GitHub rate limit and reports a safe retry time', async () => {
  const items = [
    queueItem('conz20/Brightdesk-Pages', 9, 'a'.repeat(40)),
    queueItem('conz20/Brightdesk-Notes', 4, 'b'.repeat(40)),
    queueItem('conz20/Brightdesk-Decks', 2, 'c'.repeat(40))
  ];
  const calls = [];
  const view = await loadDashboardHistoryView({
    queueClient: { listPortfolioOpenPullRequests: async () => queue(items) },
    historyStore: {
      load: async input => {
        calls.push(input.repository);
        throw Object.assign(new Error('private API text'), {
          kind: 'rate-limited',
          retryAt: 1_800_000_060
        });
      }
    }
  });

  assert.equal(view.complete, false);
  assert.equal(view.checked, 1);
  assert.equal(view.reason, 'rate-limited');
  assert.equal(view.retryAt, 1_800_000_060);
  assert.equal(view.items[0].historyStatus, 'rate-limited');
  assert.equal(view.items[1].historyStatus, 'rate-limited');
  assert.equal(view.items[2].historyStatus, 'rate-limited');
  assert.deepEqual(calls, ['conz20/Brightdesk-Pages']);
  assert.equal(JSON.stringify(view).includes('private API text'), false);
});

test('reports unavailable history without exposing remote error details and continues', async () => {
  const items = [
    queueItem('conz20/Brightdesk-Pages', 9, 'a'.repeat(40)),
    queueItem('conz20/Brightdesk-Notes', 4, 'b'.repeat(40))
  ];
  const view = await loadDashboardHistoryView({
    queueClient: { listPortfolioOpenPullRequests: async () => queue(items) },
    historyStore: {
      load: async input => {
        if (input.repository.endsWith('Brightdesk-Pages')) throw new Error('private API response');
        return null;
      }
    }
  });

  assert.equal(view.complete, false);
  assert.equal(view.items[0].historyStatus, 'unavailable');
  assert.equal(view.items[1].historyStatus, 'not-recorded');
  assert.equal(JSON.stringify(view).includes('private API response'), false);
});

test('rejects an invalid history store dependency', async () => {
  await assert.rejects(() => loadDashboardHistoryView({
    queueClient: { listPortfolioOpenPullRequests: async () => queue([]) }
  }), /historyStore.load/);
});
