import test from 'node:test';
import assert from 'node:assert/strict';
import { rankPullRequests, findRelatedPullRequestGroups } from '../src/pull-request-priority.mjs';

const sha = 'a'.repeat(40);
function item(overrides = {}) {
  const value = {
    repository: 'conz20/Brightdesk-Pages',
    number: 1,
    url: 'https://github.com/conz20/Brightdesk-Pages/pull/1',
    author: 'conz20',
    headSha: sha,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-30T00:00:00Z',
    draft: false,
    classification: {
      status: 'reviewable',
      reasons: [],
      reviewSummary: { currentApprovals: 0, staleApprovals: 0, currentChangesRequested: 0 },
      unresolvedConversations: 0,
      unresolvedHighSeverityFindings: 0
    },
    ...overrides
  };
  value.url = 'https://github.com/' + value.repository + '/pull/' + value.number;
  return value;
}

test('ranks ready-for-owner-review ahead of reviewable and drafts', () => {
  const ranked = rankPullRequests([
    item({ number: 1, classification: { status: 'draft', reasons: [] }, draft: true }),
    item({ number: 2, classification: { status: 'reviewable', reasons: [] } }),
    item({ number: 3, classification: { status: 'ready-for-owner-review', reasons: [] } })
  ], { now: new Date('2026-12-02T00:00:00Z') });

  assert.deepEqual(ranked.map(x => x.number), [3, 2, 1]);
  assert.equal(ranked[0].priority, 'owner-review');
  assert.equal(ranked[2].priority, 'deferred');
});

test('raises unresolved high-severity security findings and old active PRs', () => {
  const ranked = rankPullRequests([
    item({ number: 1, updatedAt: '2026-12-01T00:00:00Z', classification: { status: 'needs-work', reasons: [], unresolvedHighSeverityFindings: 0 } }),
    item({ number: 2, createdAt: '2026-09-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z', classification: { status: 'needs-work', reasons: [], unresolvedHighSeverityFindings: 2 } })
  ], { now: new Date('2026-12-02T00:00:00Z') });

  assert.equal(ranked[0].number, 2);
  assert.ok(ranked[0].reasons.includes('unresolved-high-severity-security-findings'));
  assert.ok(ranked[0].reasons.includes('stale-open-pr'));
});

test('never upgrades incomplete or unknown classifications to ready', () => {
  const ranked = rankPullRequests([
    item({ classification: { status: 'not-inspected', reasons: ['checks-not-loaded'] } }),
    item({ classification: { status: 'ready-for-owner-review', reasons: [] } })
  ], { now: new Date('2026-12-02T00:00:00Z') });

  assert.equal(ranked[0].status, 'ready-for-owner-review');
  assert.equal(ranked[1].status, 'not-inspected');
  assert.equal(ranked[1].priority, 'inspect');
});

test('estimates effort only when complete change-size evidence is supplied', () => {
  const ranked = rankPullRequests([
    item({ changedFiles: 2, additions: 20, deletions: 5 }),
    item({ number: 3, changedFilePaths: ['src/a.mjs', 'src/b.mjs'], additions: 20, deletions: 5 }),
    item({ number: 2 })
  ], { now: new Date('2026-12-02T00:00:00Z') });

  assert.equal(ranked.find(x => x.number === 1).effort, 'easy');
  assert.equal(ranked.find(x => x.number === 2).effort, 'unknown');
  assert.equal(ranked.find(x => x.number === 3).effort, 'easy');
});

test('groups PRs only on explicit shared issue IDs or meaningful shared files', () => {
  const groups = findRelatedPullRequestGroups([
    item({ number: 1, linkedIssues: ['conz20/Brightdesk-Pages#42'], changedFiles: ['src/editor.mjs'] }),
    item({ number: 2, linkedIssues: ['conz20/Brightdesk-Pages#42'], changedFiles: ['src/editor.mjs'] }),
    item({ number: 3, linkedIssues: [], changedFiles: ['package-lock.json'] }),
    item({ number: 4, linkedIssues: [], changedFiles: ['package-lock.json'] })
  ]);

  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].pullRequests.map(x => x.number), [1, 2]);
  assert.ok(groups[0].reasons.includes('shared-issue'));
  assert.ok(groups[0].reasons.includes('shared-files'));
});

test('rejects malformed pull-request records and invalid observation time', () => {
  assert.throws(() => rankPullRequests([{ number: 0 }]), /invalid pull-request/);
  assert.throws(() => rankPullRequests([item()], { now: new Date('invalid') }), /valid observation time/);
});

test('ranks a live complete queue without writing history', async () => {
  const queueItem = {
    repository: 'conz20/Brightdesk-Pages',
    number: 8,
    url: 'https://github.com/conz20/Brightdesk-Pages/pull/8',
    author: 'conz20',
    headSha: sha,
    createdAt: '2026-11-30T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    draft: false
  };
  let inspections = 0;
  const secondQueueItem = { ...queueItem, number: 9, url: 'https://github.com/conz20/Brightdesk-Pages/pull/9' };
  const { rankPortfolioPullRequests } = await import('../src/pull-request-priority.mjs');
  const result = await rankPortfolioPullRequests({
    queueClient: { listPortfolioOpenPullRequests: async () => ({ complete: true, pullRequests: [queueItem, secondQueueItem] }) },
    inspectPullRequest: async () => {
      inspections += 1;
      return {
        headSha: sha, draft: false, mergeable: true,
        checks: [{ name: 'quality', status: 'completed', conclusion: 'success' }],
        reviews: [{ reviewer: 'reviewer', state: 'APPROVED', commitId: sha, submittedAt: '2026-12-01T00:00:00Z' }],
        approvalRequirementSatisfied: true, unresolvedConversations: 0, securityFindings: [],
        changedFiles: 2, additions: 20, deletions: 5, linkedIssues: ['conz20/Brightdesk-Engine#21']
      };
    },
    now: () => new Date('2026-12-02T00:00:00Z')
  });

  assert.equal(result.complete, true);
  assert.equal(result.inspected, 2);
  assert.equal(result.ranked[0].status, 'ready-for-owner-review');
  assert.equal(result.ranked[0].effort, 'easy');
  assert.equal(inspections, 2);
  assert.equal(result.relatedGroups.length, 1);
  assert.ok(result.relatedGroups[0].reasons.includes('shared-issue'));
});

test('uses dashboard changed-file detail for effort estimates and related grouping', async () => {
  const queueItems = [1, 2].map(number => ({
    repository: 'conz20/Brightdesk-Pages',
    number,
    url: 'https://github.com/conz20/Brightdesk-Pages/pull/' + number,
    author: 'conz20',
    headSha: sha,
    createdAt: '2026-11-30T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    draft: false
  }));
  const { rankPortfolioPullRequests } = await import('../src/pull-request-priority.mjs');
  const result = await rankPortfolioPullRequests({
    queueClient: { listPortfolioOpenPullRequests: async () => ({ complete: true, pullRequests: queueItems }) },
    includeDetails: true,
    inspectPullRequest: async () => ({
      headSha: sha,
      draft: false,
      mergeable: true,
      checks: [{ name: 'quality', status: 'completed', conclusion: 'success' }],
      reviews: [{ reviewer: 'reviewer', state: 'APPROVED', commitId: sha, submittedAt: '2026-12-01T00:00:00Z' }],
      approvalRequirementSatisfied: true,
      unresolvedConversations: 0,
      securityFindings: [],
      displayDetails: {
        title: 'Local-only review title',
        body: '',
        changedFiles: [{ filename: 'src/editor.mjs', status: 'modified', additions: 20, deletions: 5 }],
        changedFilesCount: 1,
        totalAdditions: 20,
        totalDeletions: 5
      }
    }),
    now: () => new Date('2026-12-02T00:00:00Z')
  });

  assert.equal(result.ranked.length, 2);
  assert.ok(result.ranked.every(item => item.effort === 'easy'));
  assert.equal(result.relatedGroups.length, 1);
  assert.deepEqual(result.relatedGroups[0].pullRequests.map(item => item.number), [1, 2]);
  assert.deepEqual(result.relatedGroups[0].reasons, ['shared-files']);
  assert.equal(Object.hasOwn(result.ranked[0], 'details'), true);
});

test('keeps uninspected PRs visible after a rate limit without pretending they passed', async () => {
  const queueItems = [1, 2].map(number => ({
    repository: 'conz20/Brightdesk-Pages', number,
    url: 'https://github.com/conz20/Brightdesk-Pages/pull/' + number,
    author: 'conz20', headSha: sha,
    createdAt: '2026-11-30T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', draft: false
  }));
  const { rankPortfolioPullRequests } = await import('../src/pull-request-priority.mjs');
  let calls = 0;
  const result = await rankPortfolioPullRequests({
    queueClient: { listPortfolioOpenPullRequests: async () => ({ complete: true, pullRequests: queueItems }) },
    inspectPullRequest: async () => {
      calls += 1;
      const error = new Error('limited');
      error.kind = 'rate-limited';
      throw error;
    },
    now: () => new Date('2026-12-02T00:00:00Z')
  });

  assert.equal(result.complete, false);
  assert.equal(result.reason, 'rate-limited');
  assert.equal(result.ranked.length, 2);
  assert.ok(result.ranked.every(item => item.status === 'not-inspected'));
  assert.equal(calls, 1);
});


test('keeps known PRs visible but uninspected when the portfolio queue is incomplete', async () => {
  const queueItem = {
    repository: 'conz20/Brightdesk-Pages',
    number: 18,
    url: 'https://github.com/conz20/Brightdesk-Pages/pull/18',
    author: 'conz20',
    headSha: sha,
    createdAt: '2026-11-30T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    draft: false
  };
  const { rankPortfolioPullRequests } = await import('../src/pull-request-priority.mjs');
  let inspections = 0;
  const result = await rankPortfolioPullRequests({
    queueClient: {
      listPortfolioOpenPullRequests: async () => ({
        complete: false,
        repositories: [{
          repository: 'conz20/Brightdesk-Database',
          complete: false,
          pullRequests: [],
          error: { kind: 'not-found-or-inaccessible' }
        }],
        pullRequests: [queueItem]
      })
    },
    inspectPullRequest: async () => {
      inspections += 1;
      return {};
    },
    now: () => new Date('2026-12-02T00:00:00Z')
  });

  assert.equal(result.complete, false);
  assert.equal(result.reason, 'portfolio-incomplete');
  assert.equal(result.inspected, 0);
  assert.equal(result.ranked.length, 1);
  assert.equal(result.ranked[0].number, 18);
  assert.equal(result.ranked[0].status, 'not-inspected');
  assert.equal(result.ranked[0].priority, 'inspect');
  assert.deepEqual(result.unavailableRepositories, [{
    repository: 'conz20/Brightdesk-Database',
    reason: 'not-found-or-inaccessible'
  }]);
  assert.equal(inspections, 0);
});


test('passes the explicit dashboard detail option and includes repository summaries', async () => {
  const queueItem = {
    repository: 'conz20/Brightdesk-Pages',
    number: 81,
    url: 'https://github.com/conz20/Brightdesk-Pages/pull/81',
    author: 'conz20',
    headSha: sha,
    createdAt: '2026-11-30T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    draft: false
  };
  let receivedOptions = null;
  const details = { title: 'Local-only title', body: 'Description' };
  const { rankPortfolioPullRequests } = await import('../src/pull-request-priority.mjs');
  const result = await rankPortfolioPullRequests({
    queueClient: {
      listPortfolioOpenPullRequests: async () => ({
        complete: true,
        repositories: [
          { repository: 'conz20/Brightdesk-Pages', complete: true, pullRequests: [queueItem] },
          { repository: 'conz20/Brightdesk-Sheets', complete: true, pullRequests: [] }
        ],
        pullRequests: [queueItem]
      })
    },
    includeDetails: true,
    inspectPullRequest: async (_pullRequest, options) => {
      receivedOptions = options;
      return {
        headSha: sha,
        draft: false,
        mergeable: true,
        checks: [],
        reviews: [],
        approvalRequirementSatisfied: true,
        unresolvedConversations: 0,
        securityFindings: [],
        displayDetails: details
      };
    },
    now: () => new Date('2026-12-02T00:00:00Z')
  });

  assert.deepEqual(receivedOptions, { includeDetails: true });
  assert.deepEqual(result.ranked[0].details, details);
  assert.deepEqual(result.repositories, [
    { repository: 'conz20/Brightdesk-Pages', complete: true, pullRequestCount: 1 },
    { repository: 'conz20/Brightdesk-Sheets', complete: true, pullRequestCount: 0 }
  ]);
});


test('does not carry PR text into ordinary ranking when details are not explicitly requested', async () => {
  const queueItem = {
    repository: 'conz20/Brightdesk-Pages',
    number: 82,
    url: 'https://github.com/conz20/Brightdesk-Pages/pull/82',
    author: 'conz20',
    headSha: sha,
    createdAt: '2026-11-30T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    draft: false
  };
  const { rankPortfolioPullRequests } = await import('../src/pull-request-priority.mjs');
  let receivedOptions = null;
  const result = await rankPortfolioPullRequests({
    queueClient: {
      listPortfolioOpenPullRequests: async () => ({
        complete: true,
        repositories: [{ repository: 'conz20/Brightdesk-Pages', complete: true, pullRequests: [queueItem] }],
        pullRequests: [queueItem]
      })
    },
    inspectPullRequest: async (_pullRequest, options) => {
      receivedOptions = options;
      return {
        headSha: sha,
        draft: false,
        mergeable: true,
        checks: [],
        reviews: [],
        approvalRequirementSatisfied: true,
        unresolvedConversations: 0,
        securityFindings: [],
        displayDetails: { title: 'must stay local-only', body: 'must not be present in rank output' }
      };
    },
    now: () => new Date('2026-12-02T00:00:00Z')
  });

  assert.deepEqual(receivedOptions, { includeDetails: false });
  assert.equal(Object.hasOwn(result.ranked[0], 'details'), false);
});
