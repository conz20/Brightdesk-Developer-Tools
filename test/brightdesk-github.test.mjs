import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createBrightdeskGitHubReadOnlyClient,
  createBrightdeskGitHubIssueReadOnlyClient,
  createBrightdeskGitHubReviewThreadReader,
  createBrightdeskGitHubReviewRestClient,
  createBrightdeskPullRequestEvidenceReader,
  loadBrightdeskGitHubRepositoryNames
} from '../src/brightdesk-github.mjs';
import { GitHubReadError } from '../src/github-readonly.mjs';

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

function pullRequest(number = 12) {
  return {
    number,
    state: 'open',
    html_url: 'https://github.com/conz20/Brightdesk-Pages/pull/' + number,
    draft: false,
    user: { login: 'conz20' },
    head: { sha: 'a'.repeat(40), ref: 'feature/example' },
    base: { ref: 'main' },
    created_at: '2026-11-11T00:00:00Z',
    updated_at: '2026-11-12T00:00:00Z'
  };
}

function httpResponse(data) {
  return 'HTTP/2.0 200 OK\r\ncontent-type: application/json\r\nx-ratelimit-remaining: 4999\r\n\r\n' + JSON.stringify(data);
}

test('loads the current owner-approved private repository names without a hard-coded count', () => {
  const names = loadBrightdeskGitHubRepositoryNames();
  assert.equal(names.includes('conz20/Brightdesk-Developer-Tools'), true);
  assert.equal(names.includes('conz20/Brightdesk-Pages'), true);
  assert.equal(names.length >= 25, true);
});

test('connects the approved repository inventory to the live read-only PR queue client', async () => {
  const { run, calls } = fakeRunner([{ stdout: httpResponse([pullRequest()]) }]);
  const client = createBrightdeskGitHubReadOnlyClient({ run });
  const result = await client.listOpenPullRequests('conz20/Brightdesk-Pages');

  assert.equal(result.complete, true);
  assert.equal(result.repository, 'conz20/Brightdesk-Pages');
  assert.equal(result.pullRequests.length, 1);
  assert.equal(result.pullRequests[0].headSha, 'a'.repeat(40));
  assert.equal(result.pullRequests[0].number, 12);
  assert.equal(Object.hasOwn(result.pullRequests[0], 'title'), false);
  assert.equal(Object.hasOwn(result.pullRequests[0], 'description'), false);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].includes('--include'));
});

test('does not contact GitHub for a repository outside the approved portfolio', async () => {
  const { run, calls } = fakeRunner([]);
  const client = createBrightdeskGitHubReadOnlyClient({ run });
  await assert.rejects(
    () => client.listOpenPullRequests('conz20/Not-Approved'),
    error => error instanceof GitHubReadError && error.kind === 'repository-not-allowlisted'
  );
  assert.equal(calls.length, 0);
});

test('preserves GitHub rate-limit state from the CLI transport', async () => {
  const { run } = fakeRunner([
    { error: Object.assign(new Error('API rate limit exceeded'), { status: 403 }) }
  ]);
  const client = createBrightdeskGitHubReadOnlyClient({ run });
  await assert.rejects(
    () => client.listOpenPullRequests('conz20/Brightdesk-Pages'),
    error => error instanceof GitHubReadError && error.kind === 'rate-limited'
  );
});

test('does not convert inaccessible repositories into successful empty queues', async () => {
  const { run } = fakeRunner([
    { error: Object.assign(new Error('not found'), { status: 404 }) }
  ]);
  const client = createBrightdeskGitHubReadOnlyClient({ run });
  await assert.rejects(
    () => client.listOpenPullRequests('conz20/Brightdesk-Pages'),
    error => error instanceof GitHubReadError && error.kind === 'not-found-or-inaccessible'
  );
});

test('connects review-thread counting to the checked-in Brightdesk allowlist', async () => {
  const response = {
    data: {
      repository: {
        pullRequest: {
          reviewThreads: {
            nodes: [{ isResolved: false, isOutdated: false }],
            pageInfo: { hasNextPage: false, endCursor: null }
          }
        }
      }
    }
  };
  const { run, calls } = fakeRunner([{ stdout: JSON.stringify(response) }]);
  const reader = createBrightdeskGitHubReviewThreadReader({ run });
  const result = await reader.list('conz20/Brightdesk-Pages', 12);

  assert.equal(result.unresolved, 1);
  assert.equal(result.total, 1);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].includes('graphql'));
});

test('connects the PR evidence REST reader to the checked-in Brightdesk allowlist', async () => {
  const detail = {
    number: 12,
    state: 'open',
    html_url: 'https://github.com/conz20/Brightdesk-Pages/pull/12',
    draft: false,
    mergeable: true,
    head: { sha: 'a'.repeat(40) },
    base: { ref: 'main' }
  };
  const { run, calls } = fakeRunner([{ stdout: httpResponse(detail) }]);
  const client = createBrightdeskGitHubReviewRestClient({ run });
  const result = await client.getPullRequest('conz20/Brightdesk-Pages', 12);

  assert.equal(result.number, 12);
  assert.ok(calls[0].includes('--method'));
  assert.ok(calls[0].includes('GET'));
  assert.ok(calls[0].some(value => value.endsWith('/pulls/12')));
});

test('connects the current-head evidence inspector to the approved GitHub readers', async () => {
  const { run: restRun } = fakeRunner([{
    stdout: httpResponse({
      number: 12,
      state: 'open',
      html_url: 'https://github.com/conz20/Brightdesk-Pages/pull/12',
      draft: false,
      mergeable: false,
      head: { sha: 'a'.repeat(40) },
      base: { ref: 'main' }
    })
  }]);
  const restClient = createBrightdeskGitHubReviewRestClient({ run: restRun });
  const threadResponse = {
    data: {
      repository: {
        pullRequest: {
          reviewThreads: {
            nodes: [],
            pageInfo: { hasNextPage: false, endCursor: null }
          }
        }
      }
    }
  };
  const { run: threadRun } = fakeRunner([{ stdout: JSON.stringify(threadResponse) }]);
  const threadReader = createBrightdeskGitHubReviewThreadReader({ run: threadRun });
  const reader = createBrightdeskPullRequestEvidenceReader({ restClient, reviewThreadReader: threadReader });
  const result = await reader.inspect({
    repository: 'conz20/Brightdesk-Pages',
    number: 12,
    url: 'https://github.com/conz20/Brightdesk-Pages/pull/12',
    headSha: 'a'.repeat(40)
  });

  assert.equal(result.headSha, 'a'.repeat(40));
  assert.equal(result.mergeable, false);
  assert.equal(Object.hasOwn(result, 'checks'), false);
});

test('connects the read-only issue queue to the current checked-in Brightdesk allowlist', async () => {
  const issue = {
    number: 37,
    state: 'open',
    html_url: 'https://github.com/conz20/Brightdesk-Pages/issues/37',
    title: 'A normal issue title',
    created_at: '2026-11-11T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    labels: [{ name: 'bug' }],
    comments: 3,
    body: 'This private issue body is not part of the normalized queue.'
  };
  const { run, calls } = fakeRunner([{ stdout: httpResponse([issue]) }]);
  const client = createBrightdeskGitHubIssueReadOnlyClient({ run });
  const result = await client.listOpenIssues('conz20/Brightdesk-Pages');

  assert.equal(result.complete, true);
  assert.equal(result.issues.length, 1);
  assert.equal(result.issues[0].number, 37);
  assert.deepEqual(result.issues[0].labels, ['bug']);
  assert.equal(Object.hasOwn(result.issues[0], 'body'), false);
  assert.ok(calls[0].includes('/repos/conz20/Brightdesk-Pages/issues'));
  assert.ok(calls[0].includes('-F'));
  assert.ok(calls[0].includes('state=open'));
});
