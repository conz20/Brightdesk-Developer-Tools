import test from 'node:test';
import assert from 'node:assert/strict';
import { createGitHubRateLimitAwareRunner } from '../src/github-rate-limit.mjs';

test('stops all subsequent API calls until the primary rate-limit reset time', async () => {
  let now = 1_800_000_000_000;
  const calls = [];
  const runner = createGitHubRateLimitAwareRunner({
    now: () => now,
    run: async args => {
      calls.push(args);
      return {
        stdout: [
          'HTTP/2.0 403 Forbidden',
          'x-ratelimit-remaining: 0',
          'x-ratelimit-reset: 1800000060',
          '',
          JSON.stringify({ message: 'API rate limit exceeded' })
        ].join('\r\n')
      };
    }
  });

  const first = await runner(['api', 'repos/conz20/Brightdesk-Pages/pulls']);
  assert.equal(typeof first.stdout, 'string');
  await assert.rejects(
    () => runner(['api', 'repos/conz20/Brightdesk-Notes/pulls']),
    error => error.kind === 'rate-limited' && error.retryAt === 1_800_000_060
  );
  assert.equal(calls.length, 1);

  now = 1_800_000_060_000;
  await runner(['api', 'repos/conz20/Brightdesk-Notes/pulls']);
  assert.equal(calls.length, 2);
});

test('recognises retry-after for secondary rate limits when no reset header exists', async () => {
  let now = 1_800_000_000_000;
  let calls = 0;
  const runner = createGitHubRateLimitAwareRunner({
    now: () => now,
    run: async () => {
      calls += 1;
      return {
        status: 429,
        headers: { 'retry-after': '30' },
        stdout: ''
      };
    }
  });
  await runner(['api', 'graphql']);
  await assert.rejects(
    () => runner(['api', 'graphql']),
    error => error.kind === 'rate-limited' && error.retryAt === 1_800_000_030
  );
  assert.equal(calls, 1);
});

test('detects rate-limit errors raised by gh without leaking raw stderr', async () => {
  const runner = createGitHubRateLimitAwareRunner({
    now: () => 1_800_000_000_000,
    run: async () => {
      throw Object.assign(new Error('private runner details'), {
        status: 403,
        stderr: 'HTTP 403: secondary rate limit exceeded; private detail'
      });
    }
  });
  await assert.rejects(
    () => runner(['api', 'graphql']),
    error => error.kind === 'rate-limited'
      && error.message.includes('rate limit')
      && !error.message.includes('private detail')
  );
});

test('does not block on ordinary API errors or successful responses', async () => {
  const calls = [];
  const runner = createGitHubRateLimitAwareRunner({
    run: async args => {
      calls.push(args);
      if (calls.length === 1) return { status: 403, headers: {}, stdout: '' };
      return { stdout: 'HTTP/2.0 200 OK\r\ncontent-type: application/json\r\n\r\n{}' };
    }
  });
  const ordinary = await runner(['api', 'forbidden']);
  assert.equal(ordinary.status, 403);
  const success = await runner(['api', 'success']);
  assert.ok(success.stdout.includes('200 OK'));
  assert.equal(calls.length, 2);
});

test('validates the injected clock and runner', () => {
  assert.throws(() => createGitHubRateLimitAwareRunner({ run: null }), /run must be a function/);
  assert.throws(() => createGitHubRateLimitAwareRunner({ now: 'not-a-clock', run: async () => ({}) }), /now must be a function/);
});


test('reads the GraphQL rateLimit field and blocks follow-up calls until resetAt', async () => {
  let now = 1_800_000_000_000;
  let calls = 0;
  const resetAt = new Date(1_800_000_060_000).toISOString();
  const runner = createGitHubRateLimitAwareRunner({
    now: () => now,
    run: async () => {
      calls += 1;
      return {
        stdout: JSON.stringify({
          data: { rateLimit: { remaining: 0, resetAt } },
          errors: []
        })
      };
    }
  });

  await runner(['api', 'graphql']);
  await assert.rejects(
    () => runner(['api', 'repos/conz20/Brightdesk-Pages/pulls']),
    error => error.kind === 'rate-limited' && error.retryAt === 1_800_000_060
  );
  assert.equal(calls, 1);
  now = 1_800_000_060_000;
  await runner(['api', 'repos/conz20/Brightdesk-Pages/pulls']);
  assert.equal(calls, 2);
});
