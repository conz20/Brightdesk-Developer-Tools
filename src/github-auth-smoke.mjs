import { runGitHubCli } from './github-cli-request.mjs';

const OWNER = 'conz20';
const SAFE_REPOSITORY = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/;

function validateRepositories(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new TypeError('allowlistedRepositories must be a non-empty array.');
  }
  const seen = new Set();
  for (const value of values) {
    if (typeof value !== 'string') {
      throw new TypeError('The repository allowlist contains an invalid repository.');
    }
    const [owner, name, ...extra] = value.split('/');
    if (extra.length || owner !== OWNER || !SAFE_REPOSITORY.test(name || '') ||
        name === '.' || name === '..') {
      throw new TypeError('Every repository must use the approved owner conz20.');
    }
    const key = value.toLowerCase();
    if (seen.has(key)) throw new TypeError('The repository allowlist contains a duplicate repository.');
    seen.add(key);
  }
  return [...values];
}

function statusFromError(error) {
  if (Number.isInteger(error?.status)) return error.status;
  if (Number.isInteger(error?.statusCode)) return error.statusCode;
  const message = String(error?.stderr ?? error?.stdout ?? error?.message ?? '');
  const match = message.match(/HTTP(?:\/\S+)?\s+(\d{3})/i);
  return match ? Number(match[1]) : null;
}

function responseHeader(error, name) {
  const headers = error?.headers;
  if (!headers || typeof headers !== 'object') return null;
  const key = Object.keys(headers).find(value => value.toLowerCase() === name.toLowerCase());
  return key ? String(headers[key]) : null;
}

function isRateLimited(error, status) {
  if (error?.kind === 'rate-limited' || status === 429) return true;
  if (status !== 403) return false;
  const remaining = responseHeader(error, 'x-ratelimit-remaining');
  const retryAfter = responseHeader(error, 'retry-after');
  if (remaining === '0' || (retryAfter !== null && /^\\d+$/.test(retryAfter))) return true;
  const message = String(error?.stderr ?? error?.stdout ?? error?.message ?? '');
  return /rate.?limit|secondary rate|abuse detection/i.test(message);
}

function retryAtFromError(error) {
  if (Number.isSafeInteger(error?.retryAt) && error.retryAt > 0) return error.retryAt;
  const reset = responseHeader(error, 'x-ratelimit-reset');
  if (reset !== null && /^\\d+$/.test(reset)) {
    const value = Number(reset);
    if (Number.isSafeInteger(value) && value > 0) return value;
  }
  const retryAfter = responseHeader(error, 'retry-after');
  if (retryAfter !== null && /^\\d+$/.test(retryAfter)) {
    const seconds = Number(retryAfter);
    if (Number.isSafeInteger(seconds) && seconds > 0) {
      return Math.floor(Date.now() / 1000) + seconds;
    }
  }
  return null;
}

function parseIncludedResponse(response) {
  const stdout = response?.stdout;
  if (typeof stdout !== 'string' || !/^HTTP\\/\\S+\\s+\\d{3}(?:\\s|$)/i.test(stdout)) {
    return response;
  }

  const separator = stdout.search(/\\r?\\n\\r?\\n/);
  if (separator < 0) {
    return { status: null, headers: {}, stdout: '', stderr: 'Invalid included HTTP response.' };
  }

  const rawHeaders = stdout.slice(0, separator);
  const body = stdout.slice(separator).replace(/^\\r?\\n\\r?\\n/, '');
  const headerLines = rawHeaders.split(/\\r?\\n/);
  const statusMatch = headerLines.shift()?.match(/^HTTP\\/\\S+\\s+(\\d{3})(?:\\s|$)/i);
  if (!statusMatch) {
    return { status: null, headers: {}, stdout: '', stderr: 'Invalid included HTTP status.' };
  }

  const headers = {};
  for (const line of headerLines) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const name = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (name) headers[name] = value;
  }

  return {
    ...response,
    status: Number(statusMatch[1]),
    headers,
    stdout: body
  };
}

async function invokeGitHubCli(run, args) {
  try {
    const response = parseIncludedResponse(await run(args));
    if (Number.isInteger(response?.status) && response.status >= 400) {
      return { response: null, error: response };
    }
    if (response?.status === null) {
      return { response: null, error: response };
    }
    return { response, error: null };
  } catch (error) {
    return { response: null, error };
  }
}

function safeLogin(stdout) {
  if (typeof stdout !== 'string') return null;
  const login = stdout.trim();
  return /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37})$/.test(login) ? login : null;
}

function safeRepositoryName(stdout) {
  if (typeof stdout !== 'string') return null;
  const value = stdout.trim();
  return value.length <= 201 && /^conz20\/[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(value)
    ? value
    : null;
}

function result(status, identity, repositories, retryAt = null) {
  const readableCount = repositories.filter(item => item.status === 'readable').length;
  const inaccessibleCount = repositories.filter(item =>
    ['inaccessible', 'identity-mismatch', 'error', 'unauthenticated'].includes(item.status)
  ).length;
  return Object.freeze({
    status,
    identity,
    complete: status === 'complete',
    readableCount,
    inaccessibleCount,
    retryAt: Number.isSafeInteger(retryAt) && retryAt > 0 ? retryAt : null,
    repositories: repositories.map(item => Object.freeze({ ...item }))
  });
}

/**
 * Verifies the authenticated local GitHub CLI identity and read access to
 * every approved Brightdesk repository. It performs only GET requests and
 * never returns tokens, headers, or raw CLI diagnostics.
 */
export async function checkGitHubCliAccess({
  allowlistedRepositories,
  run = runGitHubCli
} = {}) {
  const repositories = validateRepositories(allowlistedRepositories);
  if (typeof run !== 'function') throw new TypeError('run must be a GitHub CLI runner function.');

  const identityCall = await invokeGitHubCli(run, ['api', '--include', 'user', '--jq', '.login']);
  if (identityCall.error) {
    const status = statusFromError(identityCall.error);
    const state = isRateLimited(identityCall.error, status)
      ? 'rate-limited'
      : status === 401 || status === null
        ? 'unauthenticated'
        : 'identity-unavailable';
    return result(state, null, [], retryAtFromError(identityCall.error));
  }

  const identity = safeLogin(identityCall.response?.stdout);
  if (!identity) return result('identity-unavailable', null, []);
  if (identity.toLowerCase() !== OWNER.toLowerCase()) {
    return result('wrong-account', identity, []);
  }

  const checked = [];
  let finalStatus = 'complete';
  let retryAt = null;

  for (let index = 0; index < repositories.length; index += 1) {
    const repository = repositories[index];
    const repositoryCall = await invokeGitHubCli(run, ['api', '--include', 'repos/' + repository, '--jq', '.full_name']);
    if (repositoryCall.error) {
      const error = repositoryCall.error;
      const status = statusFromError(error);
      if (isRateLimited(error, status)) {
        checked.push({ repository, status: 'rate-limited' });
        finalStatus = 'rate-limited';
        retryAt = retryAtFromError(error);
        for (const remaining of repositories.slice(index + 1)) {
          checked.push({ repository: remaining, status: 'not-checked' });
        }
        break;
      }
      if (status === 401) {
        checked.push({ repository, status: 'unauthenticated' });
        finalStatus = 'unauthenticated';
        for (const remaining of repositories.slice(index + 1)) {
          checked.push({ repository: remaining, status: 'not-checked' });
        }
        break;
      }
      checked.push({
        repository,
        status: status === 403 || status === 404 ? 'inaccessible' : 'error'
      });
      finalStatus = 'partial';
      continue;
    }
    if (safeRepositoryName(repositoryCall.response?.stdout) !== repository) {
      checked.push({ repository, status: 'identity-mismatch' });
      finalStatus = 'partial';
      continue;
    }
    checked.push({ repository, status: 'readable' });
  }

  return result(finalStatus, identity, checked, retryAt);
}
