import test from 'node:test';
import assert from 'node:assert/strict';
import { createGitHubReviewThreadReader } from '../src/github-review-threads.mjs';

const allowlist = [
  'conz20/Brightdesk-Developer-Tools',
  'conz20/Brightdesk-Pages'
];

function page(nodes, hasNextPage = false, endCursor = null, extras = {}) {
  return {
    data: {
      repository: {
        pullRequest: {
          reviewThreads: {
            nodes,
            pageInfo: { hasNextPage, endCursor }
          }
        }
      }
    },
    ...extras
  };
}

function fakeRunner(responses) {
  const calls = [];
  return {
    calls,
    run: async args => {
      calls.push(args);
      const response = responses.shift();
      if (!response) throw new Error('Unexpected GitHub CLI invocation.');
      if (response.error) throw response.error;
      return { stdout: JSON.stringify(response) };
    }
  };
}

test('reads paginated review-thread states without returning comment text', async () => {
  const { run, calls } = fakeRunner([
    page([
      { isResolved: false, isOutdated: false, comments: { nodes: [{ body: 'private comment text' }] } },
      { isResolved: true, isOutdated: false }
    ], true, 'cursor-1'),
    page([
      { isResolved: false, isOutdated: true },
      { isResolved: true, isOutdated: true }
    ])
  ]);
  const reader = createGitHubReviewThreadReader({ allowlistedRepositories: allowlist, run });
  const result = await reader.list('conz20/Brightdesk-Pages', 12);

  assert.deepEqual(result, {
    repository: 'conz20/Brightdesk-Pages',
    pullRequestNumber: 12,
    total: 4,
    unresolved: 2,
    resolved: 2,
    outdated: 2,
    complete: true
  });
  assert.equal(JSON.stringify(result).includes('private comment text'), false);
  assert.equal(calls.length, 2);
  assert.ok(calls[0].includes('graphql'));
  assert.ok(calls[0].some(value => value === 'owner=conz20'));
  assert.ok(calls[0].some(value => value === 'name=Brightdesk-Pages'));
  assert.ok(calls[0].some(value => value === 'number=12'));
  assert.ok(calls[0].some(value => value.startsWith('query=')));
  assert.ok(calls[1].some(value => value === 'cursor=cursor-1'));
});

test('rejects repositories outside the approved allowlist before contacting GitHub', async () => {
  const { run, calls } = fakeRunner([]);
  const reader = createGitHubReviewThreadReader({ allowlistedRepositories: allowlist, run });
  await assert.rejects(() => reader.list('conz20/Unknown', 1), /allowlist/);
  assert.equal(calls.length, 0);
});

test('rejects invalid pull-request numbers before contacting GitHub', async () => {
  const { run, calls } = fakeRunner([]);
  const reader = createGitHubReviewThreadReader({ allowlistedRepositories: allowlist, run });
  await assert.rejects(() => reader.list('conz20/Brightdesk-Pages', 0), /positive integer/);
  assert.equal(calls.length, 0);
});

test('does not treat missing review-thread data as an empty successful result', async () => {
  const { run } = fakeRunner([{ data: { repository: { pullRequest: null } } }]);
  const reader = createGitHubReviewThreadReader({ allowlistedRepositories: allowlist, run });
  await assert.rejects(() => reader.list('conz20/Brightdesk-Pages', 2), /incomplete review-thread response/);
});

test('rejects malformed thread nodes instead of inventing conversation counts', async () => {
  const { run } = fakeRunner([page([{ isResolved: 'false', isOutdated: false }])]);
  const reader = createGitHubReviewThreadReader({ allowlistedRepositories: allowlist, run });
  await assert.rejects(() => reader.list('conz20/Brightdesk-Pages', 2), /invalid review-thread node/);
});

test('does not ignore GraphQL errors or incomplete pagination', async () => {
  const { run } = fakeRunner([
    page([{ isResolved: false, isOutdated: false }], true, null)
  ]);
  const reader = createGitHubReviewThreadReader({ allowlistedRepositories: allowlist, run });
  await assert.rejects(() => reader.list('conz20/Brightdesk-Pages', 2), /pagination cursor/);

  const withErrors = fakeRunner([page([], false, null, { errors: [{ message: 'private detail' }] })]);
  const secondReader = createGitHubReviewThreadReader({ allowlistedRepositories: allowlist, run: withErrors.run });
  await assert.rejects(() => secondReader.list('conz20/Brightdesk-Pages', 2), /GitHub GraphQL query failed/);
});

test('rejects repeated pagination cursors and enforces a safe page limit', async () => {
  const { run } = fakeRunner([
    page([{ isResolved: false, isOutdated: false }], true, 'same'),
    page([{ isResolved: false, isOutdated: false }], true, 'same')
  ]);
  const reader = createGitHubReviewThreadReader({ allowlistedRepositories: allowlist, run });
  await assert.rejects(() => reader.list('conz20/Brightdesk-Pages', 2), /repeated pagination cursor/);

  assert.throws(() => createGitHubReviewThreadReader({
    allowlistedRepositories: allowlist,
    run: async () => ({ stdout: '{}' }),
    maxPages: 101
  }), /maxPages/);
});


test('preserves a shared rate-limit pause instead of hiding it as a generic GraphQL failure', async () => {
  const { run } = fakeRunner([
    { error: Object.assign(new Error('rate limit'), { kind: 'rate-limited', status: 403, retryAt: 1_800_000_060 }) }
  ]);
  const reader = createGitHubReviewThreadReader({ allowlistedRepositories: allowlist, run });
  await assert.rejects(
    () => reader.list('conz20/Brightdesk-Pages', 12),
    error => error.kind === 'rate-limited' && error.retryAt === 1_800_000_060
  );
});
