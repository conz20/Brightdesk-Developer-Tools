import test from 'node:test';
import assert from 'node:assert/strict';
import { refreshDashboardHistory } from '../src/dashboard-refresh.mjs';

const headSha = 'a'.repeat(40);

function queue(overrides = {}) {
  return {
    complete: true,
    repositories: [
      {
        repository: 'conz20/Brightdesk-Pages',
        complete: true,
        pullRequests: []
      }
    ],
    pullRequests: [
      {
        repository: 'conz20/Brightdesk-Pages',
        number: 9,
        url: 'https://github.com/conz20/Brightdesk-Pages/pull/9',
        headSha,
        draft: false,
        author: 'conz20',
        updatedAt: '2026-11-12T00:00:00Z'
      }
    ],
    ...overrides
  };
}

function completeEvidence(overrides = {}) {
  return {
    headSha,
    draft: false,
    mergeable: true,
    checks: [{ name: 'quality', status: 'completed', conclusion: 'success' }],
    reviews: [{
      reviewer: 'reviewer-a',
      state: 'APPROVED',
      commitId: headSha,
      submittedAt: '2026-11-12T00:00:00Z'
    }],
    approvalRequirementSatisfied: true,
    unresolvedConversations: 0,
    securityFindings: [],
    ...overrides
  };
}

function setup({ result = queue(), evidence = completeEvidence(), saveError = null } = {}) {
  const inspections = [];
  const saved = [];
  const queueClient = {
    listPortfolioOpenPullRequests: async () => result
  };
  const inspectPullRequest = async pullRequest => {
    inspections.push(pullRequest);
    return typeof evidence === 'function' ? evidence(pullRequest) : evidence;
  };
  const historyStore = {
    save: async record => {
      if (saveError) throw saveError;
      saved.push(record);
      return { changed: true, path: '.brightdesk/dashboard-history/conz20/Brightdesk-Pages/pull-9.json' };
    }
  };
  return { queueClient, inspectPullRequest, historyStore, inspections, saved };
}

test('persists a fully inspected current-head status as a minimal GitHub history record', async () => {
  const dependencies = setup();
  const result = await refreshDashboardHistory({
    ...dependencies,
    now: () => new Date('2026-11-12T05:00:00.000Z')
  });

  assert.equal(result.complete, true);
  assert.equal(result.persisted, 1);
  assert.equal(result.items[0].status, 'ready-for-owner-review');
  assert.equal(dependencies.saved.length, 1);
  assert.deepEqual(dependencies.saved[0], {
    repository: 'conz20/Brightdesk-Pages',
    pullRequestNumber: 9,
    pullRequestUrl: 'https://github.com/conz20/Brightdesk-Pages/pull/9',
    headSha,
    observedAt: '2026-11-12T05:00:00.000Z',
    status: 'ready-for-owner-review',
    checkSummary: { total: 1, passed: 1, pending: 0, blocked: 0 },
    reviewSummary: { currentApprovals: 1, staleApprovals: 0, currentChangesRequested: 0, currentComments: 0 },
    unresolvedConversations: 0,
    unresolvedHighSeverityFindings: 0
  });
});

test('does not persist anything when the portfolio inventory is incomplete', async () => {
  const dependencies = setup({ result: queue({ complete: false }) });
  const result = await refreshDashboardHistory(dependencies);

  assert.equal(result.complete, false);
  assert.equal(result.persisted, 0);
  assert.equal(dependencies.inspections.length, 0);
  assert.equal(dependencies.saved.length, 0);
});

test('does not persist a PR when required evidence is incomplete', async () => {
  const dependencies = setup({ evidence: completeEvidence({ securityFindings: null }) });
  const result = await refreshDashboardHistory(dependencies);

  assert.equal(result.complete, false);
  assert.equal(result.persisted, 0);
  assert.equal(result.items[0].status, 'not-inspected');
  assert.equal(dependencies.saved.length, 0);
});

test('does not persist drafts or conflicted pull requests with partial evidence', async () => {
  const draftDependencies = setup({ evidence: completeEvidence({ draft: true, checks: null, reviews: null }) });
  const draftResult = await refreshDashboardHistory(draftDependencies);
  assert.equal(draftResult.items[0].status, 'draft');
  assert.equal(draftDependencies.saved.length, 0);

  const conflictDependencies = setup({ evidence: completeEvidence({ mergeable: false, checks: null, reviews: null }) });
  const conflictResult = await refreshDashboardHistory(conflictDependencies);
  assert.equal(conflictResult.items[0].status, 'conflicted');
  assert.equal(conflictDependencies.saved.length, 0);
});

test('does not persist evidence for a different head than the queue observed', async () => {
  const dependencies = setup({ evidence: completeEvidence({ headSha: 'b'.repeat(40) }) });
  const result = await refreshDashboardHistory(dependencies);

  assert.equal(result.complete, false);
  assert.equal(result.items[0].status, 'not-inspected');
  assert.equal(result.items[0].reason, 'head-changed-during-refresh');
  assert.equal(dependencies.saved.length, 0);
});

test('continues after one pull-request inspection failure without inventing a record', async () => {
  const source = queue();
  source.pullRequests.push({
    repository: 'conz20/Brightdesk-Notes',
    number: 3,
    url: 'https://github.com/conz20/Brightdesk-Notes/pull/3',
    headSha: 'c'.repeat(40),
    draft: false,
    author: 'conz20',
    updatedAt: '2026-11-12T00:00:00Z'
  });
  source.repositories.push({
    repository: 'conz20/Brightdesk-Notes',
    complete: true,
    pullRequests: [source.pullRequests[1]]
  });
  const dependencies = setup({
    result: source,
    evidence: pullRequest => {
      if (pullRequest.repository.endsWith('Brightdesk-Notes')) throw new Error('private API detail');
      return completeEvidence();
    }
  });
  const result = await refreshDashboardHistory(dependencies);

  assert.equal(result.complete, false);
  assert.equal(result.persisted, 1);
  assert.equal(dependencies.saved.length, 1);
  assert.equal(result.items[1].status, 'not-inspected');
  assert.equal(result.items[1].reason, 'inspection-failed');
  assert.equal(JSON.stringify(result).includes('private API detail'), false);
});

test('continues sequential GitHub history writes after one file conflict', async () => {
  const source = queue();
  source.pullRequests.push({
    repository: 'conz20/Brightdesk-Notes',
    number: 3,
    url: 'https://github.com/conz20/Brightdesk-Notes/pull/3',
    headSha: 'c'.repeat(40),
    draft: false,
    author: 'conz20',
    updatedAt: '2026-11-12T00:00:00Z'
  });
  source.repositories.push({ repository: 'conz20/Brightdesk-Notes', complete: true, pullRequests: [source.pullRequests[1]] });
  const writes = [];
  let first = true;
  const dependencies = setup({ result: source, evidence: pullRequest => completeEvidence({ headSha: pullRequest.headSha }) });
  dependencies.historyStore.save = async record => {
    writes.push(record.repository);
    if (first) {
      first = false;
      throw new Error('conflict');
    }
    return { changed: true };
  };
  const result = await refreshDashboardHistory(dependencies);

  assert.equal(result.complete, false);
  assert.equal(result.persisted, 1);
  assert.deepEqual(writes, ['conz20/Brightdesk-Pages', 'conz20/Brightdesk-Notes']);
});

test('rejects invalid dependencies and invalid observation times', async () => {
  await assert.rejects(() => refreshDashboardHistory({}), /queueClient/);
  const dependencies = setup();
  await assert.rejects(() => refreshDashboardHistory({
    ...dependencies,
    now: () => new Date(Number.NaN)
  }), /valid UTC observation time/);
});


test('stops making further GitHub calls when inspection reaches the shared rate limit', async () => {
  const source = queue();
  const second = {
    repository: 'conz20/Brightdesk-Notes',
    number: 3,
    url: 'https://github.com/conz20/Brightdesk-Notes/pull/3',
    headSha: 'c'.repeat(40),
    draft: false,
    author: 'conz20',
    updatedAt: '2026-11-12T00:00:00Z'
  };
  source.pullRequests.push(second);
  source.repositories.push({ repository: second.repository, complete: true, pullRequests: [second] });
  const calls = [];
  const result = await refreshDashboardHistory({
    queueClient: { listPortfolioOpenPullRequests: async () => source },
    inspectPullRequest: async pullRequest => {
      calls.push(pullRequest.repository);
      throw Object.assign(new Error('private API detail'), {
        kind: 'rate-limited',
        status: 403,
        retryAt: 1_800_000_060
      });
    },
    historyStore: { save: async () => { throw new Error('must not write'); } }
  });

  assert.equal(result.complete, false);
  assert.equal(calls.length, 1);
  assert.equal(result.items[0].reason, 'rate-limited');
  assert.equal(result.items[0].retryAt, 1_800_000_060);
  assert.equal(result.items[1].reason, 'rate-limited');
  assert.equal(result.items[1].retryAt, 1_800_000_060);
  assert.equal(JSON.stringify(result).includes('private API detail'), false);
});

test('stops inspecting additional PRs if GitHub history writes reach the rate limit', async () => {
  const source = queue();
  const second = {
    repository: 'conz20/Brightdesk-Notes',
    number: 3,
    url: 'https://github.com/conz20/Brightdesk-Notes/pull/3',
    headSha: 'c'.repeat(40),
    draft: false,
    author: 'conz20',
    updatedAt: '2026-11-12T00:00:00Z'
  };
  source.pullRequests.push(second);
  source.repositories.push({ repository: second.repository, complete: true, pullRequests: [second] });
  const inspections = [];
  const writes = [];
  const result = await refreshDashboardHistory({
    queueClient: { listPortfolioOpenPullRequests: async () => source },
    inspectPullRequest: async pullRequest => {
      inspections.push(pullRequest.repository);
      return completeEvidence({ headSha: pullRequest.headSha });
    },
    historyStore: {
      save: async record => {
        writes.push(record.repository);
        throw Object.assign(new Error('private write detail'), {
          kind: 'rate-limited',
          status: 403,
          retryAt: 1_800_000_030
        });
      }
    }
  });

  assert.equal(result.complete, false);
  assert.deepEqual(inspections, ['conz20/Brightdesk-Pages']);
  assert.deepEqual(writes, ['conz20/Brightdesk-Pages']);
  assert.equal(result.items[0].reason, 'rate-limited');
  assert.equal(result.items[0].retryAt, 1_800_000_030);
  assert.equal(result.items[1].reason, 'rate-limited');
  assert.equal(result.items[1].retryAt, 1_800_000_030);
  assert.equal(JSON.stringify(result).includes('private write detail'), false);
});


test('returns retry time when the portfolio queue is stopped by GitHub rate limiting', async () => {
  const source = queue({ complete: false });
  source.repositories[0].complete = false;
  source.repositories[0].error = {
    kind: 'rate-limited',
    status: 403,
    retryAt: 1_800_000_060
  };
  const dependencies = setup({ result: source });
  const result = await refreshDashboardHistory(dependencies);

  assert.equal(result.complete, false);
  assert.equal(result.reason, 'rate-limited');
  assert.equal(result.retryAt, 1_800_000_060);
  assert.equal(dependencies.inspections.length, 0);
  assert.equal(dependencies.saved.length, 0);
});
