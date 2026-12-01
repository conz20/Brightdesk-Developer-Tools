import test from 'node:test';
import assert from 'node:assert/strict';
import { checkBrightdeskPortfolio } from '../src/portfolio-integrity.mjs';

const inventory = {
  schemaVersion: 1,
  owner: 'conz20',
  generatedAt: '2026-12-02',
  repositories: [
    { fullName: 'conz20/Brightdesk-suite', role: 'suite', productName: null, visibility: 'public' },
    { fullName: 'conz20/Brightdesk-AI', role: 'ai', productName: null, visibility: 'private' },
    { fullName: 'conz20/Brightdesk-Pages', role: 'application', productName: 'Pages', visibility: 'public' },
    { fullName: 'conz20/Brightdesk-Sheets', role: 'application', productName: 'Sheets', visibility: 'private' }
  ]
};

function repository(fullName, { private: isPrivate = false, default_branch = 'main', archived = false } = {}) {
  const [owner, name] = fullName.split('/');
  return { full_name: fullName, name, owner: { login: owner }, private: isPrivate, default_branch, archived };
}

function fakeRunner({ login = 'conz20', repositories = [], error = null } = {}) {
  const calls = [];
  return {
    calls,
    run: async args => {
      calls.push(args);
      if (error) throw error;
      if (calls.length === 1) return { stdout: login + '\n' };
      if (calls.length === 2) return { stdout: JSON.stringify(repositories) };
      throw new Error('Unexpected GitHub request.');
    }
  };
}

test('checks the authenticated owner and reconciles every allowlisted repository', async () => {
  const fake = fakeRunner({
    repositories: [
      repository('conz20/Brightdesk-suite'),
      repository('conz20/Brightdesk-AI', { private: true }),
      repository('conz20/Brightdesk-Pages'),
      repository('conz20/Brightdesk-Sheets', { private: true })
    ]
  });

  const result = await checkBrightdeskPortfolio({ inventory, run: fake.run });

  assert.equal(result.status, 'complete');
  assert.equal(result.complete, true);
  assert.equal(result.expectedCount, 4);
  assert.equal(result.connectedCount, 4);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(fake.calls, [
    ['api', 'user', '--jq', '.login'],
    ['api', 'user/repos', '-F', 'affiliation=owner', '-F', 'per_page=100', '-F', 'page=1']
  ]);
});

test('reports missing, unexpected and configuration-drifted repositories without hiding them', async () => {
  const fake = fakeRunner({
    repositories: [
      repository('conz20/Brightdesk-suite'),
      repository('conz20/Brightdesk-AI', { private: true }),
      repository('conz20/Brightdesk-Pages', { private: true, default_branch: 'develop' }),
      repository('conz20/Brightdesk-Extra'),
      repository('conz20/Brightdesk-Sheets', { private: true, archived: true })
    ]
  });

  const result = await checkBrightdeskPortfolio({ inventory, run: fake.run });

  assert.equal(result.status, 'drift');
  assert.equal(result.complete, false);
  assert.ok(result.issues.some(item => item.type === 'visibility-mismatch' && item.repository === 'conz20/Brightdesk-Pages'));
  assert.ok(result.issues.some(item => item.type === 'default-branch-mismatch' && item.repository === 'conz20/Brightdesk-Pages'));
  assert.ok(result.issues.some(item => item.type === 'archived' && item.repository === 'conz20/Brightdesk-Sheets'));
  assert.ok(result.issues.some(item => item.type === 'missing' && item.repository === 'conz20/Brightdesk-Sheets'));
  assert.ok(result.issues.some(item => item.type === 'unexpected' && item.repository === 'conz20/Brightdesk-Extra'));
});

test('refuses to inspect repositories when the authenticated GitHub account is not conz20', async () => {
  const fake = fakeRunner({ login: 'another-account', repositories: [] });

  const result = await checkBrightdeskPortfolio({ inventory, run: fake.run });

  assert.equal(result.status, 'wrong-account');
  assert.equal(result.complete, false);
  assert.equal(result.identity, 'another-account');
  assert.equal(fake.calls.length, 1);
});

test('fails closed when the GitHub repository response is malformed', async () => {
  const fake = fakeRunner();
  fake.run = async args => {
    fake.calls.push(args);
    return fake.calls.length === 1
      ? { stdout: 'conz20\n' }
      : { stdout: '{not-json' };
  };

  const result = await checkBrightdeskPortfolio({ inventory, run: fake.run });

  assert.equal(result.status, 'unavailable');
  assert.equal(result.complete, false);
  assert.equal(result.repositories.length, 0);
});

test('does not expose raw GitHub errors or credentials in the result', async () => {
  const fake = fakeRunner({ error: new Error('private token=secret and HTTP 403') });

  const result = await checkBrightdeskPortfolio({ inventory, run: fake.run });

  assert.equal(result.status, 'unavailable');
  assert.equal(JSON.stringify(result).includes('secret'), false);
});
