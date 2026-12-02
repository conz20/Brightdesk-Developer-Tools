import test from 'node:test';
import assert from 'node:assert/strict';
import { createGitHubCliReadOnlyRequest } from '../src/github-cli-request.mjs';

const allowlist = [
  'conz20/Brightdesk-Developer-Tools',
  'conz20/Brightdesk-Pages'
];

function fakeRunner(step) {
  const calls = [];
  return {
    calls,
    run: async args => {
      calls.push(args);
      if (step.error) throw step.error;
      return { stdout: step.stdout ?? '' };
    }
  };
}

function request(run) {
  return createGitHubCliReadOnlyRequest({ allowlistedRepositories: allowlist, run });
}

test('requests an approved open-PR queue through GET and preserves GitHub headers', async () => {
  const body = JSON.stringify([{ number: 12 }]);
  const { run, calls } = fakeRunner({
    stdout: 'HTTP/2.0 200 OK\r\ncontent-type: application/json\r\nx-ratelimit-remaining: 4999\r\n\r\n' + body
  });

  const result = await request(run)({
    method: 'GET',
    path: '/repos/conz20/Brightdesk-Pages/pulls',
    query: { state: 'open', per_page: 100, page: 1 }
  });

  assert.equal(result.status, 200);
  assert.deepEqual(result.data, [{ number: 12 }]);
  assert.equal(result.headers['x-ratelimit-remaining'], '4999');
  assert.ok(calls[0].includes('--include'));
  assert.ok(calls[0].includes('state=open'));
  assert.ok(calls[0].includes('per_page=100'));
  assert.ok(calls[0].includes('page=1'));
});

test('rejects non-GET methods before contacting GitHub', async () => {
  const { run, calls } = fakeRunner({ stdout: '' });
  await assert.rejects(() => request(run)({
    method: 'POST',
    path: '/repos/conz20/Brightdesk-Pages/pulls',
    query: { state: 'open', per_page: 100, page: 1 }
  }), /GET-only/);
  assert.equal(calls.length, 0);
});

test('rejects repositories outside the current allowlist', async () => {
  const { run, calls } = fakeRunner({ stdout: '' });
  await assert.rejects(() => request(run)({
    method: 'GET',
    path: '/repos/conz20/Not-Approved/pulls',
    query: { state: 'open', per_page: 100, page: 1 }
  }), /allowlist/);
  assert.equal(calls.length, 0);
});

test('rejects arbitrary endpoints and unsupported query fields', async () => {
  const { run, calls } = fakeRunner({ stdout: '' });
  await assert.rejects(() => request(run)({
    method: 'GET',
    path: '/repos/conz20/Brightdesk-Pages/issues/comments',
    query: { state: 'open', per_page: 100, page: 1 }
  }), /approved pull-request or issue queue endpoint/);

  await assert.rejects(() => request(run)({
    method: 'GET',
    path: '/repos/conz20/Brightdesk-Pages/pulls',
    query: { state: 'open', per_page: 100, page: 1, sort: 'updated' }
  }), /query/);
  assert.equal(calls.length, 0);
});

test('maps GitHub rate-limit failures to a structured 403 response', async () => {
  const { run } = fakeRunner({
    error: Object.assign(new Error('API rate limit exceeded'), { status: 403 })
  });
  const result = await request(run)({
    method: 'GET',
    path: '/repos/conz20/Brightdesk-Pages/pulls',
    query: { state: 'open', per_page: 100, page: 1 }
  });
  assert.equal(result.status, 403);
  assert.equal(result.headers['x-ratelimit-remaining'], '0');
});

test('maps inaccessible GitHub resources to their HTTP status without exposing CLI output', async () => {
  const { run } = fakeRunner({
    error: Object.assign(new Error('not found'), { status: 404, stderr: 'private diagnostic text' })
  });
  const result = await request(run)({
    method: 'GET',
    path: '/repos/conz20/Brightdesk-Pages/pulls',
    query: { state: 'open', per_page: 100, page: 1 }
  });
  assert.equal(result.status, 404);
  assert.equal(result.data, null);
  assert.deepEqual(result.headers, {});
});

test('rejects malformed HTTP response headers and non-JSON response bodies', async () => {
  const malformedHeader = fakeRunner({ stdout: 'not an HTTP response' });
  await assert.rejects(() => request(malformedHeader.run)({
    method: 'GET',
    path: '/repos/conz20/Brightdesk-Pages/pulls',
    query: { state: 'open', per_page: 100, page: 1 }
  }), /HTTP response/);

  const invalidJson = fakeRunner({ stdout: 'HTTP/2.0 200 OK\r\n\r\nnot json' });
  await assert.rejects(() => request(invalidJson.run)({
    method: 'GET',
    path: '/repos/conz20/Brightdesk-Pages/pulls',
    query: { state: 'open', per_page: 100, page: 1 }
  }), /JSON/);
});


test('returns the shared rate-limit retry time to the open-PR queue client', async () => {
  const request = createGitHubCliReadOnlyRequest({
    allowlistedRepositories: ['conz20/Brightdesk-Pages'],
    run: async () => {
      throw Object.assign(new Error('GitHub API rate limit reached'), {
        kind: 'rate-limited',
        status: 403,
        retryAt: 1_800_000_060
      });
    }
  });
  const result = await request({
    method: 'GET',
    path: '/repos/conz20/Brightdesk-Pages/pulls',
    query: { state: 'open', per_page: 100, page: 1 }
  });
  assert.equal(result.status, 403);
  assert.equal(result.headers['x-ratelimit-remaining'], '0');
  assert.equal(result.headers['x-ratelimit-reset'], '1800000060');
});
