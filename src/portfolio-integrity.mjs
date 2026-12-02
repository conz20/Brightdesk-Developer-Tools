import { validateRepositoryAllowlist } from './repository-allowlist.mjs';

const OWNER = 'conz20';
const DEFAULT_BRANCH = 'main';
const BRIGHTDESK_NAME = /^Brightdesk-/i;

function safeIdentity(value) {
  if (typeof value !== 'string') return null;
  const login = value.trim();
  return /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37})$/.test(login) ? login : null;
}

function safeFailure(identity = null, expectedCount = 0) {
  return Object.freeze({
    status: 'unavailable',
    complete: false,
    identity,
    expectedCount,
    connectedCount: 0,
    repositories: [],
    issues: [],
    message: 'GitHub portfolio information could not be verified. Check authentication, access and rate limits.'
  });
}

function parseRepositoryResponse(stdout) {
  if (typeof stdout !== 'string' || stdout.length === 0) {
    throw new Error('empty response');
  }
  let parsed;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new Error('invalid response');
  }
  if (!Array.isArray(parsed)) throw new Error('invalid response shape');
  const records = parsed.every(Array.isArray) ? parsed.flat() : parsed;
  if (!records.every(value => value && typeof value === 'object' && !Array.isArray(value))) {
    throw new Error('invalid response shape');
  }
  return records;
}

function normalizeRemoteRepository(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || typeof value.full_name !== 'string'
      || typeof value.name !== 'string'
      || !value.owner || typeof value.owner.login !== 'string'
      || typeof value.private !== 'boolean'
      || typeof value.archived !== 'boolean'
      || typeof value.default_branch !== 'string') {
    throw new Error('invalid repository record');
  }
  if (value.full_name.toLowerCase() !== (value.owner.login + '/' + value.name).toLowerCase()) {
    throw new Error('repository owner and full name do not match');
  }
  return {
    fullName: value.full_name,
    name: value.name,
    owner: value.owner.login,
    visibility: value.private ? 'private' : 'public',
    archived: value.archived,
    defaultBranch: value.default_branch
  };
}

function frozenResult({ status, identity, expectedCount, repositories, issues, message }) {
  return Object.freeze({
    status,
    complete: status === 'complete',
    identity,
    expectedCount,
    connectedCount: repositories.filter(item => item.status === 'connected').length,
    repositories: repositories.map(item => Object.freeze({ ...item })),
    issues: issues.map(item => Object.freeze({ ...item })),
    ...(message ? { message } : {})
  });
}

/**
 * Reconcile the checked-in Brightdesk repository allowlist against the live
 * repositories owned by conz20. Uses only two fixed GitHub CLI GET requests.
 * It never changes repositories, settings, branches, pull requests or files.
 */
export async function checkBrightdeskPortfolio({ inventory, run } = {}) {
  const approved = validateRepositoryAllowlist(inventory, { expectedOwner: OWNER });
  if (typeof run !== 'function') throw new TypeError('run must be a GitHub CLI runner function.');

  let identity;
  try {
    const identityResponse = await run(['api', 'user', '--jq', '.login']);
    identity = safeIdentity(identityResponse?.stdout);
  } catch {
    return safeFailure(null, approved.repositories.length);
  }

  if (!identity) return safeFailure(null, approved.repositories.length);
  if (identity.toLowerCase() !== OWNER.toLowerCase()) {
    return frozenResult({
      status: 'wrong-account',
      identity,
      expectedCount: approved.repositories.length,
      repositories: [],
      issues: [{ type: 'wrong-account', expected: OWNER, actual: identity }],
      message: 'The authenticated GitHub account is not the approved Brightdesk owner.'
    });
  }

  let remote;
  try {
    const response = await run([
      'api',
      '--paginate',
      '--slurp',
      'user/repos',
      '-F', 'affiliation=owner',
      '-F', 'per_page=100'
    ]);
    remote = parseRepositoryResponse(response?.stdout).map(normalizeRemoteRepository);
  } catch {
    return safeFailure(identity, approved.repositories.length);
  }

  const remoteBrightdesk = remote.filter(item =>
    item.owner.toLowerCase() === OWNER.toLowerCase() && BRIGHTDESK_NAME.test(item.name)
  );
  const remoteByName = new Map();
  for (const item of remoteBrightdesk) {
    const key = item.fullName.toLowerCase();
    if (remoteByName.has(key)) return safeFailure(identity);
    remoteByName.set(key, item);
  }

  const expectedNames = new Set(approved.repositories.map(item => item.fullName.toLowerCase()));
  const checked = [];
  const issues = [];

  for (const expected of approved.repositories) {
    const key = expected.fullName.toLowerCase();
    const actual = remoteByName.get(key);
    if (!actual) {
      const issue = { type: 'missing', repository: expected.fullName };
      issues.push(issue);
      checked.push({ repository: expected.fullName, status: 'missing' });
      continue;
    }

    let state = 'connected';
    if (actual.archived) {
      state = 'archived';
      issues.push({ type: 'archived', repository: expected.fullName });
    }
    if (actual.visibility !== expected.visibility) {
      state = 'drift';
      issues.push({
        type: 'visibility-mismatch',
        repository: expected.fullName,
        expected: expected.visibility,
        actual: actual.visibility
      });
    }
    if (actual.defaultBranch !== DEFAULT_BRANCH) {
      state = 'drift';
      issues.push({
        type: 'default-branch-mismatch',
        repository: expected.fullName,
        expected: DEFAULT_BRANCH,
        actual: actual.defaultBranch
      });
    }
    if (state === 'connected') {
      checked.push({ repository: expected.fullName, status: state, role: expected.role });
    } else {
      checked.push({ repository: expected.fullName, status: state, role: expected.role });
    }
  }

  for (const actual of remoteBrightdesk) {
    if (!expectedNames.has(actual.fullName.toLowerCase())) {
      issues.push({ type: 'unexpected', repository: actual.fullName });
    }
  }

  return frozenResult({
    status: issues.length === 0 ? 'complete' : 'drift',
    identity,
    expectedCount: approved.repositories.length,
    repositories: checked,
    issues,
    message: issues.length === 0
      ? 'All approved Brightdesk repositories are present, accessible, unarchived and aligned with the inventory.'
      : 'Portfolio differences were found. Review the listed items; no repository was changed.'
  });
}
