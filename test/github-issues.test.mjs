import test from 'node:test';
import assert from 'node:assert/strict';
import { createGitHubReadOnlyClient, GitHubReadError } from '../src/github-readonly.mjs';
import { createGitHubCliReadOnlyRequest } from '../src/github-cli-request.mjs';

const repository = 'conz20/Brightdesk-Pages';
const allowlist = [repository, 'conz20/Brightdesk-Sheets'];

function issue(number, overrides = {}) {
  return {
    number,
    state: 'open',
    html_url: 'https://github.com/' + repository + '/issues/' + number,
    title: 'Issue title ' + number,
    created_at: '2026-11-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    labels: [{ name: 'bug' }],
    comments: 2,
    body: 'Private body must not be retained.',
    ...overrides
  };
}

function response(data, status = 200, headers = {}) {
  return { status, data, headers };
}

test('lists minimal open issues and excludes pull requests returned by the Issues API', async () => {
  const calls = [];
  const client = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async input => {
      calls.push(input);
      return response([
        issue(7),
        issue(8, {
          html_url: 'https://github.com/' + repository + '/pull/8',
          pull_request: { url: 'https://api.github.com/repos/conz20/Brightdesk-Pages/pulls/8' }
        })
      ]);
    }
  });

  const result = await client.listOpenIssues(repository);
  assert.equal(result.complete, true);
  assert.equal(result.pages, 1);
  assert.deepEqual(result.issues, [{
    repository,
    number: 7,
    title: 'Issue title 7',
    url: 'https://github.com/' + repository + '/issues/7',
    state: 'open',
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    labels: ['bug'],
    comments: 2
  }]);
  assert.equal(Object.hasOwn(result.issues[0], 'body'), false);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].path, '/repos/conz20/Brightdesk-Pages/issues');
  assert.deepEqual(calls[0].query, { state: 'open', per_page: 100, page: 1 });
});

test('paginates the raw Issues API results even when a page contains pull requests', async () => {
  const pages = [];
  const firstPage = Array.from({ length: 99 }, (_, index) => issue(index + 1));
  firstPage.push(issue(100, { pull_request: { url: 'https://api.github.com/pulls/100' } }));
  const client = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async input => {
      pages.push(input.query.page);
      return input.query.page === 1 ? response(firstPage) : response([issue(101)]);
    }
  });

  const result = await client.listOpenIssues(repository);
  assert.deepEqual(pages, [1, 2]);
  assert.equal(result.pages, 2);
  assert.equal(result.issues.length, 100);
  assert.equal(result.issues.at(-1).number, 101);
});

test('rejects malformed issue metadata and label data', async () => {
  const client = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async () => response([issue(1, { labels: [{ name: 42 }] })])
  });
  await assert.rejects(
    () => client.listOpenIssues(repository),
    error => error instanceof GitHubReadError && error.kind === 'invalid-issue-data'
  );
});

test('keeps issue queue errors visible without leaking raw GitHub response bodies', async () => {
  const client = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async input => input.path.includes('Brightdesk-Pages')
      ? response({ message: 'private response text' }, 403)
      : response([])
  });
  const result = await client.listPortfolioOpenIssues();
  assert.equal(result.complete, false);
  assert.equal(result.repositories.length, allowlist.length);
  const failed = result.repositories.find(item => item.repository === repository);
  assert.equal(failed.complete, false);
  assert.equal(failed.error.kind, 'forbidden');
  assert.equal(JSON.stringify(result).includes('private response text'), false);
});

test('rejects an issue request for a repository outside the approved allowlist', async () => {
  let called = false;
  const client = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async () => { called = true; return response([]); }
  });
  await assert.rejects(
    () => client.listOpenIssues('someone/else'),
    error => error instanceof GitHubReadError && error.kind === 'repository-not-allowlisted'
  );
  assert.equal(called, false);
});

test('the GitHub CLI transport permits only the fixed GET issues endpoint', async () => {
  const calls = [];
  const request = createGitHubCliReadOnlyRequest({
    allowlistedRepositories: allowlist,
    run: async args => {
      calls.push(args);
      return {
        stdout: 'HTTP/2.0 200 OK\\r\\ncontent-type: application/json\\r\\n\\r\\n' + JSON.stringify([issue(9)])
      };
    }
  });
  const result = await request({
    method: 'GET',
    path: '/repos/conz20/Brightdesk-Pages/issues',
    query: { state: 'open', per_page: 100, page: 1 }
  });
  assert.equal(result.status, 200);
  assert.equal(result.data[0].number, 9);
  assert.ok(calls[0].includes('/repos/conz20/Brightdesk-Pages/issues'));
  await assert.rejects(() => request({
    method: 'POST',
    path: '/repos/conz20/Brightdesk-Pages/issues',
    query: { state: 'open', per_page: 100, page: 1 }
  }), /GET-only/);
  await assert.rejects(() => request({
    method: 'GET',
    path: '/repos/conz20/Brightdesk-Pages/issues/comments',
    query: { state: 'open', per_page: 100, page: 1 }
  }), /endpoint/);
});
