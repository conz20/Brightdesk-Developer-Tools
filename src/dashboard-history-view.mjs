const SHA_PATTERN = /^[a-f0-9]{40}$/i;
const REVIEW_COUNTS = [
  'currentApprovals',
  'staleApprovals',
  'currentChangesRequested',
  'currentComments'
];

function validateQueueItem(item) {
  return Boolean(item && typeof item === 'object' && !Array.isArray(item)
    && typeof item.repository === 'string'
    && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(item.repository)
    && Number.isSafeInteger(item.number) && item.number > 0
    && item.url === 'https://github.com/' + item.repository + '/pull/' + item.number
    && typeof item.headSha === 'string' && SHA_PATTERN.test(item.headSha));
}

function validCountSummary(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return keys.every(key => Number.isSafeInteger(value[key]) && value[key] >= 0);
}

function normalizeHistory(history, queueItem) {
  if (!history || typeof history !== 'object' || Array.isArray(history)
      || history.schemaVersion !== 1
      || history.repository !== queueItem.repository
      || history.pullRequestNumber !== queueItem.number
      || !Array.isArray(history.snapshots)
      || history.snapshots.length < 1
      || history.snapshots.length > 100) {
    throw new Error('history data is invalid.');
  }
  const latest = history.snapshots.at(-1);
  if (!latest || latest.schemaVersion !== 1
      || latest.repository !== queueItem.repository
      || latest.pullRequestNumber !== queueItem.number
      || latest.pullRequestUrl !== queueItem.url
      || typeof latest.headSha !== 'string' || !SHA_PATTERN.test(latest.headSha)
      || typeof latest.observedAt !== 'string'
      || !Number.isFinite(Date.parse(latest.observedAt))
      || new Date(Date.parse(latest.observedAt)).toISOString() !== latest.observedAt
      || typeof latest.status !== 'string'
      || !validCountSummary(latest.checks, ['total', 'passed', 'pending', 'blocked'])
      || latest.checks.total !== latest.checks.passed + latest.checks.pending + latest.checks.blocked
      || !validCountSummary(latest.reviews, REVIEW_COUNTS)
      || !Number.isSafeInteger(latest.unresolvedConversations) || latest.unresolvedConversations < 0
      || !Number.isSafeInteger(latest.unresolvedHighSeverityFindings) || latest.unresolvedHighSeverityFindings < 0) {
    throw new Error('history snapshot is invalid.');
  }

  return {
    observedAt: latest.observedAt,
    headSha: latest.headSha.toLowerCase(),
    status: latest.status,
    checks: {
      total: latest.checks.total,
      passed: latest.checks.passed,
      pending: latest.checks.pending,
      blocked: latest.checks.blocked
    },
    reviews: {
      currentApprovals: latest.reviews.currentApprovals,
      staleApprovals: latest.reviews.staleApprovals,
      currentChangesRequested: latest.reviews.currentChangesRequested,
      currentComments: latest.reviews.currentComments
    },
    unresolvedConversations: latest.unresolvedConversations,
    unresolvedHighSeverityFindings: latest.unresolvedHighSeverityFindings
  };
}

function baseItem(queueItem) {
  return {
    repository: queueItem.repository,
    pullRequestNumber: queueItem.number,
    pullRequestUrl: queueItem.url
  };
}

function rateLimitItem(queueItem, retryAt) {
  return {
    ...baseItem(queueItem),
    historyStatus: 'rate-limited',
    snapshotCount: 0,
    latest: null,
    ...(Number.isSafeInteger(retryAt) && retryAt > 0 ? { retryAt } : {})
  };
}

/**
 * Read the saved GitHub history for each currently open PR in the complete
 * owner-approved portfolio queue. Only the latest minimal snapshot is exposed.
 * The underlying history store validates the full schema and repository
 * identity. This view deliberately never copies PR text or comments.
 */
export async function loadDashboardHistoryView({
  queueClient,
  historyStore
} = {}) {
  if (!queueClient || typeof queueClient.listPortfolioOpenPullRequests !== 'function') {
    throw new TypeError('queueClient.listPortfolioOpenPullRequests is required.');
  }
  if (!historyStore || typeof historyStore.load !== 'function') {
    throw new TypeError('historyStore.load is required.');
  }

  const queue = await queueClient.listPortfolioOpenPullRequests();
  if (!queue || typeof queue !== 'object' || Array.isArray(queue)
      || typeof queue.complete !== 'boolean'
      || !Array.isArray(queue.pullRequests)) {
    return { complete: false, checked: 0, items: [], reason: 'portfolio-invalid' };
  }
  if (!queue.complete) {
    return { complete: false, checked: 0, items: [], reason: 'portfolio-incomplete' };
  }
  if (!queue.pullRequests.every(validateQueueItem)) {
    return { complete: false, checked: 0, items: [], reason: 'portfolio-invalid' };
  }

  const items = [];
  let complete = true;
  let checked = 0;
  let paused = null;

  for (const queueItem of queue.pullRequests) {
    if (paused) {
      items.push(rateLimitItem(queueItem, paused.retryAt));
      continue;
    }

    checked += 1;
    try {
      const history = await historyStore.load({
        repository: queueItem.repository,
        pullRequestNumber: queueItem.number
      });
      if (history === null || history === undefined) {
        items.push({
          ...baseItem(queueItem),
          historyStatus: 'not-recorded',
          snapshotCount: 0,
          latest: null
        });
        continue;
      }
      const latest = normalizeHistory(history, queueItem);
      items.push({
        ...baseItem(queueItem),
        historyStatus: 'loaded',
        snapshotCount: history.snapshots.length,
        latest
      });
    } catch (error) {
      complete = false;
      if (error?.kind === 'rate-limited') {
        paused = {
          reason: 'rate-limited',
          retryAt: Number.isSafeInteger(error.retryAt) ? error.retryAt : null
        };
        items.push(rateLimitItem(queueItem, paused.retryAt));
      } else {
        items.push({
          ...baseItem(queueItem),
          historyStatus: 'unavailable',
          snapshotCount: 0,
          latest: null
        });
      }
    }
  }

  return {
    complete,
    checked,
    items,
    ...(paused ? {
      reason: 'rate-limited',
      ...(paused.retryAt === null ? {} : { retryAt: paused.retryAt })
    } : {})
  };
}
