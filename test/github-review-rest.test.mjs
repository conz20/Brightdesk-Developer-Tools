import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGitHubReviewRestClient,
  GitHubReviewRestError
} from '../src/github-review-rest.mjs';

const allowlist = [
  'conz20/Brightdesk-Developer-Tools',
  'conz20/Brightdesk-Pages'
];
const repository = 'conz20/Brightdesk-Pages';

function httpResponse(data, status = 200, headers = {}) {
  const headerLines = Object.entries(headers).map(([key, value]) => key + ': ' + value);
  return [
    'HTTP/2.0 ' + status + ' OK',
    'content-type: application/json',
    ...headerLines,
    '',
    JSON.stringify(data)
  ].join('\r\n');
}

function fakeRunner(steps) {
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

test('reads a single pull request through an explicit GET endpoint', async () => {
  const data = {
    number: 12,
    state: 'open',
    html_url: 'https://github.com/conz20/Brightdesk-Pages/pull/12',
    draft: false,
    mergeable: true,
    head: { sha: 'a'.repeat(40) },
    base: { ref: 'main' },
    body: 'private PR body must not be copied into saved history'
  };
  const { run, calls } = fakeRunner([{ stdout: httpResponse(data) }]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run });
  const result = await client.getPullRequest(repository, 12);

  assert.equal(result.number, 12);
  assert.equal(result.body, data.body);
  assert.ok(calls[0].includes('--method'));
  assert.ok(calls[0].includes('GET'));
  assert.ok(calls[0].some(value => value.endsWith('/pulls/12')));
  assert.equal(calls[0].includes('PUT'), false);
});

test('paginates pull-request reviews and returns only GitHub response data', async () => {
  const first = Array.from({ length: 100 }, (_, index) => ({ id: index + 1, state: 'APPROVED' }));
  const second = [{ id: 101, state: 'COMMENTED' }];
  const { run, calls } = fakeRunner([
    { stdout: httpResponse(first) },
    { stdout: httpResponse(second) }
  ]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run });
  const result = await client.listReviews(repository, 12);

  assert.equal(result.length, 101);
  assert.equal(result[100].id, 101);
  assert.equal(calls.length, 2);
  assert.ok(calls[0].some(value => value === 'page=1'));
  assert.ok(calls[1].some(value => value === 'page=2'));
});

test('paginates check runs from the check_runs response envelope', async () => {
  const first = Array.from({ length: 100 }, (_, index) => ({ id: index + 1, status: 'completed', conclusion: 'success' }));
  const { run } = fakeRunner([
    { stdout: httpResponse({ total_count: 101, check_runs: first }) },
    { stdout: httpResponse({ total_count: 101, check_runs: [{ id: 101, status: 'completed', conclusion: 'success' }] }) }
  ]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run });
  const result = await client.listCheckRuns(repository, 'a'.repeat(40));

  assert.equal(result.length, 101);
  assert.equal(result[100].id, 101);
});

test('reads the combined commit status object', async () => {
  const data = { state: 'success', statuses: [{ context: 'build', state: 'success' }] };
  const { run } = fakeRunner([{ stdout: httpResponse(data) }]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run });
  const result = await client.getCombinedStatus(repository, 'b'.repeat(40));

  assert.deepEqual(result, data);
});

test('encodes branch names safely when reading active branch rules', async () => {
  const data = [{ type: 'pull_request', parameters: { required_approving_review_count: 1 } }];
  const { run, calls } = fakeRunner([{ stdout: httpResponse(data) }]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run });
  const result = await client.listBranchRules(repository, 'feature/printer-support');

  assert.deepEqual(result, data);
  assert.ok(calls[0].some(value => value.includes('/rules/branches/feature%2Fprinter-support')));
});

test('filters code-scanning alerts for the requested pull request and open state', async () => {
  const data = [{ number: 7, state: 'open', rule: { security_severity_level: 'high' } }];
  const { run, calls } = fakeRunner([{ stdout: httpResponse(data) }]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run });
  const result = await client.listCodeScanningAlerts(repository, 12);

  assert.deepEqual(result, data);
  assert.ok(calls[0].includes('pr=12'));
  assert.ok(calls[0].includes('state=open'));
});

test('rejects unapproved repositories, invalid refs and invalid pull-request numbers before calling GitHub', async () => {
  const { run, calls } = fakeRunner([]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run });
  await assert.rejects(() => client.getPullRequest('someone/else', 1), /allowlist/);
  await assert.rejects(() => client.getPullRequest(repository, 0), /positive integer/);
  await assert.rejects(() => client.listCheckRuns(repository, 'not-a-sha'), /40-character/);
  await assert.rejects(() => client.listBranchRules(repository, '../main'), /branch name/);
  assert.equal(calls.length, 0);
});

test('maps access and rate-limit errors to safe structured failures', async () => {
  const forbidden = fakeRunner([
    { error: Object.assign(new Error('private response data'), { status: 403, stderr: 'secret response detail' }) }
  ]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run: forbidden.run });
  await assert.rejects(
    () => client.getPullRequest(repository, 1),
    error => {
      assert.ok(error instanceof GitHubReviewRestError);
      assert.equal(error.kind, 'forbidden');
      assert.equal(error.message.includes('secret'), false);
      return true;
    }
  );

  const limited = fakeRunner([
    { stdout: httpResponse({ message: 'rate limited' }, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1794445200' }) }
  ]);
  const limitedClient = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run: limited.run });
  await assert.rejects(
    () => limitedClient.getPullRequest(repository, 1),
    error => error.kind === 'rate-limited' && error.retryAt === 1794445200
  );
});

test('does not accept malformed list responses or silently truncate paginated results', async () => {
  const malformed = fakeRunner([{ stdout: httpResponse({ unexpected: true }) }]);
  const malformedClient = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run: malformed.run });
  await assert.rejects(() => malformedClient.listReviews(repository, 2), /invalid or incomplete response/);

  const fullPage = Array.from({ length: 100 }, (_, index) => ({ id: index + 1, state: 'APPROVED' }));
  const limited = fakeRunner([{ stdout: httpResponse(fullPage) }]);
  const limitedClient = createGitHubReviewRestClient({
    allowlistedRepositories: allowlist,
    run: limited.run,
    maxPages: 1
  });
  await assert.rejects(() => limitedClient.listReviews(repository, 2), /pagination exceeded the configured safety limit/);
});

test('returns null when classic branch protection is not configured', async () => {
  const { run, calls } = fakeRunner([
    { error: Object.assign(new Error('not protected'), { status: 404 }) }
  ]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run });
  const result = await client.getBranchProtection(repository, 'main');

  assert.equal(result, null);
  assert.ok(calls[0].some(value => value.endsWith('/branches/main/protection')));
  assert.ok(calls[0].includes('GET'));
});


test('preserves the shared rate-limit retry time from the session guard', async () => {
  const { run } = fakeRunner([
    { error: Object.assign(new Error('rate limit'), { kind: 'rate-limited', status: 403, retryAt: 1_800_000_060 }) }
  ]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run });
  await assert.rejects(
    () => client.getPullRequest(repository, 12),
    error => error.kind === 'rate-limited' && error.retryAt === 1_800_000_060
  );
});


test('reads changed-file summaries through a bounded allowlisted GET endpoint', async () => {
  const response = [{
    filename: 'src/editor.mjs',
    status: 'modified',
    additions: 12,
    deletions: 3,
    patch: 'private patch must not be returned',
    blob_url: 'https://private.example/blob'
  }];
  const { run, calls } = fakeRunner([{ stdout: httpResponse(response) }]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run });
  const result = await client.listChangedFiles(repository, 12);

  assert.deepEqual(result, [{
    filename: 'src/editor.mjs',
    status: 'modified',
    additions: 12,
    deletions: 3
  }]);
  assert.ok(calls[0].includes('--method'));
  assert.ok(calls[0].includes('GET'));
  assert.ok(calls[0].some(value => value.endsWith('/pulls/12/files')));
  assert.equal(JSON.stringify(result).includes('private patch'), false);
  assert.equal(JSON.stringify(result).includes('private.example'), false);
});

test('rejects malformed changed-file metadata instead of hiding incomplete details', async () => {
  const malformed = fakeRunner([{
    stdout: httpResponse([{
      filename: 'src/editor.mjs',
      status: 'unknown',
      additions: -1,
      deletions: 0
    }])
  }]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run: malformed.run });
  await assert.rejects(
    () => client.listChangedFiles(repository, 12),
    /changed-file evidence is incomplete/
  );
});


test('rejects control characters in changed filenames', async () => {
  const { run } = fakeRunner([{
    stdout: httpResponse([{
      filename: 'src/editor' + String.fromCharCode(0) + '.mjs',
      status: 'modified',
      additions: 1,
      deletions: 0
    }])
  }]);
  const client = createGitHubReviewRestClient({ allowlistedRepositories: allowlist, run });
  await assert.rejects(
    () => client.listChangedFiles(repository, 12),
    /changed-file evidence is incomplete/
  );
});
