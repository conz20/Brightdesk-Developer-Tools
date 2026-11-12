import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRepositoryAllowlist } from '../src/repository-allowlist.mjs';
import {
  createGitHubReadOnlyClient,
  GitHubReadError
} from '../src/github-readonly.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const inventory = parseRepositoryAllowlist(
  fs.readFileSync(path.join(root, '..', 'config', 'repository-allowlist.json'), 'utf8')
);
const allowlist = inventory.repositories.map(item => item.fullName);
const target = 'conz20/Brightdesk-Pages';

function pullRequest(number, overrides = {}) {
  return {
    number,
    state: 'open',
    html_url: `https://github.com/${target}/pull/${number}`,
    draft: false,
    user: { login: 'conz20' },
    head: { sha: String(number).padStart(40, '0'), ref: 'feature/review-dashboard' },
    base: { ref: 'main' },
    created_at: '2026-11-12T00:00:00Z',
    updated_at: '2026-11-12T01:00:00Z',
    title: 'must not be copied into saved history',
    body: 'must not be copied into saved history',
    ...overrides
  };
}

function response(data, status = 200, headers = {}) {
  return { status, data, headers };
}

test('uses GET only and returns a minimal pull-request queue record', async () => {
  const calls = [];
  const client = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async request => {
      calls.push(request);
      return response([pullRequest(7)]);
    }
  });

  const result = await client.listOpenPullRequests(target);
  assert.equal(result.complete, true);
  assert.equal(result.repository, target);
  assert.equal(result.pullRequests.length, 1);
  assert.deepEqual(result.pullRequests[0], {
    repository: target,
    number: 7,
    url: `https://github.com/${target}/pull/7`,
    headSha: '0000000000000000000000000000000000000007',
    headBranch: 'feature/review-dashboard',
    baseBranch: 'main',
    draft: false,
    author: 'conz20',
    createdAt: '2026-11-12T00:00:00Z',
    updatedAt: '2026-11-12T01:00:00Z'
  });
  assert.equal(Object.hasOwn(result.pullRequests[0], 'title'), false);
  assert.equal(Object.hasOwn(result.pullRequests[0], 'body'), false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].path, '/repos/conz20/Brightdesk-Pages/pulls');
  assert.deepEqual(calls[0].query, { state: 'open', per_page: 100, page: 1 });
});

test('rejects repositories outside the explicit 26-repository allowlist without making a request', async () => {
  let called = false;
  const client = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async () => {
      called = true;
      return response([]);
    }
  });
  await assert.rejects(
    () => client.listOpenPullRequests('someone/else'),
    error => error instanceof GitHubReadError && error.kind === 'repository-not-allowlisted'
  );
  assert.equal(called, false);
});

test('paginates full pages and returns all entries in stable order', async () => {
  const calls = [];
  const firstPage = Array.from({ length: 100 }, (_, index) => pullRequest(index + 1));
  const client = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async request => {
      calls.push(request);
      return request.query.page === 1 ? response(firstPage) : response([pullRequest(101)]);
    }
  });

  const result = await client.listOpenPullRequests(target);
  assert.equal(result.complete, true);
  assert.equal(result.pages, 2);
  assert.equal(result.pullRequests.length, 101);
  assert.equal(result.pullRequests[100].number, 101);
  assert.deepEqual(calls.map(item => item.query.page), [1, 2]);
});

test('rejects malformed pull-request data rather than showing a partial queue', async () => {
  const client = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async () => response([pullRequest(8, { head: { sha: 'not-a-commit', ref: 'branch' } })])
  });
  await assert.rejects(
    () => client.listOpenPullRequests(target),
    error => error instanceof GitHubReadError && error.kind === 'invalid-pull-request-data'
  );
});

test('classifies GitHub rate limits without exposing raw response content', async () => {
  const client = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async () => response({ message: 'secret or untrusted raw detail' }, 403, {
      'x-ratelimit-remaining': '0',
      'x-ratelimit-reset': '1794445200'
    })
  });

  await assert.rejects(
    () => client.listOpenPullRequests(target),
    error => {
      assert.equal(error.kind, 'rate-limited');
      assert.equal(error.status, 403);
      assert.equal(error.message.includes('secret'), false);
      assert.equal(error.retryAt, 1794445200);
      return true;
    }
  );
});

test('keeps forbidden and missing repository results visible in the portfolio result', async () => {
  const client = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async request => {
      if (request.path.includes('/Brightdesk-Pages/')) {
        return response({ message: 'private detail must not be surfaced' }, 403);
      }
      if (request.path.includes('/Brightdesk-suite/')) {
        return response({ message: 'not found' }, 404);
      }
      return response([]);
    }
  });

  const result = await client.listPortfolioOpenPullRequests();
  assert.equal(result.complete, false);
  assert.equal(result.repositories.length, allowlist.length);
  const pages = result.repositories.find(item => item.repository === 'conz20/Brightdesk-Pages');
  const suite = result.repositories.find(item => item.repository === 'conz20/Brightdesk-suite');
  assert.equal(pages.complete, false);
  assert.equal(pages.error.kind, 'forbidden');
  assert.equal(suite.complete, false);
  assert.equal(suite.error.kind, 'not-found-or-inaccessible');
  assert.equal(JSON.stringify(result).includes('private detail must not be surfaced'), false);
  assert.equal(result.pullRequests.some(item => item.repository === target), false);
});

test('rejects malformed response envelopes and reports transient network errors safely', async () => {
  const malformed = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async () => ({ status: 200, data: { unexpected: true } })
  });
  await assert.rejects(
    () => malformed.listOpenPullRequests(target),
    error => error instanceof GitHubReadError && error.kind === 'invalid-api-response'
  );

  const unavailable = createGitHubReadOnlyClient({
    allowlistedRepositories: allowlist,
    request: async () => { throw new Error('private transport diagnostic'); }
  });
  await assert.rejects(
    () => unavailable.listOpenPullRequests(target),
    error => {
      assert.equal(error.kind, 'network-unavailable');
      assert.equal(error.message.includes('private transport diagnostic'), false);
      return true;
    }
  );
});

test('requires a valid allowlist and a read-only request adapter', () => {
  assert.throws(() => createGitHubReadOnlyClient({ allowlistedRepositories: [], request: async () => response([]) }), /allowlist/);
  assert.throws(() => createGitHubReadOnlyClient({ allowlistedRepositories: allowlist, request: null }), /request/);
});
