import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const SAFE_OWNER = 'conz20';
const SAFE_REPOSITORY = /^[A-Za-z0-9_.-]+$/;
const QUERY_KEYS = ['state', 'per_page', 'page'];

function statusFromError(error) {
  if (Number.isInteger(error?.status)) return error.status;
  if (Number.isInteger(error?.statusCode)) return error.statusCode;
  const message = String(error?.stderr ?? error?.stdout ?? error?.message ?? '');
  const match = message.match(/HTTP\s+(\d{3})/i);
  return match ? Number(match[1]) : null;
}

export async function runGitHubCli(args) {
  try {
    const result = await execFileAsync('gh', args, {
      encoding: 'utf8',
      timeout: 30_000,
      maxBuffer: 4 * 1024 * 1024,
      shell: false,
      windowsHide: true
    });
    return { stdout: result.stdout };
  } catch (error) {
    const stdout = typeof error?.stdout === 'string' ? error.stdout : '';
    if (/^HTTP\/\S+\s+\d{3}/i.test(stdout)) {
      return { stdout, stderr: typeof error?.stderr === 'string' ? error.stderr : '' };
    }
    const status = statusFromError(error);
    if (status !== null && status >= 400 && status < 600) {
      const message = [error?.stderr, error?.stdout, error?.message].filter(Boolean).join(' ');
      const headers = {};
      const remaining = message.match(/x-ratelimit-remaining\s*:\s*(\d+)/i);
      const reset = message.match(/x-ratelimit-reset\s*:\s*(\d+)/i);
      const retryAfter = message.match(/retry-after\s*:\s*(\d+)/i);
      if (remaining) headers['x-ratelimit-remaining'] = remaining[1];
      if (reset) headers['x-ratelimit-reset'] = reset[1];
      if (retryAfter) headers['retry-after'] = retryAfter[1];
      return {
        status,
        data: null,
        headers,
        stderr: message
      };
    }
    throw new Error('GitHub CLI request failed; check that gh is installed and authenticated.');
  }
}

function parseIncludedResponse(stdout) {
  if (typeof stdout !== 'string' || stdout.length === 0) {
    throw new Error('GitHub CLI returned an empty HTTP response.');
  }

  const separator = stdout.search(/\r?\n\r?\n/);
  if (separator < 0) throw new Error('GitHub CLI returned an invalid HTTP response.');
  const rawHeaders = stdout.slice(0, separator);
  const body = stdout.slice(separator).replace(/^\r?\n\r?\n/, '');
  const headerLines = rawHeaders.split(/\r?\n/);
  const statusMatch = headerLines.shift()?.match(/^HTTP\/\S+\s+(\d{3})(?:\s|$)/i);
  if (!statusMatch) throw new Error('GitHub CLI returned an invalid HTTP status line.');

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
      throw new Error('GitHub CLI returned a non-JSON response body.');
    }
  }
  return { status: Number(statusMatch[1]), data, headers };
}

function validateAllowlist(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new TypeError('allowlistedRepositories must be a non-empty array.');
  }
  const unique = new Set();
  for (const value of values) {
    if (typeof value !== 'string') throw new TypeError('allowlistedRepositories contains an invalid repository.');
    const [owner, name, ...extra] = value.split('/');
    if (extra.length || owner !== SAFE_OWNER || !SAFE_REPOSITORY.test(name || '') || name === '.' || name === '..') {
      throw new TypeError('allowlistedRepositories contains an invalid repository.');
    }
    if (unique.has(value)) throw new TypeError('allowlistedRepositories contains a duplicate repository.');
    unique.add(value);
  }
  return unique;
}

function validateQueueRequest({ method, path, query }, allowlist) {
  if (method !== 'GET') throw new Error('GitHub issue and pull-request queue transport is GET-only.');
  if (typeof path !== 'string') throw new TypeError('GitHub queue path must be a string.');
  const match = /^\/repos\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/(pulls|issues)$/.exec(path);
  if (!match || match[1] !== SAFE_OWNER) {
    throw new Error('only the approved pull-request or issue queue endpoint is allowed.');
  }
  const repository = match[1] + '/' + match[2];
  if (!allowlist.has(repository)) {
    throw new Error('GitHub request repository is outside the approved Brightdesk allowlist.');
  }
  if (!query || typeof query !== 'object' || Array.isArray(query)
      || Object.keys(query).length !== QUERY_KEYS.length
      || QUERY_KEYS.some(key => !Object.hasOwn(query, key))) {
    throw new TypeError('GitHub issue and pull-request queue query contains missing or unsupported fields.');
  }
  if (query.state !== 'open'
      || !Number.isInteger(query.per_page) || query.per_page < 1 || query.per_page > 100
      || !Number.isInteger(query.page) || query.page < 1) {
    throw new TypeError('GitHub issue and pull-request queue query values are invalid.');
  }
  return { repository, query };
}

/**
 * A narrow GET-only transport for the Brightdesk issue and open-PR queues.
 * It allows only /repos/conz20/<allowlisted-repository>/{issues|pulls} and a
 * fixed, validated pagination query. No arbitrary endpoint or write method is exposed.
 */
export function createGitHubCliReadOnlyRequest({ allowlistedRepositories, run = runGitHubCli } = {}) {
  const allowlist = validateAllowlist(allowlistedRepositories);
  if (typeof run !== 'function') throw new TypeError('run must be a GitHub CLI runner function.');

  return async function request(input) {
    const validated = validateQueueRequest(input, allowlist);
    const args = [
      'api',
      '--include',
      validated.path ?? input.path,
      '-F', 'state=open',
      '-F', 'per_page=' + validated.query.per_page,
      '-F', 'page=' + validated.query.page
    ];
    let response;
    try {
      response = await run(args);
    } catch (error) {
      const status = statusFromError(error);
      if (status === null || status < 400 || status > 599) {
        throw new Error('GitHub CLI request failed; check that gh is installed and authenticated.');
      }
      const message = [error?.stderr, error?.stdout, error?.message].filter(Boolean).join(' ');
      const headers = {};
      if (/rate.?limit/i.test(message) || error?.kind === 'rate-limited') {
        headers['x-ratelimit-remaining'] = '0';
      }
      if (Number.isSafeInteger(error?.retryAt) && error.retryAt > 0) {
        headers['x-ratelimit-reset'] = String(error.retryAt);
      }
      return { status, data: null, headers };
    }
    if (response && Number.isInteger(response.status) && response.status >= 400) {
      return {
        status: response.status,
        data: null,
        headers: response.headers ?? {}
      };
    }
    return parseIncludedResponse(response?.stdout);
  };
}
