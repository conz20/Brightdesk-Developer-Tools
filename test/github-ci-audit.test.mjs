import test from 'node:test';
import assert from 'node:assert/strict';
import { createGitHubActionsAuditClient } from '../src/github-ci-audit.mjs';

const allowlist = ['conz20/Brightdesk-Pages', 'conz20/Brightdesk-Engine'];

function included(data, status = 200) {
  return {
    stdout: [
      'HTTP/2 ' + status + ' ' + (status === 200 ? 'OK' : 'ERROR'),
      'content-type: application/json',
      'x-ratelimit-remaining: 4999',
      '',
      JSON.stringify(data)
    ].join('\r\n')
  };
}

function latestRun(overrides = {}) {
  return {
    id: 501,
    name: 'Quality',
    event: 'push',
    status: 'completed',
    conclusion: 'failure',
    head_branch: 'main',
    head_sha: 'a'.repeat(40),
    created_at: '2026-12-02T02:00:00Z',
    updated_at: '2026-12-02T02:05:00Z',
    html_url: 'https://github.com/conz20/Brightdesk-Pages/actions/runs/501',
    ...overrides
  };
}

function job(overrides = {}) {
  return {
    id: 9001,
    name: 'Quality',
    status: 'completed',
    conclusion: 'failure',
    started_at: null,
    completed_at: '2026-12-02T02:05:00Z',
    runner_id: 0,
    runner_name: null,
    labels: [],
    steps: [],
    ...overrides
  };
}

test('distinguishes a failed Actions run that recorded no runner steps', async () => {
  const calls = [];
  const client = createGitHubActionsAuditClient({
    allowlistedRepositories: [allowlist[0]],
    run: async args => {
      calls.push(args);
      const path = args[args.indexOf('--include') + 1];
      if (path === '/repos/conz20/Brightdesk-Pages/actions/runs') {
        return included({ total_count: 1, workflow_runs: [latestRun()] });
      }
      if (path === '/repos/conz20/Brightdesk-Pages/actions/runs/501/jobs') {
        return included({ total_count: 1, jobs: [job()] });
      }
      throw new Error('Unexpected endpoint: ' + path);
    }
  });

  const report = await client.auditPortfolio();
  assert.equal(report.complete, true);
  assert.equal(report.expectedCount, 1);
  assert.equal(report.checkedCount, 1);
  assert.equal(report.repositories[0].status, 'failed-before-steps');
  assert.equal(report.repositories[0].stepsRecorded, 0);
  assert.equal(report.repositories[0].runnerAssigned, false);
  assert.equal(calls.length, 2);
  assert.ok(calls.every(args => args[0] === 'api' && args.includes('--method') && args.includes('GET')));
  assert.ok(calls.every(args => !args.includes('--method') || args[args.indexOf('--method') + 1] === 'GET'));
});

test('reports a failed run with recorded steps separately from a no-step failure', async () => {
  const calls = [];
  const client = createGitHubActionsAuditClient({
    allowlistedRepositories: [allowlist[0]],
    run: async args => {
      calls.push(args);
      const path = args[args.indexOf('--include') + 1];
      if (path.endsWith('/actions/runs')) return included({ total_count: 1, workflow_runs: [latestRun()] });
      return included({
        total_count: 1,
        jobs: [job({
          runner_id: 123,
          runner_name: 'GitHub Actions 100',
          labels: ['ubuntu-latest'],
          steps: [
            { number: 1, name: 'Checkout', status: 'completed', conclusion: 'success' },
            { number: 2, name: 'Tests', status: 'completed', conclusion: 'failure' }
          ]
        })]
      });
    }
  });

  const report = await client.auditPortfolio();
  assert.equal(report.repositories[0].status, 'failed-after-steps');
  assert.equal(report.repositories[0].stepsRecorded, 2);
  assert.equal(report.repositories[0].runnerAssigned, true);
  assert.equal(report.repositories[0].jobs[0].runnerName, 'GitHub Actions 100');
});

test('reports an empty workflow history as no-runs, never as a pass', async () => {
  const client = createGitHubActionsAuditClient({
    allowlistedRepositories: [allowlist[0]],
    run: async () => included({ total_count: 0, workflow_runs: [] })
  });

  const report = await client.auditPortfolio();
  assert.equal(report.complete, true);
  assert.equal(report.repositories[0].status, 'no-runs');
  assert.equal(report.repositories[0].jobs.length, 0);
});

test('preserves inaccessible repositories as explicit incomplete results', async () => {
  const client = createGitHubActionsAuditClient({
    allowlistedRepositories: [allowlist[0], allowlist[1]],
    run: async args => {
      const path = args[args.indexOf('--include') + 1];
      if (path.startsWith('/repos/conz20/Brightdesk-Pages/')) {
        return included({ total_count: 0, workflow_runs: [] });
      }
      return { status: 404, headers: {} };
    }
  });

  const report = await client.auditPortfolio();
  assert.equal(report.complete, false);
  assert.equal(report.checkedCount, 1);
  assert.equal(report.repositories[1].status, 'inaccessible');
});

test('rejects repository queries outside the approved allowlist before making a request', async () => {
  let called = false;
  const client = createGitHubActionsAuditClient({
    allowlistedRepositories: allowlist,
    run: async () => {
      called = true;
      return included({ total_count: 0, workflow_runs: [] });
    }
  });

  await assert.rejects(() => client.inspectRepository('someone/else'), /outside the approved Brightdesk allowlist/);
  assert.equal(called, false);
});

test('rejects malformed or unbounded workflow evidence', async () => {
  const client = createGitHubActionsAuditClient({
    allowlistedRepositories: [allowlist[0]],
    run: async () => included({ workflow_runs: [{ id: 0 }] })
  });

  const report = await client.auditPortfolio();
  assert.equal(report.complete, false);
  assert.equal(report.repositories[0].status, 'invalid-evidence');
});
