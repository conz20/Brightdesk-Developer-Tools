import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const SAFE_OWNER = 'conz20';
const SAFE_REPOSITORY = /^[A-Za-z0-9_.-]+$/;
const SHA_PATTERN = /^[a-f0-9]{40}$/i;
const DEFAULT_PAGE_SIZE = 100;
const DEFAULT_MAX_PAGES = 50;

export class GitHubReviewRestError extends Error {
  constructor(kind, status = null, retryAt = null) {
    const messages = {
      'rate-limited': 'GitHub API rate limit reached.',
      forbidden: 'GitHub denied access to an approved repository resource.',
      'authentication-required': 'GitHub authentication is required.',
      'not-found-or-inaccessible': 'The approved GitHub resource was not found or is inaccessible.',
      unavailable: 'GitHub is temporarily unavailable.',
      'invalid-response': 'GitHub returned an invalid or incomplete response.',
      'pagination-limit-reached': 'GitHub result pagination exceeded the configured safety limit.'
    };
    super(messages[kind] ?? messages['invalid-response']);
    this.name = 'GitHubReviewRestError';
    this.kind = kind;
    this.status = status;
    this.retryAt = retryAt;
  }
}

function validateAllowlist(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new TypeError('allowlistedRepositories must be a non-empty array.');
  }
  const unique = new Set();
  for (const value of values) {
    if (typeof value !== 'string') {
      throw new TypeError('allowlistedRepositories contains an invalid repository.');
    }
    const [owner, name, ...extra] = value.split('/');
    if (extra.length || owner !== SAFE_OWNER
        || !SAFE_REPOSITORY.test(name || '')
        || name === '.' || name === '..') {
      throw new TypeError('allowlistedRepositories contains an invalid repository.');
    }
    if (unique.has(value)) throw new TypeError('allowlistedRepositories contains a duplicate repository.');
    unique.add(value);
  }
  return unique;
}

function statusFromError(error) {
  if (Number.isInteger(error?.status)) return error.status;
  if (Number.isInteger(error?.statusCode)) return error.statusCode;
  const message = String(error?.stderr ?? error?.message ?? '');
  const match = message.match(/HTTP\s+(\d{3})/i);
  return match ? Number(match[1]) : null;
}

function responseHeader(headers, name) {
  if (!headers || typeof headers !== 'object') return null;
  const key = Object.keys(headers).find(value => value.toLowerCase() === name.toLowerCase());
  return key ? String(headers[key]) : null;
}

function errorForStatus(status, headers = {}) {
  const remaining = responseHeader(headers, 'x-ratelimit-remaining');
  const retryAfter = responseHeader(headers, 'retry-after');
  const reset = responseHeader(headers, 'x-ratelimit-reset');
  if (status === 429 || (status === 403 && (remaining === '0' || Boolean(retryAfter)))) {
    return new GitHubReviewRestError(
      'rate-limited',
      status,
      reset && /^\d+$/.test(reset) ? Number(reset) : null
    );
  }
  if (status === 401) return new GitHubReviewRestError('authentication-required', status);
  if (status === 403) return new GitHubReviewRestError('forbidden', status);
  if (status === 404) return new GitHubReviewRestError('not-found-or-inaccessible', status);
  if (status !== null && status >= 500) return new GitHubReviewRestError('unavailable', status);
  return new GitHubReviewRestError('invalid-response', status);
}

async function runGitHubCli(args) {
  try {
    const result = await execFileAsync('gh', args, {
      encoding: 'utf8',
      timeout: 30_000,
      maxBuffer: 8 * 1024 * 1024,
      shell: false,
      windowsHide: true
    });
    return { stdout: result.stdout };
  } catch (error) {
    const status = statusFromError(error);
    if (status !== null) {
      const message = String(error?.stderr ?? error?.message ?? '');
      return {
        stdout: '',
        status,
        headers: /rate.?limit/i.test(message) ? { 'x-ratelimit-remaining': '0' } : {}
      };
    }
    throw new GitHubReviewRestError('unavailable');
  }
}

function parseIncludedResponse(stdout) {
  if (typeof stdout !== 'string' || stdout.length === 0) {
    throw new GitHubReviewRestError('invalid-response');
  }
  const separator = stdout.search(/\r?\n\r?\n/);
  if (separator < 0) throw new GitHubReviewRestError('invalid-response');
  const rawHeaders = stdout.slice(0, separator);
  const body = stdout.slice(separator).replace(/^\r?\n\r?\n/, '');
  const headerLines = rawHeaders.split(/\r?\n/);
  const statusMatch = headerLines.shift()?.match(/^HTTP\/\S+\s+(\d{3})(?:\s|$)/i);
  if (!statusMatch) throw new GitHubReviewRestError('invalid-response');

  const headers = {};
  for (const line of headerLines) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const name = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (name) headers[name] = value;
  }

  let data = null;
  if (body.trim()) {
    try {
      data = JSON.parse(body);
    } catch {
      throw new GitHubReviewRestError('invalid-response', Number(statusMatch[1]));
    }
  }
  return { status: Number(statusMatch[1]), headers, data };
}

function requireRepository(repository, allowlist) {
  if (typeof repository !== 'string' || !allowlist.has(repository)) {
    throw new TypeError('repository is not in the approved Brightdesk allowlist.');
  }
  const [owner, name] = repository.split('/');
  return { owner, name };
}

function requirePullRequestNumber(value) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new TypeError('pullRequestNumber must be a positive integer.');
  }
  return value;
}

function requireSha(value) {
  if (typeof value !== 'string' || !SHA_PATTERN.test(value)) {
    throw new TypeError('commit reference must be a 40-character SHA.');
  }
  return value.toLowerCase();
}

function requireBranch(value) {
  if (typeof value !== 'string' || !value
      || !/^[A-Za-z0-9._/-]+$/.test(value)
      || value.startsWith('/') || value.endsWith('/')
      || value.includes('//')
      || value.split('/').some(part => part === '.' || part === '..')) {
    throw new TypeError('branch name is invalid.');
  }
  return value;
}

function requireObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new GitHubReviewRestError('invalid-response');
  }
  return value;
}

/**
 * Restricted, read-only GitHub REST client for PR review evidence.
 *
 * It exposes only fixed GET endpoints for allowlisted Brightdesk repositories.
 * Response content is returned to the caller for in-memory normalization only;
 * callers must not persist PR text, raw logs, diffs or security finding details.
 */
export function createGitHubReviewRestClient({
  allowlistedRepositories,
  run = runGitHubCli,
  maxPages = DEFAULT_MAX_PAGES
} = {}) {
  const allowlist = validateAllowlist(allowlistedRepositories);
  if (typeof run !== 'function') throw new TypeError('run must be a function.');
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 100) {
    throw new TypeError('maxPages must be an integer between 1 and 100.');
  }

  async function request(path, query = null) {
    const args = ['api', '--method', 'GET', '--include', path];
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        args.push('-F', key + '=' + value);
      }
    }

    let response;
    try {
      const result = await run(args);
      if (result && Number.isInteger(result.status) && result.status !== 200) {
        throw errorForStatus(result.status, result.headers);
      }
      response = parseIncludedResponse(result?.stdout);
    } catch (error) {
      if (error instanceof GitHubReviewRestError) throw error;
      if (error?.kind === 'rate-limited') {
        throw new GitHubReviewRestError('rate-limited', error.status ?? 403, error.retryAt ?? null);
      }
      const status = statusFromError(error);
      if (status !== null) throw errorForStatus(status, error?.headers);
      throw new GitHubReviewRestError('unavailable');
    }

    if (response.status !== 200) {
      throw errorForStatus(response.status, response.headers);
    }
    return response.data;
  }

  async function readArrayPages(path, baseQuery, extract = value => value) {
    const values = [];
    for (let page = 1; page <= maxPages; page += 1) {
      const data = await request(path, {
        ...baseQuery,
        per_page: DEFAULT_PAGE_SIZE,
        page
      });
      const result = extract(data);
      if (!Array.isArray(result)) throw new GitHubReviewRestError('invalid-response');
      values.push(...result);
      if (result.length < DEFAULT_PAGE_SIZE) return values;
    }
    throw new GitHubReviewRestError('pagination-limit-reached');
  }

  function pullPath(repository, number) {
    const { owner, name } = requireRepository(repository, allowlist);
    requirePullRequestNumber(number);
    return '/repos/' + owner + '/' + name + '/pulls/' + number;
  }

  async function getPullRequest(repository, number) {
    const data = await request(pullPath(repository, number));
    return requireObject(data, 'pull request');
  }

  async function listReviews(repository, number) {
    return readArrayPages(pullPath(repository, number) + '/reviews', {});
  }

  async function listCheckRuns(repository, commitSha) {
    const { owner, name } = requireRepository(repository, allowlist);
    const sha = requireSha(commitSha);
    return readArrayPages(
      '/repos/' + owner + '/' + name + '/commits/' + sha + '/check-runs',
      {},
      data => {
        requireObject(data, 'check runs');
        if (!Number.isSafeInteger(data.total_count) || data.total_count < 0) {
          throw new GitHubReviewRestError('invalid-response');
        }
        return data.check_runs;
      }
    );
  }

  async function getCombinedStatus(repository, commitSha) {
    const { owner, name } = requireRepository(repository, allowlist);
    const sha = requireSha(commitSha);
    const data = requireObject(
      await request('/repos/' + owner + '/' + name + '/commits/' + sha + '/status'),
      'combined commit status'
    );
    if (!Array.isArray(data.statuses)) throw new GitHubReviewRestError('invalid-response');
    return data;
  }

  async function listBranchRules(repository, branch) {
    const { owner, name } = requireRepository(repository, allowlist);
    const ref = encodeURIComponent(requireBranch(branch));
    return readArrayPages(
      '/repos/' + owner + '/' + name + '/rules/branches/' + ref,
      {}
    );
  }

  async function getBranchProtection(repository, branch) {
    const { owner, name } = requireRepository(repository, allowlist);
    const ref = encodeURIComponent(requireBranch(branch));
    const path = '/repos/' + owner + '/' + name + '/branches/' + ref + '/protection';
    try {
      const data = await request(path);
      return requireObject(data, 'branch protection');
    } catch (error) {
      // GitHub returns 404 when classic branch protection is not configured.
      // Access-denied and all other failures remain unknown and fail closed.
      if (error instanceof GitHubReviewRestError
          && error.kind === 'not-found-or-inaccessible'
          && error.status === 404) {
        return null;
      }
      throw error;
    }
  }

  async function listCodeScanningAlerts(repository, pullRequestNumber) {
    const { owner, name } = requireRepository(repository, allowlist);
    const number = requirePullRequestNumber(pullRequestNumber);
    return readArrayPages(
      '/repos/' + owner + '/' + name + '/code-scanning/alerts',
      { pr: number, state: 'open' }
    );
  }

  async function listChangedFiles(repository, pullRequestNumber) {
    const number = requirePullRequestNumber(pullRequestNumber);
    const rows = await readArrayPages(pullPath(repository, number) + '/files', {});
    const statuses = new Set(['added', 'removed', 'modified', 'renamed', 'copied', 'changed', 'unchanged']);
    return rows.map(file => {
      if (!file || typeof file !== 'object' || Array.isArray(file)
          || typeof file.filename !== 'string' || file.filename.length < 1 || file.filename.length > 1024
          || /[\\u0000-\\u001f\\u007f]/.test(file.filename)
          || typeof file.status !== 'string' || !statuses.has(file.status)
          || !Number.isSafeInteger(file.additions) || file.additions < 0
          || !Number.isSafeInteger(file.deletions) || file.deletions < 0) {
        throw new Error('changed-file evidence is incomplete.');
      }
      return {
        filename: file.filename,
        status: file.status,
        additions: file.additions,
        deletions: file.deletions
      };
    });
  }

  return Object.freeze({
    getPullRequest,
    listReviews,
    listCheckRuns,
    getCombinedStatus,
    listBranchRules,
    getBranchProtection,
    listCodeScanningAlerts,
    listChangedFiles
  });
}
