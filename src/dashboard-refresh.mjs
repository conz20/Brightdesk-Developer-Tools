import { classifyPullRequest } from './pull-request-status.mjs';

const SHA_PATTERN = /^[a-f0-9]{40}$/i;

function validateDependencies({ queueClient, inspectPullRequest, historyStore }) {
  if (!queueClient || typeof queueClient.listPortfolioOpenPullRequests !== 'function') {
    throw new TypeError('queueClient.listPortfolioOpenPullRequests is required.');
  }
  if (typeof inspectPullRequest !== 'function') {
    throw new TypeError('inspectPullRequest must be a function.');
  }
  if (!historyStore || typeof historyStore.save !== 'function') {
    throw new TypeError('historyStore.save is required.');
  }
}

function validateObservationTime(now) {
  const value = now();
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new TypeError('now must return a valid UTC observation time.');
  }
  return value.toISOString();
}

function validateQueueResult(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)
      || typeof result.complete !== 'boolean'
      || !Array.isArray(result.pullRequests)) {
    throw new TypeError('portfolio queue result is invalid.');
  }
  for (const item of result.pullRequests) {
    if (!item || typeof item !== 'object' || Array.isArray(item)
        || typeof item.repository !== 'string'
        || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(item.repository)
        || !Number.isSafeInteger(item.number) || item.number < 1
        || item.url !== 'https://github.com/' + item.repository + '/pull/' + item.number
        || typeof item.headSha !== 'string' || !SHA_PATTERN.test(item.headSha)
        || typeof item.draft !== 'boolean') {
      throw new TypeError('portfolio queue contains invalid pull-request metadata.');
    }
  }
}

function emptyResult(complete, reason) {
  return { complete, inspected: 0, persisted: 0, items: [], reason };
}

function safeFailure(error, fallback) {
  const allowed = new Set(['rate-limited', 'forbidden', 'authentication-required']);
  const reason = allowed.has(error?.kind) ? error.kind : fallback;
  const result = { reason };
  if (reason === 'rate-limited' && Number.isSafeInteger(error?.retryAt) && error.retryAt > 0) {
    result.retryAt = error.retryAt;
  }
  return result;
}

/**
 * Refresh durable dashboard history from a complete owner-approved PR queue.
 *
 * The queue and detail reader are read-only. History writes are performed
 * sequentially to avoid concurrent GitHub Contents updates racing on one
 * branch. Only complete, current-head evidence is persisted; missing data,
 * drafts and conflicts are displayed but not converted into fabricated zeros.
 */
export async function refreshDashboardHistory({
  queueClient,
  inspectPullRequest,
  historyStore,
  now = () => new Date()
} = {}) {
  validateDependencies({ queueClient, inspectPullRequest, historyStore });
  if (typeof now !== 'function') throw new TypeError('now must be a function.');

  const queue = await queueClient.listPortfolioOpenPullRequests();
  validateQueueResult(queue);
  if (!queue.complete) {
    const limitedRepository = Array.isArray(queue.repositories)
      ? queue.repositories.find(item => item?.error?.kind === 'rate-limited')
      : null;
    const retryAt = Number.isSafeInteger(limitedRepository?.error?.retryAt)
      ? limitedRepository.error.retryAt
      : undefined;
    return {
      ...emptyResult(false, limitedRepository ? 'rate-limited' : 'portfolio-incomplete'),
      ...(retryAt === undefined ? {} : { retryAt })
    };
  }

  const observedAt = validateObservationTime(now);
  const items = [];
  let inspected = 0;
  let persisted = 0;
  let complete = true;
  let paused = null;

  for (const pullRequest of queue.pullRequests) {
    if (paused) {
      complete = false;
      items.push({
        repository: pullRequest.repository,
        pullRequestNumber: pullRequest.number,
        headSha: pullRequest.headSha,
        status: 'not-inspected',
        persisted: false,
        reason: paused.reason,
        ...(paused.retryAt === undefined ? {} : { retryAt: paused.retryAt })
      });
      continue;
    }
    let evidence;
    try {
      evidence = await inspectPullRequest(pullRequest);
      inspected += 1;
    } catch (error) {
      complete = false;
      const failure = safeFailure(error, 'inspection-failed');
      items.push({
        repository: pullRequest.repository,
        pullRequestNumber: pullRequest.number,
        headSha: pullRequest.headSha,
        status: 'not-inspected',
        persisted: false,
        ...failure
      });
      if (failure.reason === 'rate-limited') paused = failure;
      continue;
    }

    if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence)) {
      complete = false;
      items.push({
        repository: pullRequest.repository,
        pullRequestNumber: pullRequest.number,
        headSha: pullRequest.headSha,
        status: 'not-inspected',
        persisted: false,
        reason: 'inspection-incomplete'
      });
      continue;
    }

    if (evidence.headSha !== pullRequest.headSha) {
      complete = false;
      items.push({
        repository: pullRequest.repository,
        pullRequestNumber: pullRequest.number,
        headSha: pullRequest.headSha,
        status: 'not-inspected',
        persisted: false,
        reason: 'head-changed-during-refresh'
      });
      continue;
    }

    let classification;
    try {
      classification = classifyPullRequest(evidence);
    } catch {
      classification = { status: 'not-inspected', reasons: ['evidence-invalid'] };
    }

    // These statuses can be returned before all evidence is inspected. The
    // history schema requires exact review/check counts, so do not persist
    // partial zero-filled summaries for drafts, conflicts or unknown evidence.
    if (['not-inspected', 'draft', 'conflicted'].includes(classification.status)) {
      complete = false;
      items.push({
        repository: pullRequest.repository,
        pullRequestNumber: pullRequest.number,
        headSha: pullRequest.headSha,
        status: classification.status,
        persisted: false,
        reason: classification.status === 'not-inspected'
          ? 'evidence-incomplete'
          : 'full-evidence-required-for-history',
        reasons: classification.reasons ?? []
      });
      continue;
    }

    const historyRecord = {
      repository: pullRequest.repository,
      pullRequestNumber: pullRequest.number,
      pullRequestUrl: pullRequest.url,
      headSha: pullRequest.headSha,
      observedAt,
      status: classification.status,
      checkSummary: classification.checkSummary,
      reviewSummary: classification.reviewSummary,
      unresolvedConversations: classification.unresolvedConversations,
      unresolvedHighSeverityFindings: classification.unresolvedHighSeverityFindings
    };

    try {
      const saved = await historyStore.save(historyRecord);
      const changed = saved?.changed === true;
      if (changed) persisted += 1;
      items.push({
        repository: pullRequest.repository,
        pullRequestNumber: pullRequest.number,
        headSha: pullRequest.headSha,
        status: classification.status,
        persisted: changed,
        path: typeof saved?.path === 'string' ? saved.path : null,
        reasons: classification.reasons ?? []
      });
    } catch (error) {
      complete = false;
      const failure = safeFailure(error, 'history-write-failed');
      items.push({
        repository: pullRequest.repository,
        pullRequestNumber: pullRequest.number,
        headSha: pullRequest.headSha,
        status: classification.status,
        persisted: false,
        ...failure
      });
      if (failure.reason === 'rate-limited') paused = failure;
    }
  }

  return { complete, inspected, persisted, items };
}
