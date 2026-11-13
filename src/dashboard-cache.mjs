import crypto from 'node:crypto';
import { constants as fsConstants } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const CACHE_SCHEMA_VERSION = 1;
const CACHE_FILE_NAME = 'pull-request-queue.json';
const MAX_CACHE_BYTES = 2 * 1024 * 1024;
const MAX_CACHE_AGE_MS = 60 * 60 * 1000;
const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SHA_PATTERN = /^[a-f0-9]{40}$/i;
const QUEUE_KEYS = ['complete', 'repositories', 'pullRequests'];
const REPOSITORY_KEYS = ['repository', 'complete', 'pages', 'pullRequests'];
const PULL_REQUEST_KEYS = [
  'repository',
  'number',
  'url',
  'headSha',
  'headBranch',
  'baseBranch',
  'draft',
  'author',
  'createdAt',
  'updatedAt'
];

function exactKeys(value, expected) {
  return Object.keys(value).sort().join('\0') === [...expected].sort().join('\0');
}

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validTimestamp(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function validateRepositoryName(value) {
  return typeof value === 'string'
    && REPOSITORY_PATTERN.test(value)
    && value.split('/').every(part => part !== '.' && part !== '..');
}

function validateAllowlist(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new TypeError('A non-empty Brightdesk repository allowlist is required.');
  }
  const seen = new Set();
  for (const repository of value) {
    if (!validateRepositoryName(repository)) {
      throw new TypeError('The dashboard cache allowlist contains an invalid repository identifier.');
    }
    const key = repository.toLowerCase();
    if (seen.has(key)) {
      throw new TypeError('The dashboard cache allowlist contains a duplicate repository.');
    }
    seen.add(key);
  }
  return [...value];
}

function validateBranch(value, field) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 255
      || value.trim() !== value || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new TypeError(field + ' must be a bounded branch name without control characters.');
  }
}

function normalizePullRequest(value, repository) {
  if (!isRecord(value) || !exactKeys(value, PULL_REQUEST_KEYS)
      || value.repository !== repository
      || !Number.isSafeInteger(value.number) || value.number < 1
      || value.url !== 'https://github.com/' + repository + '/pull/' + value.number
      || typeof value.headSha !== 'string' || !SHA_PATTERN.test(value.headSha)
      || typeof value.draft !== 'boolean'
      || typeof value.author !== 'string' || !/^[A-Za-z0-9-]{1,39}$/.test(value.author)
      || !validTimestamp(value.createdAt) || !validTimestamp(value.updatedAt)) {
    throw new TypeError('dashboard cache contains invalid or unsupported pull-request fields.');
  }
  validateBranch(value.headBranch, 'headBranch');
  validateBranch(value.baseBranch, 'baseBranch');
  return {
    repository,
    number: value.number,
    url: value.url,
    headSha: value.headSha.toLowerCase(),
    headBranch: value.headBranch,
    baseBranch: value.baseBranch,
    draft: value.draft,
    author: value.author,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt
  };
}

function validateCompleteQueue(value, allowlistedRepositories) {
  if (!isRecord(value) || !exactKeys(value, QUEUE_KEYS)
      || value.complete !== true || !Array.isArray(value.repositories)
      || !Array.isArray(value.pullRequests)
      || value.repositories.length !== allowlistedRepositories.length) {
    throw new TypeError('Only a complete owner-approved pull-request queue can be cached.');
  }

  const seen = new Set();
  const repositories = [];
  const flattened = [];
  for (const item of value.repositories) {
    if (!isRecord(item) || !exactKeys(item, REPOSITORY_KEYS)
        || item.complete !== true || !Number.isSafeInteger(item.pages) || item.pages < 1
        || !Array.isArray(item.pullRequests)
        || !allowlistedRepositories.includes(item.repository)
        || seen.has(item.repository)) {
      throw new TypeError('dashboard cache contains an incomplete repository queue or a repository outside the approved allowlist.');
    }
    seen.add(item.repository);
    const pullRequests = item.pullRequests.map(pullRequest => (
      normalizePullRequest(pullRequest, item.repository)
    ));
    repositories.push({
      repository: item.repository,
      complete: true,
      pages: item.pages,
      pullRequests
    });
    flattened.push(...pullRequests);
  }

  if (allowlistedRepositories.some(repository => !seen.has(repository))) {
    throw new TypeError('dashboard cache does not contain the complete approved repository inventory.');
  }

  const pullRequests = value.pullRequests.map(item => {
    if (!isRecord(item) || typeof item.repository !== 'string') {
      throw new TypeError('dashboard cache contains an invalid pull-request record.');
    }
    return normalizePullRequest(item, item.repository);
  });
  if (JSON.stringify(pullRequests) !== JSON.stringify(flattened)) {
    throw new TypeError('dashboard cache pull-request summary does not match its repository queues.');
  }

  return { complete: true, repositories, pullRequests };
}

function selectedPathModule(platform) {
  return platform === 'win32' ? path.win32 : path.posix;
}

/** Return the standard user cache directory without accepting relative overrides. */
export function defaultDashboardCacheDirectory({
  platform = process.platform,
  env = process.env,
  home = os.homedir()
} = {}) {
  const paths = selectedPathModule(platform);
  if (typeof home !== 'string' || !paths.isAbsolute(home)) {
    throw new TypeError('An absolute home directory is required to locate the dashboard cache.');
  }

  let base;
  if (platform === 'win32') {
    base = typeof env.LOCALAPPDATA === 'string' && paths.isAbsolute(env.LOCALAPPDATA)
      ? env.LOCALAPPDATA
      : paths.join(home, 'AppData', 'Local');
    return paths.join(base, 'Brightdesk', 'DeveloperTools');
  }
  if (platform === 'darwin') {
    base = paths.join(home, 'Library', 'Caches');
  } else {
    base = typeof env.XDG_CACHE_HOME === 'string' && paths.isAbsolute(env.XDG_CACHE_HOME)
      ? env.XDG_CACHE_HOME
      : paths.join(home, '.cache');
  }
  return paths.join(base, 'brightdesk-developer-tools');
}

async function lstatOrNull(filePath) {
  try {
    return await fs.lstat(filePath);
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
}

async function ensureCacheDirectory(directory) {
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });
  const info = await fs.lstat(directory);
  if (info.isSymbolicLink() || !info.isDirectory()) {
    throw new Error('The dashboard cache directory must be a real directory, not a symbolic link.');
  }
  if (process.platform !== 'win32' && (info.mode & 0o077) !== 0) {
    throw new Error('The dashboard cache directory must not be accessible by group or other users.');
  }
}

function validNow(now) {
  const value = now();
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new TypeError('now must return a valid Date.');
  }
  return value;
}

/**
 * A disposable, local-only cache for the minimal owner-approved PR queue.
 * It never stores titles, descriptions, comments, diffs, logs or credentials.
 */
export function createDashboardCache({
  directory = defaultDashboardCacheDirectory(),
  allowlistedRepositories,
  now = () => new Date(),
  maxAgeMs = 5 * 60 * 1000,
  openCacheFile = fs.open
} = {}) {
  if (typeof directory !== 'string' || !path.isAbsolute(directory)) {
    throw new TypeError('dashboard cache directory must be an absolute path.');
  }
  const resolvedDirectory = path.resolve(directory);
  const repositories = validateAllowlist(allowlistedRepositories);
  if (typeof now !== 'function') throw new TypeError('now must be a function.');
  if (typeof openCacheFile !== 'function') throw new TypeError('openCacheFile must be a file-opening function.');
  if (!Number.isSafeInteger(maxAgeMs) || maxAgeMs < 1 || maxAgeMs > MAX_CACHE_AGE_MS) {
    throw new TypeError('maxAgeMs must be between 1 millisecond and 1 hour.');
  }

  const cacheFile = path.join(resolvedDirectory, CACHE_FILE_NAME);

  function validateQueue(value) {
    return validateCompleteQueue(value, repositories);
  }

  async function saveQueue(value) {
    if (!isRecord(value) || value.complete !== true) {
      return { saved: false, reason: 'incomplete' };
    }
    const data = validateQueue(value);
    const savedAt = validNow(now).toISOString();
    await ensureCacheDirectory(resolvedDirectory);

    const existing = await lstatOrNull(cacheFile);
    if (existing && (existing.isSymbolicLink() || !existing.isFile())) {
      throw new Error('The dashboard cache file must be a regular file, not a symbolic link.');
    }
    if (existing && process.platform !== 'win32' && (existing.mode & 0o077) !== 0) {
      throw new Error('The dashboard cache file must not be accessible by group or other users.');
    }

    const document = JSON.stringify({
      schemaVersion: CACHE_SCHEMA_VERSION,
      savedAt,
      data
    }, null, 2) + '\n';
    if (Buffer.byteLength(document, 'utf8') > MAX_CACHE_BYTES) {
      throw new Error('The dashboard cache exceeds its permitted size.');
    }

    const temporaryFile = path.join(
      resolvedDirectory,
      CACHE_FILE_NAME + '.' + process.pid + '.' + crypto.randomUUID() + '.tmp'
    );
    try {
      await fs.writeFile(temporaryFile, document, { flag: 'wx', mode: 0o600 });
      await fs.rename(temporaryFile, cacheFile);
    } finally {
      await fs.rm(temporaryFile, { force: true });
    }
    return { saved: true, savedAt };
  }

  async function loadQueue() {
    const directoryInfo = await lstatOrNull(resolvedDirectory);
    if (!directoryInfo) return { state: 'missing', savedAt: null, ageMs: null, data: null };
    if (directoryInfo.isSymbolicLink() || !directoryInfo.isDirectory()) {
      throw new Error('The dashboard cache directory must be a real directory, not a symbolic link.');
    }

    const fileInfo = await lstatOrNull(cacheFile);
    if (!fileInfo) return { state: 'missing', savedAt: null, ageMs: null, data: null };
    if (fileInfo.isSymbolicLink() || !fileInfo.isFile()) {
      throw new Error('The dashboard cache file must be a regular file, not a symbolic link.');
    }
    let fileHandle;
    try {
      // Open the path with no-follow semantics before trusting path metadata.
      // A pre-open permission/size rejection would bypass the descriptor check
      // and leave the replacement-race guard unexercised.
      const flags = fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0);
      fileHandle = await openCacheFile(cacheFile, flags);
      const openedInfo = await fileHandle.stat();
      if (!openedInfo.isFile()
          || openedInfo.dev !== fileInfo.dev
          || openedInfo.ino !== fileInfo.ino
          || openedInfo.size !== fileInfo.size) {
        throw new Error('dashboard cache file changed during verification.');
      }
      if (openedInfo.size < 1 || openedInfo.size > MAX_CACHE_BYTES
          || (process.platform !== 'win32' && (openedInfo.mode & 0o077) !== 0)) {
        return { state: 'invalid', savedAt: null, ageMs: null, data: null };
      }

      const source = await fileHandle.readFile({ encoding: 'utf8' });
      if (Buffer.byteLength(source, 'utf8') < 1
          || Buffer.byteLength(source, 'utf8') > MAX_CACHE_BYTES) {
        throw new Error('dashboard cache size is invalid.');
      }
      const document = JSON.parse(source);
      if (!isRecord(document)
          || !exactKeys(document, ['schemaVersion', 'savedAt', 'data'])
          || document.schemaVersion !== CACHE_SCHEMA_VERSION
          || !validTimestamp(document.savedAt)
          || new Date(Date.parse(document.savedAt)).toISOString() !== document.savedAt) {
        throw new Error('invalid cache document');
      }
      const data = validateQueue(document.data);
      const ageMs = validNow(now).getTime() - Date.parse(document.savedAt);
      if (!Number.isSafeInteger(ageMs) || ageMs < 0) throw new Error('invalid cache clock');
      return {
        state: ageMs <= maxAgeMs ? 'fresh' : 'stale',
        savedAt: document.savedAt,
        ageMs,
        data
      };
    } catch {
      return { state: 'invalid', savedAt: null, ageMs: null, data: null };
    } finally {
      if (fileHandle) {
        try { await fileHandle.close(); } catch {}
      }
    }
  }

  async function clearQueue() {
    const directoryInfo = await lstatOrNull(resolvedDirectory);
    if (!directoryInfo) return { cleared: false };
    if (directoryInfo.isSymbolicLink() || !directoryInfo.isDirectory()) {
      throw new Error('The dashboard cache directory must be a real directory, not a symbolic link.');
    }
    const fileInfo = await lstatOrNull(cacheFile);
    if (!fileInfo) return { cleared: false };
    if (fileInfo.isSymbolicLink() || !fileInfo.isFile()) {
      throw new Error('The dashboard cache file must be a regular file, not a symbolic link.');
    }
    await fs.unlink(cacheFile);
    return { cleared: true };
  }

  return Object.freeze({ saveQueue, loadQueue, clearQueue, validateQueue });
}
