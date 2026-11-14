import test from 'node:test';
import assert from 'node:assert/strict';
import { checkGitHubCliAccess } from '../src/github-auth-smoke.mjs';

const repositories = [
  'conz20/Brightdesk-Pages',
  'conz20/Brightdesk-Sheets'
];

function runner(steps) {
  const calls = [];
  return {
    calls,
    run: async args => {
      calls.push(args);
      const step = steps.shift();
      if (!step) throw new Error('Unexpected GitHub CLI request.');
      if (step.error) throw step.error;
      return { stdout: step.stdout ?? '' };
    }
  };
}

test('verifies the signed-in owner and every approved repository using read-only API calls', async () => {
  const fake = runner([
    { stdout: 'conz20\n' },
    { stdout: 'conz20/Brightdesk-Pages\n' },
    { stdout: 'conz20/Brightdesk-Sheets\n' }
  ]);

  const result = await checkGitHubCliAccess({
    allowlistedRepositories: repositories,
    run: fake.run
  });

  assert.equal(result.status, 'complete');
  assert.equal(result.identity, 'conz20');
  assert.equal(result.complete, true);
  assert.equal(result.readableCount, 2);
  assert.deepEqual(result.repositories.map(item => item.status), ['readable', 'readable']);
  assert.deepEqual(fake.calls, [
    ['api', '--include', 'user', '--jq', '.login'],
    ['api', '--include', 'repos/conz20/Brightdesk-Pages', '--jq', '.full_name'],
    ['api', '--include', 'repos/conz20/Brightdesk-Sheets', '--jq', '.full_name']
  ]);
});

test('rejects a GitHub CLI session for another account without probing repositories', async () => {
  const fake = runner([{ stdout: 'someone-else\n' }]);

  const result = await checkGitHubCliAccess({
    allowlistedRepositories: repositories,
    run: fake.run
  });

  assert.equal(result.status, 'wrong-account');
  assert.equal(result.identity, 'someone-else');
  assert.equal(result.complete, false);
  assert.equal(fake.calls.length, 1);
});

test('reports missing CLI authentication without exposing command diagnostics', async () => {
  const fake = runner([{
    error: Object.assign(new Error('HTTP 401 Bad credentials'), {
      status: 401,
      stderr: 'sensitive diagnostic that must not be returned'
    })
  }]);

  const result = await checkGitHubCliAccess({
    allowlistedRepositories: repositories,
    run: fake.run
  });

  assert.equal(result.status, 'unauthenticated');
  assert.equal(result.identity, null);
  assert.equal(result.complete, false);
  assert.equal(JSON.stringify(result).includes('sensitive'), false);
});

test('reports inaccessible repositories rather than treating them as readable or empty', async () => {
  const fake = runner([
    { stdout: 'conz20\n' },
    { error: Object.assign(new Error('HTTP 404 Not Found'), { status: 404 }) },
    { stdout: 'conz20/Brightdesk-Sheets\n' }
  ]);

  const result = await checkGitHubCliAccess({
    allowlistedRepositories: repositories,
    run: fake.run
  });

  assert.equal(result.status, 'partial');
  assert.equal(result.complete, false);
  assert.deepEqual(result.repositories.map(item => item.status), ['inaccessible', 'readable']);
  assert.equal(result.readableCount, 1);
  assert.equal(result.inaccessibleCount, 1);
});

test('stops on GitHub rate limiting and marks remaining repositories not checked', async () => {
  const fake = runner([
    { stdout: 'conz20\n' },
    { error: Object.assign(new Error('GitHub API rate limit exceeded'), { status: 403, kind: 'rate-limited', retryAt: 1800000060 }) },
    { stdout: 'conz20/Brightdesk-Sheets\n' }
  ]);

  const result = await checkGitHubCliAccess({
    allowlistedRepositories: repositories,
    run: fake.run
  });

  assert.equal(result.status, 'rate-limited');
  assert.equal(result.complete, false);
  assert.deepEqual(result.repositories.map(item => item.status), ['rate-limited', 'not-checked']);
  assert.equal(result.retryAt, 1800000060);
  assert.equal(fake.calls.length, 2);
});

test('rejects invalid and duplicate repository identifiers before invoking GitHub', async () => {
  let calls = 0;
  const run = async () => { calls += 1; return { stdout: '' }; };

  await assert.rejects(
    () => checkGitHubCliAccess({ allowlistedRepositories: ['other/Brightdesk-Pages'], run }),
    /approved owner/
  );
  await assert.rejects(
    () => checkGitHubCliAccess({ allowlistedRepositories: ['conz20/Brightdesk-Pages', 'conz20/Brightdesk-Pages'], run }),
    /duplicate/
  );
  assert.equal(calls, 0);
});

test('does not treat a response for a different repository as successful access', async () => {
  const fake = runner([
    { stdout: 'conz20\n' },
    { stdout: 'conz20/Brightdesk-Notes\n' }
  ]);

  const result = await checkGitHubCliAccess({
    allowlistedRepositories: ['conz20/Brightdesk-Pages'],
    run: fake.run
  });

  assert.equal(result.status, 'partial');
  assert.equal(result.complete, false);
  assert.equal(result.repositories[0].status, 'identity-mismatch');
});


test('maps the GitHub CLI transport HTTP response form to an inaccessible repository', async () => {
  const fake = runner([
    { stdout: 'conz20\n' },
    { stdout: '' }
  ]);
  fake.run = async args => {
    fake.calls.push(args);
    if (fake.calls.length === 1) return { stdout: 'conz20\n' };
    return { status: 404, data: null, headers: {}, stderr: 'private diagnostic must not be copied' };
  };

  const result = await checkGitHubCliAccess({
    allowlistedRepositories: ['conz20/Brightdesk-Pages'],
    run: fake.run
  });

  assert.equal(result.status, 'partial');
  assert.equal(result.repositories[0].status, 'inaccessible');
  assert.equal(JSON.stringify(result).includes('private diagnostic'), false);
});


test('reports the GitHub rate-limit reset from returned HTTP headers', async () => {
  const fake = runner([
    { stdout: 'conz20\n' },
    { stdout: '' }
  ]);
  fake.run = async args => {
    fake.calls.push(args);
    if (fake.calls.length === 1) return { stdout: 'conz20\n' };
    return {
      status: 403,
      data: null,
      headers: {
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': '1800000060'
      },
      stderr: 'Request temporarily unavailable'
    };
  };

  const result = await checkGitHubCliAccess({
    allowlistedRepositories: ['conz20/Brightdesk-Pages', 'conz20/Brightdesk-Sheets'],
    run: fake.run
  });

  assert.equal(result.status, 'rate-limited');
  assert.equal(result.complete, false);
  assert.equal(result.retryAt, 1800000060);
  assert.deepEqual(result.repositories.map(item => item.status), ['rate-limited', 'not-checked']);
  assert.equal(fake.calls.length, 2);
});


test('parses included GitHub HTTP headers and jq body for the authenticated owner', async () => {
  const fake = runner([
    { stdout: 'HTTP/2.0 200 OK\r\ncontent-type: text/plain\r\n\r\nconz20\n' },
    { stdout: 'HTTP/2.0 200 OK\r\ncontent-type: text/plain\r\n\r\nconz20/Brightdesk-Pages\n' }
  ]);

  const result = await checkGitHubCliAccess({
    allowlistedRepositories: ['conz20/Brightdesk-Pages'],
    run: fake.run
  });

  assert.equal(result.status, 'complete');
  assert.equal(result.identity, 'conz20');
  assert.deepEqual(result.repositories.map(item => item.status), ['readable']);
  assert.deepEqual(fake.calls, [
    ['api', '--include', 'user', '--jq', '.login'],
    ['api', '--include', 'repos/conz20/Brightdesk-Pages', '--jq', '.full_name']
  ]);
});
