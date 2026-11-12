const HISTORY_SCHEMA_VERSION = 1;
const DEFAULT_HISTORY_LIMIT = 100;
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
  if (typeof repository !== 'string' || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
    throw new TypeError('repository must be an owner/name identifier.');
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

export function dashboardHistoryPath(record) {
  requireObject(record, 'record');
  validateRepository(record.repository);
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
  if (history.schemaVersion !== HISTORY_SCHEMA_VERSION) {
    throw new TypeError('history schemaVersion is not supported.');
  }
  if (history.repository !== record.repository || history.pullRequestNumber !== record.pullRequestNumber) {
    throw new Error('history does not match the repository and pull request.');
  }
  if (!Array.isArray(history.snapshots)) {
    throw new TypeError('history snapshots must be an array.');
  }
  for (const snapshot of history.snapshots) {
    if (!snapshot || snapshot.schemaVersion !== HISTORY_SCHEMA_VERSION
        || snapshot.repository !== history.repository
        || snapshot.pullRequestNumber !== history.pullRequestNumber) {
      throw new TypeError('history contains a mismatched snapshot.');
    }
  }
}

export function appendDashboardHistory(history, record, { limit = DEFAULT_HISTORY_LIMIT } = {}) {
  requireObject(record, 'record');
  if (record.schemaVersion !== HISTORY_SCHEMA_VERSION) {
    throw new TypeError('record schemaVersion is not supported.');
  }
  requireCount(limit, 'limit');
  if (limit < 1) {
    throw new TypeError('limit must be greater than zero.');
  }

  validateHistory(history, record);
  const snapshots = history.snapshots;
  const latest = snapshots.at(-1);

  if (latest && comparableState(latest) === comparableState(record)) {
    return { history, changed: false };
  }

  if (latest && Date.parse(record.observedAt) < Date.parse(latest.observedAt)) {
    throw new Error('record observedAt cannot be older than the latest history snapshot.');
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
  validateHistory(history, {
    repository: history.repository,
    pullRequestNumber: history.pullRequestNumber
  });
  return JSON.stringify(history, null, 2) + '\n';
}
