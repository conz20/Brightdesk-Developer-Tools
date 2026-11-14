import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const SAFE_OWNER = 'conz20';
const SAFE_REPOSITORY = /^[A-Za-z0-9_.-]+$/;
const DEFAULT_MAX_PAGES = 50;

const REVIEW_THREAD_QUERY = [
  'query BrightdeskReviewThreads($owner: String!, $name: String!, $number: Int!, $cursor: String) {',
  '  repository(owner: $owner, name: $name) {',
  '    pullRequest(number: $number) {',
  '      reviewThreads(first: 100, after: $cursor) {',
  '        nodes { isResolved isOutdated }',
  '        pageInfo { hasNextPage endCursor }',
  '      }',
  '    }',
  '  }',
  '}'
].join('\n');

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
    if (unique.has(value)) {
      throw new TypeError('allowlistedRepositories contains a duplicate repository.');
    }
    unique.add(value);
  }
  return unique;
}

async function runGitHubCli(args) {
  try {
    const result = await execFileAsync('gh', args, {
      encoding: 'utf8',
      timeout: 30_000,
      maxBuffer: 2 * 1024 * 1024,
      shell: false,
      windowsHide: true
    });
    return { stdout: result.stdout };
  } catch {
    throw new Error('GitHub GraphQL query failed; check that gh is installed and authenticated.');
  }
}

function parseResponse(stdout) {
  if (typeof stdout !== 'string' || stdout.length === 0) {
    throw new Error('GitHub GraphQL query failed; response was empty.');
  }
  let response;
  try {
    response = JSON.parse(stdout);
  } catch {
    throw new Error('GitHub GraphQL query failed; response was invalid JSON.');
  }
  if (!response || typeof response !== 'object' || Array.isArray(response)
      || (Array.isArray(response.errors) && response.errors.length > 0)) {
    throw new Error('GitHub GraphQL query failed.');
  }
  return response;
}

function validateThreadPage(response) {
  const page = response?.data?.repository?.pullRequest?.reviewThreads;
  if (!page || typeof page !== 'object' || Array.isArray(page)
      || !Array.isArray(page.nodes)
      || !page.pageInfo || typeof page.pageInfo !== 'object'
      || typeof page.pageInfo.hasNextPage !== 'boolean') {
    throw new Error('GitHub returned an incomplete review-thread response.');
  }

  for (const node of page.nodes) {
    if (!node || typeof node !== 'object' || Array.isArray(node)
        || typeof node.isResolved !== 'boolean'
        || typeof node.isOutdated !== 'boolean') {
      throw new Error('GitHub returned an invalid review-thread node.');
    }
  }
  return page;
}

/**
 * Read resolved/unresolved review-thread counts with one fixed GraphQL query.
 *
 * The query requests only isResolved/isOutdated flags and pagination metadata.
 * It never requests comment bodies, paths, diff hunks or other PR content.
 * This is a read-only GraphQL query (no mutation fields).
 */
export function createGitHubReviewThreadReader({
  allowlistedRepositories,
  run = runGitHubCli,
  maxPages = DEFAULT_MAX_PAGES
} = {}) {
  const allowlist = validateAllowlist(allowlistedRepositories);
  if (typeof run !== 'function') throw new TypeError('run must be a function.');
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 100) {
    throw new TypeError('maxPages must be an integer between 1 and 100.');
  }

  async function list(repository, pullRequestNumber) {
    if (typeof repository !== 'string' || !allowlist.has(repository)) {
      throw new Error('repository is not in the approved Brightdesk allowlist.');
    }
    if (!Number.isSafeInteger(pullRequestNumber) || pullRequestNumber < 1) {
      throw new TypeError('pullRequestNumber must be a positive integer.');
    }

    const [owner, name] = repository.split('/');
    let cursor = null;
    const seenCursors = new Set();
    let total = 0;
    let unresolved = 0;
    let resolved = 0;
    let outdated = 0;

    for (let pageNumber = 1; pageNumber <= maxPages; pageNumber += 1) {
      const args = [
        'api',
        'graphql',
        '-f', 'query=' + REVIEW_THREAD_QUERY,
        '-F', 'owner=' + owner,
        '-F', 'name=' + name,
        '-F', 'number=' + pullRequestNumber
      ];
      if (cursor !== null) args.push('-F', 'cursor=' + cursor);

      let result;
      try {
        result = await run(args);
      } catch (error) {
        if (error?.kind === 'rate-limited') throw error;
        throw new Error('GitHub GraphQL query failed; check access to the approved repository.');
      }

      const response = parseResponse(result?.stdout);
      const page = validateThreadPage(response);
      for (const node of page.nodes) {
        total += 1;
        if (node.isResolved) resolved += 1;
        else unresolved += 1;
        if (node.isOutdated) outdated += 1;
      }

      if (!page.pageInfo.hasNextPage) {
        return {
          repository,
          pullRequestNumber,
          total,
          unresolved,
          resolved,
          outdated,
          complete: true
        };
      }

      const nextCursor = page.pageInfo.endCursor;
      if (typeof nextCursor !== 'string' || !nextCursor.trim()) {
        throw new Error('GitHub returned a missing review-thread pagination cursor.');
      }
      if (seenCursors.has(nextCursor)) {
        throw new Error('GitHub returned a repeated pagination cursor.');
      }
      seenCursors.add(nextCursor);
      cursor = nextCursor;
    }

    throw new Error('GitHub review-thread pagination exceeded the configured page limit.');
  }

  return Object.freeze({ list });
}
