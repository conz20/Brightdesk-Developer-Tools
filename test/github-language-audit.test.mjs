import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGitHubLanguageAuditClient,
  formatGitHubLanguageAuditMarkdown
} from '../src/github-language-audit.mjs';

function httpResponse(data, status = 200) {
  return { stdout: ['HTTP/2 ' + status + ' OK', 'content-type: application/json', '', JSON.stringify(data)].join('\r\n') };
}

function runner(responses) {
  const calls = [];
  return {
    calls,
    run: async args => {
      calls.push(args);
      const next = responses.shift();
      if (!next) throw new Error('Unexpected request.');
      if (next.error) throw next.error;
      return next.response ?? httpResponse(next.data, next.status ?? 200);
    }
  };
}

test('aggregates GitHub language bytes across the complete approved repository set', async () => {
  const repositories = ['conz20/Brightdesk-Pages', 'conz20/Brightdesk-Sheets'];
  const fake = runner([
    { data: { JavaScript: 1200, TypeScript: 800 } },
    { data: { TypeScript: 2000, Rust: 500 } }
  ]);
  const report = await createGitHubLanguageAuditClient({
    allowlistedRepositories: repositories,
    repositoryRoles: { [repositories[0]]: 'application', [repositories[1]]: 'application' },
    run: fake.run,
    now: () => new Date('2026-12-02T00:00:00.000Z')
  }).auditPortfolio();

  assert.equal(report.complete, true);
  assert.equal(report.summary.repositoriesExpected, 2);
  assert.equal(report.summary.repositoriesChecked, 2);
  assert.equal(report.summary.totalBytes, 4500);
  assert.deepEqual(report.languages.map(item => [item.name, item.bytes, item.repositoryCount]), [
    ['TypeScript', 2800, 2],
    ['JavaScript', 1200, 1],
    ['Rust', 500, 1]
  ]);
  assert.equal(report.languages.find(item => item.name === 'TypeScript').percentage, 62.22);
  assert.ok(fake.calls.every(args => args[0] === 'api' && args[1] === '--include'));
  assert.ok(fake.calls.every(args => args[2].startsWith('/repos/conz20/')));
  const markdown = formatGitHubLanguageAuditMarkdown(report);
  assert.match(markdown, /## Portfolio language totals/);
  assert.match(markdown, /TypeScript/);
});

test('treats an empty repository language map as a valid zero-byte result', async () => {
  const fake = runner([{ data: {} }]);
  const report = await createGitHubLanguageAuditClient({
    allowlistedRepositories: ['conz20/Brightdesk-Archives'],
    run: fake.run
  }).auditPortfolio();

  assert.equal(report.complete, true);
  assert.equal(report.repositories[0].status, 'checked');
  assert.equal(report.repositories[0].totalBytes, 0);
  assert.deepEqual(report.languages, []);
});

test('reports inaccessible repositories as unavailable, not empty', async () => {
  const fake = runner([
    { data: { JavaScript: 10 } },
    { status: 403, data: { message: 'forbidden' } }
  ]);
  const report = await createGitHubLanguageAuditClient({
    allowlistedRepositories: ['conz20/Brightdesk-Pages', 'conz20/Brightdesk-Notes'],
    run: fake.run
  }).auditPortfolio();

  assert.equal(report.complete, false);
  assert.equal(report.summary.repositoriesUnavailable, 1);
  assert.equal(report.repositories[1].status, 'unavailable');
  assert.equal(report.repositories[1].languages, null);
  assert.equal(report.summary.repositoriesChecked, 1);
});

test('fails closed for malformed language responses and invalid byte counts', async () => {
  const malformed = runner([{ response: { stdout: 'not-http' } }]);
  const malformedReport = await createGitHubLanguageAuditClient({
    allowlistedRepositories: ['conz20/Brightdesk-Pages'],
    run: malformed.run
  }).auditPortfolio();
  assert.equal(malformedReport.complete, false);
  assert.equal(malformedReport.repositories[0].status, 'unavailable');

  const invalid = runner([{ data: { JavaScript: -1 } }]);
  const invalidReport = await createGitHubLanguageAuditClient({
    allowlistedRepositories: ['conz20/Brightdesk-Pages'],
    run: invalid.run
  }).auditPortfolio();
  assert.equal(invalidReport.complete, false);
  assert.equal(invalidReport.repositories[0].status, 'unavailable');
});

test('rejects repositories outside the approved conz20 allowlist before making requests', async () => {
  let calls = 0;
  const run = async () => { calls += 1; return httpResponse({}); };
  await assert.rejects(
    () => createGitHubLanguageAuditClient({
      allowlistedRepositories: ['someone-else/Brightdesk-Pages'],
      run
    }),
    /approved owner/
  );
  assert.equal(calls, 0);
});
