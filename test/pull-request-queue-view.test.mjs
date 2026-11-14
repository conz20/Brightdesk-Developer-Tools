import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPullRequestQueue } from '../src/pull-request-queue-view.mjs';

function result(overrides = {}) {
  return {
    complete: true,
    repositories: [
      {
        repository: 'conz20/Brightdesk-Pages',
        complete: true,
        pullRequests: [{
          repository: 'conz20/Brightdesk-Pages',
          number: 12,
          url: 'https://github.com/conz20/Brightdesk-Pages/pull/12',
          draft: true,
          author: 'conz20',
          headSha: 'a'.repeat(40),
          headBranch: 'feature/example',
          baseBranch: 'main',
          createdAt: '2026-11-11T00:00:00Z',
          updatedAt: '2026-11-12T00:00:00Z'
        }]
      }
    ],
    pullRequests: [],
    ...overrides
  };
}

test('renders approved repository PRs with links, author, draft state and update time', () => {
  const output = formatPullRequestQueue(result());
  assert.match(output, /Brightdesk pull-request queue/);
  assert.match(output, /conz20\/Brightdesk-Pages/);
  assert.match(output, /#12/);
  assert.match(output, /Draft/);
  assert.match(output, /conz20/);
  assert.match(output, /2026-11-12T00:00:00Z/);
  assert.match(output, /https:\/\/github.com\/conz20\/Brightdesk-Pages\/pull\/12/);
});

test('distinguishes a confirmed empty repository from an inaccessible repository', () => {
  const output = formatPullRequestQueue(result({
    complete: false,
    repositories: [
      { repository: 'conz20/Brightdesk-Pages', complete: true, pullRequests: [] },
      { repository: 'conz20/Brightdesk-Sheets', complete: false, pullRequests: [], error: { kind: 'forbidden' } }
    ]
  }));
  assert.match(output, /No open pull requests/);
  assert.match(output, /Could not inspect: forbidden/);
  assert.match(output, /Portfolio refresh: incomplete/i);
});

test('does not render pull-request titles, descriptions or raw error text', () => {
  const output = formatPullRequestQueue(result({
    repositories: [{
      repository: 'conz20/Brightdesk-Pages',
      complete: false,
      pullRequests: [],
      error: { kind: 'network-unavailable', message: 'SECRET TOKEN MUST NOT APPEAR' }
    }]
  }));
  assert.doesNotMatch(output, /SECRET TOKEN/);
  assert.doesNotMatch(output, /must not appear/i);
  assert.match(output, /network-unavailable/);
});

test('rejects incomplete or malformed queue responses', () => {
  assert.throws(() => formatPullRequestQueue(null), /queue result/);
  assert.throws(() => formatPullRequestQueue({ complete: true, repositories: [] }), /pullRequests/);
});
