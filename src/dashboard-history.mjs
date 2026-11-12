export const DASHBOARD_HISTORY_BRANCH = 'dashboard-history';
const DASHBOARD_HISTORY_REPOSITORY = 'conz20/Brightdesk-Developer-Tools';
const HISTORY_SCHEMA_VERSION = 1;
const DEFAULT_HISTORY_LIMIT = 100;
const MAX_HISTORY_LIMIT = 100;
const HISTORY_RECORD_KEYS = [
  'schemaVersion', 'repository', 'pullRequestNumber', 'pullRequestUrl', 'headSha',
  'observedAt', 'status', 'checks', 'reviews', 'unresolvedConversations',
  'unresolvedHighSeverityFindings'
];
const ALLOWED_STATUSES = new Set([
  'draft',
  'needs-work',
  'conflicted',
  'not-inspected',
  'checking',
  'ci-not-run',
  'waiting-for-review',
  'reviewable',
  'ready-for-owner-review'
]);

const CHECK_COUNTS = ['total', 'passed', 'pending', 'blocked'];
const REVIEW_COUNTS = [
  'currentApprovals',
  'staleApprovals',
  'currentChangesRequested',
  'currentComments'
];

function requireObject(value, field) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(field + ' must be an object.');
  }
}

function requireCount(value, field) {
  if (!Number.isInteger(value) || value < 0) {
    throw new TypeError(field + ' must be a non-negative integer.');
  }
  return value;
}

function copyCountSummary(value, fields, field) {
  requireObject(value, field);
  const summary = {};
  for (const name of fields) {
    summary[name] = requireCount(value[name], field + '.' + name);
  }
  return summary;
}

function validateRepository(repository) {
  if (typeof repository !== 'string' || !/^[A-Za-z0-9_.-]+[/][A-Za-z0-9_.-]+$/.test(repository)) {
    throw new TypeError('repository must be an owner/name identifier.');
  }
  const parts = repository.split('/');
  if (parts.length !== 2
      || !/^[A-Za-z0-9_.-]+$/.test(parts[0])
      || !/^[A-Za-z0-9_.-]+$/.test(parts[1])) {
    throw new TypeError('repository must be an owner/name identifier.');
  }
  const [owner, name] = parts;
  if (!owner || !name || owner === '.' || owner === '..' || name === '.' || name === '..') {
    throw new TypeError('repository contains an unsafe path segment.');
  }
}

export function createDashboardHistoryRecord(input) {
  requireObject(input, 'input');
  const repository = input.repository;
  validateRepository(repository);

  if (!Array.isArray(input.allowlistedRepositories) || !input.allowlistedRepositories.includes(repository)) {
    throw new Error('repository is not in the approved repository allowlist.');
  }

  const pullRequestNumber = requireCount(input.pullRequestNumber, 'pullRequestNumber');
  if (pullRequestNumber < 1) {
    throw new TypeError('pullRequestNumber must be greater than zero.');
  }

  const expectedUrl = 'https://github.com/' + repository + '/pull/' + pullRequestNumber;
  if (typeof input.pullRequestUrl !== 'string' || input.pullRequestUrl !== expectedUrl) {
    throw new TypeError('pullRequestUrl must be the canonical GitHub URL for this repository and pull request.');
  }

  if (typeof input.headSha !== 'string' || !/^[0-9a-f]{40}$/i.test(input.headSha)) {
    throw new TypeError('headSha must be a 40-character Git commit SHA.');
  }

  if (typeof input.observedAt !== 'string') {
    throw new TypeError('observedAt must be a canonical UTC timestamp.');
  }
  const timestamp = Date.parse(input.observedAt);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== input.observedAt) {
    throw new TypeError('observedAt must be a canonical UTC timestamp.');
  }

  if (typeof input.status !== 'string' || !ALLOWED_STATUSES.has(input.status)) {
    throw new TypeError('status is not a supported dashboard status.');
  }

  const checks = copyCountSummary(input.checkSummary, CHECK_COUNTS, 'checkSummary');
  if (checks.total !== checks.passed + checks.pending + checks.blocked) {
    throw new TypeError('checkSummary totals must equal passed + pending + blocked.');
  }

  const reviews = copyCountSummary(input.reviewSummary, REVIEW_COUNTS, 'reviewSummary');
  const unresolvedConversations = requireCount(input.unresolvedConversations, 'unresolvedConversations');
  const unresolvedHighSeverityFindings = requireCount(
    input.unresolvedHighSeverityFindings,
    'unresolvedHighSeverityFindings'
  );

  return {
    schemaVersion: HISTORY_SCHEMA_VERSION,
    repository,
    pullRequestNumber,
    pullRequestUrl: expectedUrl,
    headSha: input.headSha.toLowerCase(),
    observedAt: input.observedAt,
    status: input.status,
    checks,
    reviews,
    unresolvedConversations,
    unresolvedHighSeverityFindings
  };
}

export function dashboardHistoryPath(record, allowlistedRepositories) {
  requireObject(record, 'record');
  validateRepository(record.repository);
  if (!Array.isArray(allowlistedRepositories) || !allowlistedRepositories.includes(record.repository)) {
    throw new Error('repository is not in the approved repository allowlist for dashboard history paths.');
  }
  const pullRequestNumber = requireCount(record.pullRequestNumber, 'pullRequestNumber');
  if (pullRequestNumber < 1) {
    throw new TypeError('pullRequestNumber must be greater than zero.');
  }
  return '.brightdesk/dashboard-history/' + record.repository + '/pull-' + pullRequestNumber + '.json';
}

function comparableState(record) {
  const { observedAt, ...state } = record;
  return JSON.stringify(state);
}

function validateHistory(history, record) {
  requireObject(history, 'history');
  const historyKeys = Object.keys(history).sort();
  const expectedHistoryKeys = ['pullRequestNumber', 'repository', 'schemaVersion', 'snapshots'].sort();
  if (JSON.stringify(historyKeys) !== JSON.stringify(expectedHistoryKeys)) {
    throw new TypeError('history contains unsupported or sensitive top-level fields.');
  }
  if (history.schemaVersion !== HISTORY_SCHEMA_VERSION) {
    throw new TypeError('history schemaVersion is not supported.');
  }
  if (history.repository !== record.repository || history.pullRequestNumber !== record.pullRequestNumber) {
    throw new Error('history does not match the repository and pull request.');
  }
  validateRepository(history.repository);
  requireCount(history.pullRequestNumber, 'history.pullRequestNumber');
  if (history.pullRequestNumber < 1) {
    throw new TypeError('history.pullRequestNumber must be greater than zero.');
  }
  if (!Array.isArray(history.snapshots)) {
    throw new TypeError('history snapshots must be an array.');
  }
  if (history.snapshots.length > MAX_HISTORY_LIMIT) {
    throw new TypeError('history must contain between 1 and 100 snapshots.');
  }

  let previousTimestamp = -1;
  for (const snapshot of history.snapshots) {
    if (!snapshot || snapshot.schemaVersion !== HISTORY_SCHEMA_VERSION
        || snapshot.repository !== history.repository
        || snapshot.pullRequestNumber !== history.pullRequestNumber) {
      throw new TypeError('history contains a mismatched snapshot.');
    }
    const keys = Object.keys(snapshot).sort();
    const expectedKeys = [...HISTORY_RECORD_KEYS].sort();
    if (JSON.stringify(keys) !== JSON.stringify(expectedKeys)) {
      throw new TypeError('history snapshot contains unsupported or sensitive fields.');
    }
    createDashboardHistoryRecord({
      repository: snapshot.repository,
      pullRequestNumber: snapshot.pullRequestNumber,
      pullRequestUrl: snapshot.pullRequestUrl,
      headSha: snapshot.headSha,
      observedAt: snapshot.observedAt,
      status: snapshot.status,
      checkSummary: snapshot.checks,
      reviewSummary: snapshot.reviews,
      unresolvedConversations: snapshot.unresolvedConversations,
      unresolvedHighSeverityFindings: snapshot.unresolvedHighSeverityFindings,
      allowlistedRepositories: [history.repository]
    });
    const timestamp = Date.parse(snapshot.observedAt);
    if (!Number.isFinite(timestamp) || timestamp <= previousTimestamp) {
      throw new TypeError('history snapshot timestamps must be valid and strictly increasing.');
    }
    previousTimestamp = timestamp;
  }
}

export function appendDashboardHistory(history, record, { limit = DEFAULT_HISTORY_LIMIT } = {}) {
  requireObject(record, 'record');
  if (record.schemaVersion !== HISTORY_SCHEMA_VERSION) {
    throw new TypeError('record schemaVersion is not supported.');
  }
  requireCount(limit, 'limit');
  if (limit < 1 || limit > MAX_HISTORY_LIMIT) {
    throw new TypeError('history limit must be between 1 and 100.');
  }

  validateHistory(history, record);
  const snapshots = history.snapshots;
  const latest = snapshots.at(-1);

  if (latest && comparableState(latest) === comparableState(record)) {
    return { history, changed: false };
  }

  if (latest && Date.parse(record.observedAt) <= Date.parse(latest.observedAt)) {
    throw new Error('record observedAt must be later than the latest history snapshot.');
  }

  const next = [...snapshots, record].slice(-limit);
  return {
    history: {
      schemaVersion: HISTORY_SCHEMA_VERSION,
      repository: history.repository,
      pullRequestNumber: history.pullRequestNumber,
      snapshots: next
    },
    changed: true
  };
}

export function serializeDashboardHistory(history) {
  requireObject(history, 'history');
  if (history.schemaVersion !== HISTORY_SCHEMA_VERSION || !Array.isArray(history.snapshots)) {
    throw new TypeError('history is not a supported dashboard history document.');
  }
  if (history.snapshots.length < 1 || history.snapshots.length > MAX_HISTORY_LIMIT) {
    throw new TypeError('history must contain between 1 and 100 snapshots.');
  }
  validateHistory(history, {
    repository: history.repository,
    pullRequestNumber: history.pullRequestNumber
  });
  return JSON.stringify(history, null, 2) + '\n';
}


/**
 * Create a narrow GitHub-backed history-store adapter.
 *
 * readFile({ repository, branch, path }) must return null for a missing file,
 * otherwise { content: string, sha: string }.
 * writeFile({ repository, branch, path, sha, content }) must create/update
 * that exact file and return the created blob SHA.
 *
 * This adapter deliberately accepts callbacks instead of a general GitHub
 * client. The caller is responsible for using read-only credentials for
 * monitored repositories and write credentials only for this private store.
 */
export function createGitHubDashboardHistoryStore({
  storageRepository = DASHBOARD_HISTORY_REPOSITORY,
  allowlistedRepositories,
  readFile,
  writeFile,
  historyLimit = DEFAULT_HISTORY_LIMIT
} = {}) {
  if (storageRepository !== DASHBOARD_HISTORY_REPOSITORY) {
    throw new Error('dashboard history storage repository must be the private Brightdesk-Developer-Tools repository.');
  }
  if (!Array.isArray(allowlistedRepositories) || !allowlistedRepositories.includes(storageRepository)) {
    throw new Error('storage repository must be included in the approved repository allowlist.');
  }
  if (typeof readFile !== 'function' || typeof writeFile !== 'function') {
    throw new TypeError('readFile and writeFile callbacks are required.');
  }
  requireCount(historyLimit, 'historyLimit');
  if (historyLimit < 1) throw new TypeError('historyLimit must be greater than zero.');

  return Object.freeze({
    async load({ repository, pullRequestNumber } = {}) {
      const path = dashboardHistoryPath(
        { repository, pullRequestNumber },
        allowlistedRepositories
      );
      const location = {
        repository: storageRepository,
        branch: DASHBOARD_HISTORY_BRANCH,
        path
      };
      const existingFile = await readFile(location);
      if (existingFile === null || existingFile === undefined) return null;
      if (!existingFile || typeof existingFile !== 'object'
          || typeof existingFile.content !== 'string'
          || typeof existingFile.sha !== 'string'
          || !existingFile.sha.trim()) {
        throw new Error('GitHub dashboard history read returned incomplete file data.');
      }
      let parsed;
      try {
        parsed = JSON.parse(existingFile.content);
      } catch {
        throw new Error('GitHub dashboard history file must contain valid JSON.');
      }
      validateHistory(parsed, { repository, pullRequestNumber });
      return parsed;
    },
    async save(input) {
      const record = createDashboardHistoryRecord({
        ...input,
        allowlistedRepositories
      });
      const path = dashboardHistoryPath(record, allowlistedRepositories);
      const location = {
        repository: storageRepository,
        branch: DASHBOARD_HISTORY_BRANCH,
        path
      };

      const existingFile = await readFile(location);
      let history;
      let sha = null;

      if (existingFile === null || existingFile === undefined) {
        history = {
          schemaVersion: HISTORY_SCHEMA_VERSION,
          repository: record.repository,
          pullRequestNumber: record.pullRequestNumber,
          snapshots: []
        };
      } else {
        if (!existingFile || typeof existingFile !== 'object'
            || typeof existingFile.content !== 'string'
            || typeof existingFile.sha !== 'string'
            || !existingFile.sha.trim()) {
          throw new Error('GitHub dashboard history read returned incomplete file data.');
        }
        let parsed;
        try {
          parsed = JSON.parse(existingFile.content);
        } catch {
          throw new Error('GitHub dashboard history file must contain valid JSON.');
        }
        validateHistory(parsed, record);
        sha = existingFile.sha;
        history = parsed;
      }

      const appended = appendDashboardHistory(history, record, { limit: historyLimit });
      if (!appended.changed) {
        return { changed: false, repository: storageRepository, path, branch: DASHBOARD_HISTORY_BRANCH, sha };
      }

      const content = serializeDashboardHistory(appended.history);
      const saved = await writeFile({
        ...location,
        sha,
        content
      });
      if (!saved || typeof saved.sha !== 'string' || !saved.sha.trim()) {
        throw new Error('GitHub dashboard history write did not return a blob SHA.');
      }

      return {
        changed: true,
        repository: storageRepository,
        path,
        branch: DASHBOARD_HISTORY_BRANCH,
        sha: saved.sha
      };
    }
  });
}
