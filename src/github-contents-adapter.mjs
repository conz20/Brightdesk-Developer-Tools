import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const DASHBOARD_HISTORY_BRANCH = 'dashboard-history';
export const DASHBOARD_HISTORY_STORAGE_REPOSITORY = 'conz20/Brightdesk-Developer-Tools';

const MAX_HISTORY_CONTENT_BYTES = 256 * 1024;
const SAFE_REPOSITORY_NAME = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SAFE_BLOB_SHA = /^[a-f0-9]{40}$/i;

function httpStatus(error) {
  if (Number.isInteger(error?.status)) return error.status;
  if (Number.isInteger(error?.statusCode)) return error.statusCode;
  const message = String(error?.stderr ?? error?.message ?? '');
  const match = message.match(/HTTP\s+(\d{3})/i);
  return match ? Number(match[1]) : null;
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
  } catch (error) {
    const status = httpStatus(error);
    const message = status
      ? 'GitHub CLI request failed (HTTP ' + status + ').'
      : 'GitHub CLI request failed; check that gh is installed and authenticated.';
    const safeError = new Error(message);
    if (status !== null) safeError.status = status;
    throw safeError;
  }
}

function parseJson(stdout, label) {
  if (typeof stdout !== 'string' || stdout.length === 0) {
    throw new Error(label + ' returned an empty response.');
  }
  try {
    return JSON.parse(stdout);
  } catch {
    throw new Error(label + ' returned invalid JSON.');
  }
}

function validateAllowlist(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new TypeError('allowlistedRepositories must be a non-empty array.');
  }
  const seen = new Set();
  for (const value of values) {
    if (typeof value !== 'string' || !SAFE_REPOSITORY_NAME.test(value)) {
      throw new TypeError('allowlistedRepositories contains an invalid repository identifier.');
    }
    const [owner, name] = value.split('/');
    if (owner !== 'conz20') {
      throw new TypeError('allowlistedRepositories may contain only repositories owned by conz20.');
    }
    if (owner === '.' || owner === '..' || name === '.' || name === '..') {
      throw new TypeError('allowlistedRepositories contains an unsafe repository path.');
    }
    if (seen.has(value)) throw new TypeError('allowlistedRepositories contains a duplicate repository.');
    seen.add(value);
  }
  if (!seen.has(DASHBOARD_HISTORY_STORAGE_REPOSITORY)) {
    throw new Error('the private dashboard storage repository must be in the allowlist.');
  }
  return [...seen];
}

function validateHistoryPath(path, allowlistedRepositories) {
  if (typeof path !== 'string') throw new TypeError('dashboard history path must be a string.');
  const match = /^\.brightdesk\/dashboard-history\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/pull-([1-9][0-9]*)\.json$/.exec(path);
  if (!match) throw new Error('only a canonical dashboard history path is allowed.');
  const repository = match[1] + '/' + match[2];
  if (!allowlistedRepositories.includes(repository)) {
    throw new Error('dashboard history path repository is outside the approved allowlist.');
  }
  if (match[1] === '.' || match[1] === '..' || match[2] === '.' || match[2] === '..') {
    throw new Error('dashboard history path contains an unsafe segment.');
  }
}

function validateLocation(location, allowlistedRepositories) {
  if (!location || typeof location !== 'object' || Array.isArray(location)) {
    throw new TypeError('GitHub history location must be an object.');
  }
  if (location.repository !== DASHBOARD_HISTORY_STORAGE_REPOSITORY) {
    throw new Error('dashboard history access is restricted to the private storage repository.');
  }
  if (location.branch !== DASHBOARD_HISTORY_BRANCH) {
    throw new Error('dashboard history access is restricted to the dashboard-history branch.');
  }
  validateHistoryPath(location.path, allowlistedRepositories);
}

function encodeGitHubPath(path) {
  return path.split('/').map(segment => encodeURIComponent(segment)).join('/');
}

function decodeBase64Content(value) {
  if (typeof value !== 'string') throw new TypeError('GitHub contents response is missing base64 content.');
  const compact = value.replace(/\s+/g, '');
  if (!compact || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(compact)) {
    throw new TypeError('GitHub contents response contains invalid base64.');
  }
  const decoded = Buffer.from(compact, 'base64');
  if (decoded.toString('base64').replace(/=+$/, '') !== compact.replace(/=+$/, '')) {
    throw new TypeError('GitHub contents response contains invalid base64.');
  }
  if (decoded.byteLength > MAX_HISTORY_CONTENT_BYTES) {
    throw new TypeError('GitHub history content must be no larger than 256 KiB.');
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(decoded);
  } catch {
    throw new TypeError('GitHub history content must contain valid UTF-8 text.');
  }
}

function validateBlobSha(value, label) {
  if (typeof value !== 'string' || !SAFE_BLOB_SHA.test(value)) {
    throw new TypeError(label + ' must be a 40-character Git blob SHA.');
  }
}

/**
 * Restricted GitHub Contents API adapter for the Brightdesk dashboard-history area.
 * Uses the installed GitHub CLI for auth, with no shell and no credential logging.
 * The history branch must already exist; it is never created implicitly.
 * Inject the run callback in tests to keep tests local and deterministic.
 */
export function createGitHubContentsAdapter({
  storageRepository = DASHBOARD_HISTORY_STORAGE_REPOSITORY,
  branch = DASHBOARD_HISTORY_BRANCH,
  allowlistedRepositories,
  run = runGitHubCli
} = {}) {
  if (storageRepository !== DASHBOARD_HISTORY_STORAGE_REPOSITORY) {
    throw new Error('dashboard history access is restricted to the private storage repository.');
  }
  if (branch !== DASHBOARD_HISTORY_BRANCH) {
    throw new Error('dashboard history access is restricted to the dashboard-history branch.');
  }
  const allowlist = validateAllowlist(allowlistedRepositories);
  if (typeof run !== 'function') throw new TypeError('run must be a GitHub CLI runner function.');

  async function ensureBranch() {
    let response;
    try {
      response = await run(['api', 'repos/' + storageRepository + '/git/ref/heads/' + branch]);
    } catch (error) {
      if (httpStatus(error) === 404) {
        throw new Error('dashboard history branch does not exist; create it explicitly before saving history.');
      }
      throw error;
    }
    const data = parseJson(response?.stdout, 'GitHub history branch lookup');
    if (data.ref !== 'refs/heads/' + branch) {
      throw new Error('GitHub returned an unexpected dashboard history branch reference.');
    }
  }

  async function readFile(location) {
    validateLocation(location, allowlist);
    await ensureBranch();

    const endpoint = 'repos/' + storageRepository + '/contents/' + encodeGitHubPath(location.path)
      + '?ref=' + encodeURIComponent(branch);
    let response;
    try {
      response = await run(['api', endpoint]);
    } catch (error) {
      if (httpStatus(error) === 404) return null;
      throw error;
    }

    const data = parseJson(response?.stdout, 'GitHub history file lookup');
    if (data.type !== 'file' || data.encoding !== 'base64') {
      throw new Error('GitHub history file response is not a base64-encoded file.');
    }
    validateBlobSha(data.sha, 'GitHub history file SHA');
    return { content: decodeBase64Content(data.content), sha: data.sha };
  }

  async function writeFile(input) {
    validateLocation(input, allowlist);
    if (typeof input.content !== 'string' || Buffer.byteLength(input.content, 'utf8') > MAX_HISTORY_CONTENT_BYTES) {
      throw new TypeError('dashboard history content must be UTF-8 text no larger than 256 KiB.');
    }
    if (input.sha !== null && input.sha !== undefined) validateBlobSha(input.sha, 'sha');
    const message = input.message ?? 'chore: update Brightdesk dashboard history';
    if (typeof message !== 'string' || message.trim().length === 0 || message.length > 160 || /[\r\n\0]/.test(message)) {
      throw new TypeError('dashboard history commit message must be a single line of at most 160 characters.');
    }

    await ensureBranch();
    const args = [
      'api',
      '--method', 'PUT',
      'repos/' + storageRepository + '/contents/' + encodeGitHubPath(input.path),
      '-f', 'message=' + message,
      '-f', 'content=' + Buffer.from(input.content, 'utf8').toString('base64'),
      '-f', 'branch=' + branch
    ];
    if (input.sha !== null && input.sha !== undefined) args.push('-f', 'sha=' + input.sha);

    const response = await run(args);
    const data = parseJson(response?.stdout, 'GitHub history file write');
    validateBlobSha(data?.content?.sha, 'saved content SHA');
    return { sha: data.content.sha };
  }

  return Object.freeze({ readFile, writeFile });
}
