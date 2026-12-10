const DEFAULT_PAGE_SIZE = 100;
const DEFAULT_MAX_PAGES = 50;
const SHA_PATTERN = /^[0-9a-f]{40}$/i;

export class GitHubReadError extends Error {
  constructor(kind, status = null, retryAt = null) {
    super(kind === 'rate-limited'
      ? 'GitHub API rate limit reached.'
      : kind === 'forbidden'
        ? 'GitHub denied access to an approved repository.'
        : kind === 'authentication-required'
          ? 'GitHub authentication is required.'
          : kind === 'not-found-or-inaccessible'
            ? 'The approved repository or resource was not found or is inaccessible.'
            : kind === 'network-unavailable'
              ? 'GitHub could not be reached.'
              : kind === 'repository-not-allowlisted'
                ? 'The repository is not in the approved Brightdesk allowlist.'
                : kind === 'invalid-pull-request-data'
                  ? 'GitHub returned incomplete or invalid pull-request data.'
                  : kind === 'invalid-issue-data'
                    ? 'GitHub returned incomplete or invalid issue data.'
                    : 'GitHub returned an invalid or unavailable response.');
    this.name = 'GitHubReadError';
    this.kind = kind;
    this.status = status;
    this.retryAt = retryAt;
  }
}

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validateRepositoryName(repository) {
  if (typeof repository !== 'string') return false;
  const parts = repository.split('/');
  return parts.length === 2
    && /^[A-Za-z0-9_.-]+$/.test(parts[0])
    && /^[A-Za-z0-9_.-]+$/.test(parts[1])
    && parts[0] === 'conz20'
    && parts[1] !== '.'
    && parts[1] !== '..';
}

function validateAllowlist(repositories) {
  if (!Array.isArray(repositories) || repositories.length === 0) {
    throw new TypeError('A non-empty Brightdesk repository allowlist is required.');
  }

  const seen = new Set();
  const names = [];
  for (const repository of repositories) {
    if (!validateRepositoryName(repository)) {
      throw new TypeError('The Brightdesk allowlist contains an invalid repository identifier.');
    }
    const key = repository.toLowerCase();
    if (seen.has(key)) {
      throw new TypeError('The Brightdesk allowlist contains a duplicate repository.');
    }
    seen.add(key);
    names.push(repository);
  }
  return names;
}

function responseHeader(headers, name) {
  if (!headers || typeof headers !== 'object') return null;
  const key = Object.keys(headers).find(candidate => candidate.toLowerCase() === name.toLowerCase());
  return key ? String(headers[key]) : null;
}

function apiError(response) {
  const status = Number.isInteger(response?.status) ? response.status : null;
  const remaining = responseHeader(response?.headers, 'x-ratelimit-remaining');
  const retryAfter = responseHeader(response?.headers, 'retry-after');
  const reset = responseHeader(response?.headers, 'x-ratelimit-reset');
  const isRateLimited = status === 429
    || (status === 403 && (remaining === '0' || Boolean(retryAfter)));

  if (isRateLimited) {
    const retryAt = reset && /^\d+$/.test(reset) ? Number(reset) : null;
    return new GitHubReadError('rate-limited', status, retryAt);
  }
  if (status === 401) return new GitHubReadError('authentication-required', status);
  if (status === 403) return new GitHubReadError('forbidden', status);
  if (status === 404) return new GitHubReadError('not-found-or-inaccessible', status);
  if (status !== null && status >= 500) return new GitHubReadError('github-unavailable', status);
  return new GitHubReadError('invalid-api-response', status);
}

function canonicalTimestamp(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function normalizePullRequest(repository, value) {
  if (!isRecord(value)
      || !Number.isInteger(value.number)
      || value.number < 1
      || value.state !== 'open'
      || value.html_url !== 'https://github.com/' + repository + '/pull/' + value.number
      || typeof value.draft !== 'boolean'
      || !isRecord(value.user)
      || typeof value.user.login !== 'string'
      || !value.user.login
      || !isRecord(value.head)
      || typeof value.head.sha !== 'string'
      || !SHA_PATTERN.test(value.head.sha)
      || typeof value.head.ref !== 'string'
      || !value.head.ref
      || !isRecord(value.base)
      || typeof value.base.ref !== 'string'
      || !value.base.ref
      || !canonicalTimestamp(value.created_at)
      || !canonicalTimestamp(value.updated_at)) {
    throw new GitHubReadError('invalid-pull-request-data', 200);
  }

  return {
    repository,
    number: value.number,
    url: value.html_url,
    headSha: value.head.sha.toLowerCase(),
    headBranch: value.head.ref,
    baseBranch: value.base.ref,
    draft: value.draft,
    author: value.user.login,
    createdAt: value.created_at,
    updatedAt: value.updated_at
  };
}

function normalizeIssue(repository, value) {
  if (isRecord(value) && Object.hasOwn(value, 'pull_request')) return null;
  if (!isRecord(value)
      || !Number.isSafeInteger(value.number)
      || value.number < 1
      || value.state !== 'open'
      || value.html_url !== 'https://github.com/' + repository + '/issues/' + value.number
      || typeof value.title !== 'string'
      || !value.title.trim()
      || value.title.length > 500
      || !canonicalTimestamp(value.created_at)
      || !canonicalTimestamp(value.updated_at)
      || Date.parse(value.updated_at) < Date.parse(value.created_at)
      || !Array.isArray(value.labels)
      || !value.labels.every(label => isRecord(label) && typeof label.name === 'string'
        && label.name.trim() && label.name.length <= 100)
      || !Number.isSafeInteger(value.comments)
      || value.comments < 0) {
    throw new GitHubReadError('invalid-issue-data', 200);
  }

  return {
    repository,
    number: value.number,
    title: value.title,
    url: value.html_url,
    state: value.state,
    createdAt: value.created_at,
    updatedAt: value.updated_at,
    labels: value.labels.map(label => label.name.trim()),
    comments: value.comments
  };
}

/**
 * Read-only GitHub pull-request queue adapter.
 *
 * The injected request function is called only with method GET and fixed
 * GitHub REST paths. It must return { status, data, headers }. No PR content
 * is executed, and titles/descriptions/comments/diffs are never copied into
 * the queue records or dashboard-history records.
 */
export function createGitHubReadOnlyClient({
  allowlistedRepositories,
  request,
  maxPages = DEFAULT_MAX_PAGES
} = {}) {
  const repositories = validateAllowlist(allowlistedRepositories);
  if (typeof request !== 'function') {
    throw new TypeError('A read-only GitHub request adapter is required.');
  }
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 100) {
    throw new TypeError('maxPages must be between 1 and 100.');
  }

  async function requestPage(path, query) {
    let response;
    try {
      response = await request({ method: 'GET', path, query: { ...query } });
    } catch {
      throw new GitHubReadError('network-unavailable');
    }

    if (!isRecord(response) || response.status !== 200 || !Array.isArray(response.data)) {
      throw apiError(response);
    }
    return response.data;
  }

  async function listOpenPullRequests(repository) {
    if (!repositories.includes(repository)) {
      throw new GitHubReadError('repository-not-allowlisted');
    }

    const [owner, name] = repository.split('/');
    const path = '/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(name) + '/pulls';
    const pullRequests = [];
    let pages = 0;

    for (let page = 1; page <= maxPages; page += 1) {
      const data = await requestPage(path, {
        state: 'open',
        per_page: DEFAULT_PAGE_SIZE,
        page
      });
      pages = page;
      pullRequests.push(...data.map(item => normalizePullRequest(repository, item)));

      if (data.length < DEFAULT_PAGE_SIZE) {
        return { repository, pullRequests, pages, complete: true };
      }
    }

    throw new GitHubReadError('pagination-limit-reached');
  }

  async function listOpenIssues(repository) {
    if (!repositories.includes(repository)) {
      throw new GitHubReadError('repository-not-allowlisted');
    }

    const [owner, name] = repository.split('/');
    const path = '/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(name) + '/issues';
    const issues = [];
    let pages = 0;

    for (let page = 1; page <= maxPages; page += 1) {
      const data = await requestPage(path, {
        state: 'open',
        per_page: DEFAULT_PAGE_SIZE,
        page
      });
      pages = page;
      issues.push(...data.map(item => normalizeIssue(repository, item)).filter(Boolean));

      if (data.length < DEFAULT_PAGE_SIZE) {
        return { repository, issues, pages, complete: true };
      }
    }

    throw new GitHubReadError('pagination-limit-reached');
  }

  async function listPortfolioOpenIssues() {
    const results = [];
    const issues = [];
    let complete = true;
    let stopAfterRateLimit = false;

    for (const repository of repositories) {
      if (stopAfterRateLimit) {
        results.push({
          repository,
          complete: false,
          issues: [],
          error: { kind: 'rate-limited', status: 403, retryAt: null }
        });
        complete = false;
        continue;
      }

      try {
        const result = await listOpenIssues(repository);
        results.push(result);
        issues.push(...result.issues);
      } catch (error) {
        const safeError = error instanceof GitHubReadError
          ? error
          : new GitHubReadError('invalid-api-response');
        results.push({
          repository,
          complete: false,
          issues: [],
          error: {
            kind: safeError.kind,
            status: safeError.status,
            retryAt: safeError.retryAt
          }
        });
        complete = false;
        if (safeError.kind === 'rate-limited') stopAfterRateLimit = true;
      }
    }

    return { complete, repositories: results, issues };
  }

  async function listPortfolioOpenPullRequests() {
    const results = [];
    const pullRequests = [];
    let complete = true;
    let stopAfterRateLimit = false;

    for (const repository of repositories) {
      if (stopAfterRateLimit) {
        results.push({
          repository,
          complete: false,
          pullRequests: [],
          error: { kind: 'rate-limited', status: 403, retryAt: null }
        });
        complete = false;
        continue;
      }

      try {
        const result = await listOpenPullRequests(repository);
        results.push(result);
        pullRequests.push(...result.pullRequests);
      } catch (error) {
        const safeError = error instanceof GitHubReadError
          ? error
          : new GitHubReadError('invalid-api-response');
        results.push({
          repository,
          complete: false,
          pullRequests: [],
          error: {
            kind: safeError.kind,
            status: safeError.status,
            retryAt: safeError.retryAt
          }
        });
        complete = false;
        if (safeError.kind === 'rate-limited') stopAfterRateLimit = true;
      }
    }

    return { complete, repositories: results, pullRequests };
  }

  return Object.freeze({
    listOpenPullRequests,
    listPortfolioOpenPullRequests,
    listOpenIssues,
    listPortfolioOpenIssues
  });
}
