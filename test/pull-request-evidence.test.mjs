import test from 'node:test';
import assert from 'node:assert/strict';
import { createPullRequestEvidenceReader } from '../src/pull-request-evidence.mjs';

const sha = 'a'.repeat(40);
const queueItem = {
  repository: 'conz20/Brightdesk-Pages',
  number: 12,
  url: 'https://github.com/conz20/Brightdesk-Pages/pull/12',
  headSha: sha,
  draft: false,
  author: 'conz20',
  updatedAt: '2026-11-12T01:00:00Z'
};

function detail(overrides = {}) {
  return {
    number: 12,
    state: 'open',
    html_url: queueItem.url,
    draft: false,
    mergeable: true,
    head: { sha },
    base: { ref: 'main' },
    title: 'must not be copied to history',
    body: 'private PR body must not be copied to history',
    ...overrides
  };
}

function reviews() {
  return [{
    user: { login: 'reviewer-a' },
    state: 'APPROVED',
    commit_id: sha,
    submitted_at: '2026-11-12T00:30:00Z',
    body: 'private review body must not be returned'
  }];
}

function createClients(overrides = {}) {
  const calls = [];
  const defaults = {
    getPullRequest: async () => detail(),
    listReviews: async () => reviews(),
    listCheckRuns: async () => [{ name: 'quality', status: 'completed', conclusion: 'success' }],
    getCombinedStatus: async () => ({ state: 'success', statuses: [] }),
    listBranchRules: async () => [],
    getBranchProtection: async () => null,
    listCodeScanningAlerts: async () => [],
    listChangedFiles: async () => [],
    listReviewThreads: async () => ({
      repository: queueItem.repository,
      pullRequestNumber: queueItem.number,
      total: 0,
      unresolved: 0,
      resolved: 0,
      outdated: 0,
      complete: true
    })
  };
  const restClient = {};
  for (const [key, value] of Object.entries(defaults)) {
    restClient[key] = async (...args) => {
      calls.push(key);
      return (overrides[key] ?? value)(...args);
    };
  }
  const reviewThreadReader = {
    list: async (...args) => {
      calls.push('listReviewThreads');
      return (overrides.listReviewThreads ?? defaults.listReviewThreads)(...args);
    }
  };
  return { restClient, reviewThreadReader, calls };
}

test('builds a minimal complete evidence snapshot for the current pull-request head', async () => {
  const clients = createClients({
    listCodeScanningAlerts: async () => [{
      state: 'open',
      rule: { security_severity_level: 'high' },
      html_url: 'https://private.example/should-not-be-copied'
    }]
  });
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem);

  assert.equal(evidence.headSha, sha);
  assert.equal(evidence.draft, false);
  assert.equal(evidence.mergeable, true);
  assert.equal(evidence.approvalRequirementSatisfied, true);
  assert.equal(evidence.unresolvedConversations, 0);
  assert.deepEqual(evidence.checks, [{ name: 'quality', status: 'completed', conclusion: 'success' }]);
  assert.deepEqual(evidence.reviews, [{
    reviewer: 'reviewer-a',
    state: 'APPROVED',
    commitId: sha,
    submittedAt: '2026-11-12T00:30:00Z'
  }]);
  assert.deepEqual(evidence.securityFindings, [{ severity: 'high', state: 'open', resolved: false }]);
  assert.equal(Object.hasOwn(evidence, 'title'), false);
  assert.equal(JSON.stringify(evidence).includes('private PR body'), false);
  assert.equal(JSON.stringify(evidence).includes('private review body'), false);
  assert.equal(JSON.stringify(evidence).includes('should-not-be-copied'), false);
});

test('returns new detail head SHA without mixing evidence from the stale queue head', async () => {
  const clients = createClients({
    getPullRequest: async () => detail({ head: { sha: 'b'.repeat(40) } })
  });
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem);

  assert.equal(evidence.headSha, 'b'.repeat(40));
  assert.equal(evidence.status, undefined);
  assert.deepEqual(clients.calls, ['getPullRequest']);
});

test('does not request reviews or checks for draft pull requests', async () => {
  const clients = createClients({ getPullRequest: async () => detail({ draft: true }) });
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem);

  assert.equal(evidence.draft, true);
  assert.deepEqual(clients.calls, ['getPullRequest']);
});

test('does not request detailed evidence for a merge-conflicted pull request', async () => {
  const clients = createClients({ getPullRequest: async () => detail({ mergeable: false }) });
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem);

  assert.equal(evidence.mergeable, false);
  assert.deepEqual(clients.calls, ['getPullRequest']);
});

test('does not guess mergeability when GitHub has not calculated it', async () => {
  const clients = createClients({ getPullRequest: async () => detail({ mergeable: null }) });
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem);

  assert.equal(evidence.mergeable, null);
  assert.deepEqual(clients.calls, ['getPullRequest']);
});

test('requires approval evidence and fails closed for unsupported code-owner review rules', async () => {
  const clients = createClients({
    listBranchRules: async () => [{
      type: 'pull_request',
      parameters: {
        required_approving_review_count: 1,
        require_code_owner_review: true,
        require_last_push_approval: false,
        required_reviewers: []
      }
    }]
  });
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem);
  assert.equal(evidence.approvalRequirementSatisfied, null);
});

test('requires status contexts from active repository rules to be present and passing', async () => {
  const clients = createClients({
    listBranchRules: async () => [
      {
        type: 'pull_request',
        parameters: {
          required_approving_review_count: 1,
          require_code_owner_review: false,
          require_last_push_approval: false,
          required_reviewers: []
        }
      },
      {
        type: 'required_status_checks',
        parameters: { required_status_checks: [{ context: 'release-gate', integration_id: null }] }
      }
    ]
  });
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem);

  assert.equal(evidence.approvalRequirementSatisfied, true);
  assert.ok(evidence.checks.some(check => check.name === 'release-gate' && check.status === 'pending'));
});

test('fails closed when a required status context is restricted to an unverified GitHub App', async () => {
  const clients = createClients({
    listCheckRuns: async () => [{ name: 'release-gate', status: 'completed', conclusion: 'success' }],
    listBranchRules: async () => [{
      type: 'required_status_checks',
      parameters: {
        required_status_checks: [{ context: 'release-gate', integration_id: 12345 }]
      }
    }]
  });
  const reader = createPullRequestEvidenceReader(clients);

  await assert.rejects(
    () => reader.inspect(queueItem),
    /app-restricted required status-check source is not supported/
  );
});

test('fails closed when classic branch protection restricts a required status context to a GitHub App', async () => {
  const clients = createClients({
    listCheckRuns: async () => [{ name: 'release-gate', status: 'completed', conclusion: 'success' }],
    getBranchProtection: async () => ({
      required_pull_request_reviews: null,
      required_status_checks: {
        contexts: ['release-gate'],
        checks: [{ context: 'release-gate', app_id: 12345 }]
      }
    })
  });
  const reader = createPullRequestEvidenceReader(clients);

  await assert.rejects(
    () => reader.inspect(queueItem),
    /app-restricted required status-check source is not supported/
  );
});

test('uses classic branch protection approval counts when present', async () => {
  const clients = createClients({
    getBranchProtection: async () => ({
      required_pull_request_reviews: {
        required_approving_review_count: 2,
        require_code_owner_reviews: false,
        require_last_push_approval: false
      },
      required_status_checks: null
    })
  });
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem);

  assert.equal(evidence.approvalRequirementSatisfied, false);
});

test('fails closed when any required evidence source is incomplete', async () => {
  const clients = createClients({
    listReviewThreads: async () => ({ complete: false, unresolved: 0 }),
    listCodeScanningAlerts: async () => []
  });
  const reader = createPullRequestEvidenceReader(clients);
  await assert.rejects(() => reader.inspect(queueItem), /incomplete review-thread evidence/);
});

test('rejects invalid queue entries without contacting GitHub', async () => {
  const clients = createClients();
  const reader = createPullRequestEvidenceReader(clients);
  await assert.rejects(() => reader.inspect({ ...queueItem, url: 'https://example.com' }), /queue pull-request record/);
  assert.deepEqual(clients.calls, []);
});

test('rejects malformed review evidence instead of inventing approval state', async () => {
  const clients = createClients({ listReviews: async () => [{ state: 'APPROVED' }] });
  const reader = createPullRequestEvidenceReader(clients);
  await assert.rejects(() => reader.inspect(queueItem), /review evidence is incomplete/);
});


test('fails closed when classic protection does not explicitly allow any GitHub App', async () => {
  const clients = createClients({
    listCheckRuns: async () => [{ name: 'release-gate', status: 'completed', conclusion: 'success' }],
    getBranchProtection: async () => ({
      required_pull_request_reviews: null,
      required_status_checks: {
        contexts: ['release-gate'],
        checks: [{ context: 'release-gate' }]
      }
    })
  });
  const reader = createPullRequestEvidenceReader(clients);

  await assert.rejects(
    () => reader.inspect(queueItem),
    /classic required status-check source is not explicitly unrestricted/
  );
});

test('fails closed when legacy classic contexts have no explicit any-App source', async () => {
  const clients = createClients({
    listCheckRuns: async () => [{ name: 'release-gate', status: 'completed', conclusion: 'success' }],
    getBranchProtection: async () => ({
      required_pull_request_reviews: null,
      required_status_checks: {
        contexts: ['release-gate'],
        checks: []
      }
    })
  });
  const reader = createPullRequestEvidenceReader(clients);

  await assert.rejects(
    () => reader.inspect(queueItem),
    /classic required status-check source is not explicitly unrestricted/
  );
});

test('accepts classic required status checks explicitly configured for any GitHub App', async () => {
  const clients = createClients({
    listCheckRuns: async () => [{ name: 'release-gate', status: 'completed', conclusion: 'success' }],
    getBranchProtection: async () => ({
      required_pull_request_reviews: null,
      required_status_checks: {
        contexts: ['release-gate'],
        checks: [{ context: 'release-gate', app_id: -1 }]
      }
    })
  });
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem);

  assert.ok(evidence.checks.some(check =>
    check.name === 'release-gate' && check.status === 'completed' && check.conclusion === 'success'
  ));
});


test('rejects code-scanning findings with an unknown severity label', async () => {
  const clients = createClients({
    listCodeScanningAlerts: async () => [{
      state: 'open',
      rule: { security_severity_level: 'blocker' }
    }]
  });
  const reader = createPullRequestEvidenceReader(clients);

  await assert.rejects(
    () => reader.inspect(queueItem),
    /code-scanning evidence is incomplete/
  );
});


test('returns local-only PR detail data when explicitly requested for the dashboard', async () => {
  const clients = createClients({
    getPullRequest: async () => detail({
      title: '<script>alert(1)</script> feature title',
      body: '<img src=x onerror=alert(1)>',
      head: { sha, ref: 'feature/detail-view' },
      base: { ref: 'main' }
    }),
    listChangedFiles: async () => [{
      filename: 'src/<unsafe>.mjs',
      status: 'modified',
      additions: 12,
      deletions: 3,
      patch: 'private source patch must not be returned'
    }],
    listReviewThreads: async () => ({
      repository: queueItem.repository,
      pullRequestNumber: queueItem.number,
      total: 3,
      unresolved: 2,
      resolved: 1,
      outdated: 1,
      complete: true
    })
  });
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem, { includeDetails: true });

  assert.deepEqual(evidence.displayDetails, {
    title: '<script>alert(1)</script> feature title',
    titleTruncated: false,
    body: '<img src=x onerror=alert(1)>',
    bodyTruncated: false,
    headBranch: 'feature/detail-view',
    baseBranch: 'main',
    mergeable: true,
    evidenceInspected: true,
    changedFiles: [{
      filename: 'src/<unsafe>.mjs',
      status: 'modified',
      additions: 12,
      deletions: 3
    }],
    changedFilesTruncated: false,
    changedFilesCount: 1,
    totalAdditions: 12,
    totalDeletions: 3,
    checks: [{ name: 'quality', status: 'completed', conclusion: 'success' }],
    checksTruncated: false,
    reviews: [{
      reviewer: 'reviewer-a',
      state: 'APPROVED',
      commitId: sha,
      submittedAt: '2026-11-12T00:30:00Z'
    }],
    reviewsTruncated: false,
    approvalRequirementSatisfied: true,
    unresolvedConversations: 2,
    securityFindings: [],
    securityFindingsTruncated: false
  });
  assert.equal(JSON.stringify(evidence.displayDetails).includes('private source patch'), false);
  assert.equal(JSON.stringify(evidence.displayDetails).includes('private review body'), false);
});

test('retains complete changed-file totals when the dashboard displays only a bounded sample', async () => {
  const allFiles = Array.from({ length: 125 }, (_, index) => ({
    filename: 'src/file-' + index + '.mjs',
    status: 'modified',
    additions: index + 1,
    deletions: 2
  }));
  const clients = createClients({
    listChangedFiles: async () => allFiles
  });
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem, { includeDetails: true });

  assert.equal(evidence.displayDetails.changedFiles.length, 100);
  assert.equal(evidence.displayDetails.changedFilesTruncated, true);
  assert.equal(evidence.displayDetails.changedFilesCount, 125);
  assert.equal(evidence.displayDetails.totalAdditions, 7875);
  assert.equal(evidence.displayDetails.totalDeletions, 250);
  assert.equal(JSON.stringify(evidence.displayDetails).includes('patch'), false);
});

test('does not fetch or return PR descriptions or changed files during ordinary status inspection', async () => {
  const clients = createClients();
  const reader = createPullRequestEvidenceReader(clients);
  const evidence = await reader.inspect(queueItem);

  assert.equal(Object.hasOwn(evidence, 'displayDetails'), false);
  assert.equal(clients.calls.includes('listChangedFiles'), false);
});
