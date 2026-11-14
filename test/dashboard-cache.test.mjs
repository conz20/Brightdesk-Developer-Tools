import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  createDashboardCache,
  defaultDashboardCacheDirectory
} from '../src/dashboard-cache.mjs';

const REPOSITORIES = [
  'conz20/Brightdesk-Pages',
  'conz20/Brightdesk-Sheets'
];

function pullRequest(repository = REPOSITORIES[0], number = 7) {
  return {
    repository,
    number,
    url: 'https://github.com/' + repository + '/pull/' + number,
    headSha: 'a'.repeat(40),
    headBranch: 'feature/example',
    baseBranch: 'main',
    draft: false,
    author: 'conz20',
    createdAt: '2026-11-12T01:00:00Z',
    updatedAt: '2026-11-12T02:00:00Z'
  };
}

function queueResult() {
  const first = pullRequest();
  return {
    complete: true,
    repositories: [
      { repository: REPOSITORIES[0], complete: true, pages: 1, pullRequests: [first] },
      { repository: REPOSITORIES[1], complete: true, pages: 1, pullRequests: [] }
    ],
    pullRequests: [first]
  };
}

async function makeDirectory(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'brightdesk-dashboard-cache-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return directory;
}

test('chooses standard per-platform cache locations without using relative environment paths', () => {
  assert.equal(
    defaultDashboardCacheDirectory({
      platform: 'darwin',
      home: '/Users/example',
      env: {}
    }),
    '/Users/example/Library/Caches/brightdesk-developer-tools'
  );
  assert.equal(
    defaultDashboardCacheDirectory({
      platform: 'linux',
      home: '/home/example',
      env: { XDG_CACHE_HOME: '/var/tmp/cache' }
    }),
    '/var/tmp/cache/brightdesk-developer-tools'
  );
  assert.equal(
    defaultDashboardCacheDirectory({
      platform: 'linux',
      home: '/home/example',
      env: { XDG_CACHE_HOME: 'relative-cache' }
    }),
    '/home/example/.cache/brightdesk-developer-tools'
  );
  assert.equal(
    defaultDashboardCacheDirectory({
      platform: 'win32',
      home: 'C:\\Users\\example',
      env: { LOCALAPPDATA: 'C:\\Users\\example\\AppData\\Local' }
    }),
    'C:\\Users\\example\\AppData\\Local\\Brightdesk\\DeveloperTools'
  );
});

test('stores only the allowlisted minimal open-PR metadata and reads it back', async t => {
  const directory = await makeDirectory(t);
  const now = new Date('2026-11-13T00:00:00.000Z');
  const cache = createDashboardCache({
    directory,
    allowlistedRepositories: REPOSITORIES,
    now: () => new Date(now),
    maxAgeMs: 60_000
  });

  const saved = await cache.saveQueue(queueResult());
  assert.equal(saved.saved, true);
  assert.equal(saved.savedAt, now.toISOString());

  const loaded = await cache.loadQueue();
  assert.equal(loaded.state, 'fresh');
  assert.equal(loaded.savedAt, now.toISOString());
  assert.equal(loaded.ageMs, 0);
  assert.equal(loaded.data.pullRequests.length, 1);
  assert.equal(loaded.data.pullRequests[0].headSha, 'a'.repeat(40));
  assert.equal(Object.hasOwn(loaded.data.pullRequests[0], 'title'), false);
  assert.equal(Object.hasOwn(loaded.data.pullRequests[0], 'description'), false);
  assert.equal(Object.hasOwn(loaded.data.pullRequests[0], 'comments'), false);
  assert.equal(Object.hasOwn(loaded.data.pullRequests[0], 'diff'), false);

  const info = await fs.stat(path.join(directory, 'pull-request-queue.json'));
  if (process.platform !== 'win32') assert.equal((info.mode & 0o777), 0o600);
});

test('does not cache incomplete repository inventories', async t => {
  const directory = await makeDirectory(t);
  const cache = createDashboardCache({
    directory,
    allowlistedRepositories: REPOSITORIES
  });
  const incomplete = queueResult();
  incomplete.complete = false;

  const result = await cache.saveQueue(incomplete);
  assert.deepEqual(result, { saved: false, reason: 'incomplete' });
  assert.equal((await cache.loadQueue()).state, 'missing');
});

test('rejects unapproved repositories and refuses PR text fields in cache input', async t => {
  const directory = await makeDirectory(t);
  const cache = createDashboardCache({
    directory,
    allowlistedRepositories: REPOSITORIES
  });

  const unknown = queueResult();
  unknown.repositories[1].repository = 'conz20/Not-Approved';
  unknown.repositories[1].pullRequests = [];
  assert.throws(() => cache.validateQueue(unknown), /allowlist/i);

  const withText = queueResult();
  withText.pullRequests[0].title = 'untrusted pull request text';
  withText.repositories[0].pullRequests[0].title = 'untrusted pull request text';
  assert.throws(() => cache.validateQueue(withText), /unsupported|sensitive|fields/i);
});

test('reports expired entries as stale instead of presenting them as current', async t => {
  const directory = await makeDirectory(t);
  let clock = new Date('2026-11-13T00:00:00.000Z');
  const cache = createDashboardCache({
    directory,
    allowlistedRepositories: REPOSITORIES,
    now: () => new Date(clock),
    maxAgeMs: 1_000
  });

  await cache.saveQueue(queueResult());
  clock = new Date('2026-11-13T00:00:05.000Z');

  const loaded = await cache.loadQueue();
  assert.equal(loaded.state, 'stale');
  assert.equal(loaded.ageMs, 5_000);
});

test('clears only the queue cache file and leaves its directory in place', async t => {
  const directory = await makeDirectory(t);
  const cache = createDashboardCache({
    directory,
    allowlistedRepositories: REPOSITORIES
  });
  await cache.saveQueue(queueResult());

  assert.deepEqual(await cache.clearQueue(), { cleared: true });
  assert.equal((await cache.loadQueue()).state, 'missing');
  assert.equal((await fs.stat(directory)).isDirectory(), true);
});

test('refuses a symbolic-link cache file without touching its target', async t => {
  const parent = await makeDirectory(t);
  const directory = path.join(parent, 'cache');
  await fs.mkdir(directory);
  const target = path.join(parent, 'outside.json');
  await fs.writeFile(target, '{"keep":true}\n');
  try {
    await fs.symlink(target, path.join(directory, 'pull-request-queue.json'));
  } catch (error) {
    if (process.platform === 'win32' && ['EPERM', 'EACCES', 'ENOTSUP', 'UNKNOWN'].includes(error?.code)) {
      t.skip('The Windows account does not permit creating symbolic links.');
      return;
    }
    throw error;
  }

  const cache = createDashboardCache({
    directory,
    allowlistedRepositories: REPOSITORIES
  });
  await assert.rejects(cache.loadQueue(), /symbolic link|regular file/i);
  await assert.rejects(cache.clearQueue(), /symbolic link|regular file/i);
  assert.equal(await fs.readFile(target, 'utf8'), '{"keep":true}\n');
});

test('reports corrupt cache files without interpreting them as an empty queue', async t => {
  const directory = await makeDirectory(t);
  await fs.writeFile(path.join(directory, 'pull-request-queue.json'), '{broken', { mode: 0o600 });
  const cache = createDashboardCache({
    directory,
    allowlistedRepositories: REPOSITORIES
  });
  const loaded = await cache.loadQueue();
  assert.equal(loaded.state, 'invalid');
  assert.equal(loaded.data, null);
});


test('rejects a cache file replaced by a symbolic link after its metadata check', async t => {
  if (process.platform === 'win32') {
    return t.skip('The deterministic symlink replacement test runs on the POSIX CI host.');
  }

  const parent = await makeDirectory(t);
  const directory = path.join(parent, 'cache');
  const cachePath = path.join(directory, 'pull-request-queue.json');
  const outsidePath = path.join(parent, 'outside.json');
  const initialCache = createDashboardCache({
    directory,
    allowlistedRepositories: REPOSITORIES,
    now: () => new Date('2026-11-13T00:00:00.000Z')
  });
  await initialCache.saveQueue(queueResult());
  await fs.copyFile(cachePath, outsidePath);
  let replaced = false;

  const cache = createDashboardCache({
    directory,
    allowlistedRepositories: REPOSITORIES,
    now: () => new Date('2026-11-13T00:00:00.000Z'),
    openCacheFile: async (filePath, flags) => {
      await fs.unlink(filePath);
      await fs.symlink(outsidePath, filePath);
      replaced = true;
      return fs.open(filePath, flags);
    }
  });

  const loaded = await cache.loadQueue();
  assert.equal(replaced, true);
  assert.equal(loaded.state, 'invalid');
  assert.equal(loaded.data, null);
});
