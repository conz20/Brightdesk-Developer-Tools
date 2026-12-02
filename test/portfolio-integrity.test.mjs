import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkBrightdeskPortfolio } from '../src/portfolio-integrity.mjs';
import { loadBrightdeskRepositoryAllowlist } from '../src/brightdesk-dashboard-history.mjs';

const inventory = loadBrightdeskRepositoryAllowlist();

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
  const remote = inventory.repositories.map(item => repository(item.fullName, { private: item.visibility === 'private' }));
  const fake = fakeRunner({ repositories: remote });

  const result = await checkBrightdeskPortfolio({ inventory, run: fake.run });

  assert.equal(result.status, 'complete');
  assert.equal(result.complete, true);
  assert.equal(result.expectedCount, 29);
  assert.equal(result.connectedCount, 29);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(fake.calls, [
    ['api', 'user', '--jq', '.login'],
    ['api', '--paginate', '--slurp', 'user/repos', '-F', 'affiliation=owner', '-F', 'per_page=100']
  ]);
});

test('reports missing, unexpected and configuration-drifted repositories without hiding them', async () => {
  const remote = inventory.repositories
    .filter(item => item.fullName !== 'conz20/Brightdesk-Voice')
    .map(item => {
      if (item.fullName === 'conz20/Brightdesk-Pages') return repository(item.fullName, { private: true, default_branch: 'develop' });
      if (item.fullName === 'conz20/Brightdesk-Sheets') return repository(item.fullName, { private: item.visibility === 'private', archived: true });
      return repository(item.fullName, { private: item.visibility === 'private' });
    });
  remote.push(repository('conz20/Brightdesk-Extra'));
  const fake = fakeRunner({ repositories: remote });

  const result = await checkBrightdeskPortfolio({ inventory, run: fake.run });

  assert.equal(result.status, 'drift');
  assert.equal(result.complete, false);
  assert.ok(result.issues.some(item => item.type === 'visibility-mismatch' && item.repository === 'conz20/Brightdesk-Pages'));
  assert.ok(result.issues.some(item => item.type === 'default-branch-mismatch' && item.repository === 'conz20/Brightdesk-Pages'));
  assert.ok(result.issues.some(item => item.type === 'archived' && item.repository === 'conz20/Brightdesk-Sheets'));
  assert.ok(result.issues.some(item => item.type === 'unexpected' && item.repository === 'conz20/Brightdesk-Extra'));
});

test('fails closed when a repository full name disagrees with its owner identity', async () => {
  const remote = inventory.repositories.map(item => repository(item.fullName, { private: item.visibility === 'private' }));
  remote[0] = { ...remote[0], owner: { login: 'another-account' } };
  const fake = fakeRunner({ repositories: remote });

  const result = await checkBrightdeskPortfolio({ inventory, run: fake.run });

  assert.equal(result.status, 'unavailable');
  assert.equal(result.complete, false);
  assert.equal(result.connectedCount, 0);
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

test('portfolio-check reuses the existing dashboard allowlist import exactly once', () => {
  const source = readFileSync(new URL('../bin/brightdesk-dev.mjs', import.meta.url), 'utf8');
  const statements = source.match(/^import\\s+\\{([^}]+)\\}\\s+from\\s+['"]\\.\\.\\/src\\/brightdesk-dashboard-history\\.mjs['"];?$/gm) ?? [];
  const declarations = statements.filter(statement => {
    const names = statement.match(/^import\\s+\\{([^}]+)\\}/)?.[1] ?? '';
    return names.split(',').map(name => name.trim()).includes('loadBrightdeskRepositoryAllowlist');
  });
  assert.equal(declarations.length, 1);
});
