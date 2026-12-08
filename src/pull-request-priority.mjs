import { classifyPullRequest } from './pull-request-status.mjs';

const STATUS_BASE = Object.freeze({
  'needs-work': 100,
  'ready-for-owner-review': 90,
  reviewable: 80,
  'waiting-for-review': 70,
  'ci-not-run': 60,
  checking: 50,
  'not-inspected': 40,
  conflicted: 30,
  draft: 0
});
const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SHA = /^[a-f0-9]{40}$/i;
const IGNORED_SHARED_FILES = new Set([
  'README.md', 'package-lock.json', 'npm-shrinkwrap.json', 'pnpm-lock.yaml',
  'yarn.lock', 'Cargo.lock', 'CHANGELOG.md', 'LICENSE', 'LICENSE.md'
]);

function requireDate(value, label) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new TypeError(label + ' must be a valid timestamp.');
  }
  return Date.parse(value);
}

function validateItem(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)
      || typeof item.repository !== 'string' || !REPOSITORY.test(item.repository)
      || !Number.isSafeInteger(item.number) || item.number < 1
      || item.url !== 'https://github.com/' + item.repository + '/pull/' + item.number
      || typeof item.author !== 'string' || !/^[A-Za-z0-9-]{1,39}$/.test(item.author)
      || typeof item.headSha !== 'string' || !SHA.test(item.headSha)
      || typeof item.draft !== 'boolean'
      || !item.classification || typeof item.classification !== 'object'
      || !Object.hasOwn(STATUS_BASE, item.classification.status)) {
    throw new TypeError('invalid pull-request record for deterministic ranking.');
  }
  const created = requireDate(item.createdAt, 'createdAt');
  const updated = requireDate(item.updatedAt, 'updatedAt');
  if (updated < created) throw new TypeError('pull-request update time cannot precede its creation time.');
  return { created, updated };
}

function effort(item) {
  const changedCount = Number.isSafeInteger(item.changedFiles)
    ? item.changedFiles
    : Array.isArray(item.changedFilePaths) ? item.changedFilePaths.length : null;
  const values = [changedCount, item.additions, item.deletions];
  if (!values.every(value => Number.isSafeInteger(value) && value >= 0)) return 'unknown';
  const lines = item.additions + item.deletions;
  if (changedCount <= 3 && lines <= 100) return 'easy';
  if (changedCount <= 10 && lines <= 500) return 'moderate';
  return 'complex';
}

/**
 * Rank already-classified PR evidence. This score orders human attention only;
 * it never changes the underlying classification or authorizes a merge.
 */
export function rankPullRequests(items, { now = new Date() } = {}) {
  if (!Array.isArray(items)) throw new TypeError('pull-request items must be an array.');
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError('now must be a valid observation time.');
  }
  const observed = now.getTime();
  const ranked = items.map(item => {
    const dates = validateItem(item);
    const status = item.classification.status;
    const reasons = [];
    let score = STATUS_BASE[status];
    const ageDays = Math.max(0, Math.floor((observed - dates.updated) / 86400000));

    if (status === 'needs-work') reasons.push('action-required');
    if (status === 'ready-for-owner-review') reasons.push('owner-review-ready');
    if (status === 'not-inspected') reasons.push('evidence-incomplete');
    if (ageDays >= 30 && status !== 'draft') {
      score += 10;
      reasons.push('stale-open-pr');
    } else if (ageDays >= 7 && status !== 'draft') {
      score += 5;
      reasons.push('aging-open-pr');
    }

    const classification = item.classification;
    const highFindings = Number.isSafeInteger(classification.unresolvedHighSeverityFindings)
      ? classification.unresolvedHighSeverityFindings : 0;
    const conversations = Number.isSafeInteger(classification.unresolvedConversations)
      ? classification.unresolvedConversations : 0;
    const reviews = classification.reviewSummary ?? {};
    if (highFindings > 0) {
      score += Math.min(20, highFindings * 10);
      reasons.push('unresolved-high-severity-security-findings');
    }
    if (conversations > 0) {
      score += Math.min(10, conversations * 3);
      reasons.push('unresolved-review-conversations');
    }
    if ((reviews.currentChangesRequested ?? 0) > 0) {
      score += 8;
      reasons.push('changes-requested');
    }
    if ((reviews.staleApprovals ?? 0) > 0) {
      score += 4;
      reasons.push('stale-approval');
    }

    score = Math.min(100, score);
    const priority = status === 'draft' ? 'deferred'
      : status === 'ready-for-owner-review' ? 'owner-review'
      : status === 'needs-work' || highFindings > 0 ? 'action-required'
      : status === 'not-inspected' ? 'inspect'
      : 'review';
    return {
      repository: item.repository,
      number: item.number,
      url: item.url,
      author: item.author,
      headSha: item.headSha.toLowerCase(),
      status,
      priority,
      score,
      effort: effort(item),
      ageDays,
      reasons,
      ...(item.details && typeof item.details === 'object' ? { details: item.details } : {})
    };
  });
  return ranked.sort((a, b) =>
    b.score - a.score
    || b.ageDays - a.ageDays
    || a.repository.localeCompare(b.repository)
    || a.number - b.number
  );
}

/**
 * Group PRs only when the caller supplies explicit shared issue references or
 * meaningful changed-file overlap. Generic docs and lockfiles are ignored.
 */
export function findRelatedPullRequestGroups(items) {
  if (!Array.isArray(items)) throw new TypeError('pull-request items must be an array.');
  const normalized = items.map(item => {
    validateItem(item);
    const linkedIssues = Array.isArray(item.linkedIssues)
      ? item.linkedIssues.filter(value => typeof value === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+#\d+$/.test(value))
      : [];
    const paths = Array.isArray(item.changedFilePaths) ? item.changedFilePaths : item.changedFiles;
    const changedFiles = Array.isArray(paths)
      ? paths.filter(value => typeof value === 'string' && value.trim() === value && value.length > 0
        && !IGNORED_SHARED_FILES.has(value.split('/').at(-1)))
      : [];
    return { ...item, linkedIssues, changedFiles };
  });

  const adjacency = normalized.map(() => new Set());
  const edgeReasons = new Map();
  for (let i = 0; i < normalized.length; i += 1) {
    for (let j = i + 1; j < normalized.length; j += 1) {
      const left = normalized[i];
      const right = normalized[j];
      const sharedIssues = left.linkedIssues.filter(value => right.linkedIssues.includes(value));
      const sharedFiles = left.changedFiles.filter(value => right.changedFiles.includes(value));
      if (sharedIssues.length || sharedFiles.length) {
        adjacency[i].add(j);
        adjacency[j].add(i);
        edgeReasons.set(i + ':' + j, {
          sharedIssues: sharedIssues.length,
          sharedFiles: sharedFiles.length
        });
      }
    }
  }

  const visited = new Set();
  const groups = [];
  for (let start = 0; start < normalized.length; start += 1) {
    if (visited.has(start) || adjacency[start].size === 0) continue;
    const stack = [start];
    const members = [];
    const reasons = new Set();
    visited.add(start);
    while (stack.length) {
      const current = stack.pop();
      members.push(current);
      for (const next of adjacency[current]) {
        const key = Math.min(current, next) + ':' + Math.max(current, next);
        const edge = edgeReasons.get(key);
        if (edge.sharedIssues) reasons.add('shared-issue');
        if (edge.sharedFiles) reasons.add('shared-files');
        if (!visited.has(next)) {
          visited.add(next);
          stack.push(next);
        }
      }
    }
    groups.push({
      pullRequests: members.map(index => ({
        repository: normalized[index].repository,
        number: normalized[index].number,
        url: normalized[index].url
      })).sort((a, b) => a.repository.localeCompare(b.repository) || a.number - b.number),
      reasons: [...reasons].sort()
    });
  }
  return groups.sort((a, b) =>
    a.pullRequests[0].repository.localeCompare(b.pullRequests[0].repository)
    || a.pullRequests[0].number - b.pullRequests[0].number
  );
}

/**
 * Inspect and rank the current owner-approved PR queue without persisting data.
 * Incomplete queues and rate limits remain visible; unknown evidence is never
 * upgraded to a passing classification.
 */
export async function rankPortfolioPullRequests({
  queueClient,
  inspectPullRequest,
  includeDetails = false,
  now = () => new Date()
} = {}) {
  if (!queueClient || typeof queueClient.listPortfolioOpenPullRequests !== 'function'
      || typeof inspectPullRequest !== 'function' || typeof now !== 'function'
      || typeof includeDetails !== 'boolean') {
    throw new TypeError('queueClient, inspectPullRequest, boolean includeDetails and now are required.');
  }
  const queue = await queueClient.listPortfolioOpenPullRequests();
  if (!queue || typeof queue !== 'object' || typeof queue.complete !== 'boolean'
      || !Array.isArray(queue.pullRequests)
      || (queue.repositories !== undefined && !Array.isArray(queue.repositories))) {
    throw new TypeError('portfolio pull-request queue is invalid.');
  }
  const unavailableRepositories = (queue.repositories ?? [])
    .filter(entry => entry && typeof entry === 'object' && entry.complete === false)
    .map(entry => {
      if (typeof entry.repository !== 'string' || !/^conz20\/[A-Za-z0-9_.-]+$/.test(entry.repository)) {
        throw new TypeError('portfolio queue contains an invalid unavailable repository.');
      }
      const kind = typeof entry.error?.kind === 'string' ? entry.error.kind : 'unknown-error';
      const allowedKinds = new Set([
        'rate-limited', 'forbidden', 'authentication-required', 'not-found-or-inaccessible',
        'network-unavailable', 'repository-not-allowlisted', 'invalid-pull-request-data',
        'invalid-api-response', 'github-unavailable', 'pagination-limit-reached'
      ]);
      return { repository: entry.repository, reason: allowedKinds.has(kind) ? kind : 'unknown-error' };
    });
  const portfolioRepositories = (queue.repositories ?? []).map(entry => {
    if (!entry || typeof entry !== 'object'
        || typeof entry.repository !== 'string' || !/^conz20\/[A-Za-z0-9_.-]+$/.test(entry.repository)
        || typeof entry.complete !== 'boolean'
        || !Array.isArray(entry.pullRequests)) {
      throw new TypeError('portfolio queue contains an invalid repository summary.');
    }
    const unavailable = unavailableRepositories.find(item => item.repository === entry.repository);
    return {
      repository: entry.repository,
      complete: entry.complete,
      pullRequestCount: entry.complete ? entry.pullRequests.length : null,
      ...(unavailable ? { reason: unavailable.reason } : {})
    };
  });

  if (!queue.complete) {
    const partialItems = queue.pullRequests.map(pullRequest => ({
      repository: pullRequest.repository,
      number: pullRequest.number,
      url: pullRequest.url,
      author: pullRequest.author,
      headSha: pullRequest.headSha,
      createdAt: pullRequest.createdAt,
      updatedAt: pullRequest.updatedAt,
      draft: pullRequest.draft,
      classification: { status: 'not-inspected', reasons: ['portfolio-incomplete'] }
    }));
    return {
      complete: false,
      inspected: 0,
      ranked: rankPullRequests(partialItems, { now: now() }),
      relatedGroups: findRelatedPullRequestGroups(partialItems),
      reason: 'portfolio-incomplete',
      unavailableRepositories,
      repositories: portfolioRepositories
    };
  }

  const items = [];
  let inspected = 0;
  let complete = true;
  let reason = null;
  let paused = false;
  for (const pullRequest of queue.pullRequests) {
    let classification;
    let evidence = null;
    if (!paused) {
      try {
        evidence = await inspectPullRequest(pullRequest, { includeDetails });
        inspected += 1;
      } catch (error) {
        complete = false;
        reason = error?.kind === 'rate-limited' ? 'rate-limited' : 'inspection-failed';
        if (error?.kind === 'rate-limited') paused = true;
      }
    }
    if (evidence && evidence.headSha === pullRequest.headSha) {
      try {
        classification = classifyPullRequest(evidence);
      } catch {
        classification = { status: 'not-inspected', reasons: ['evidence-invalid'] };
        complete = false;
      }
    } else {
      classification = {
        status: 'not-inspected',
        reasons: [paused ? 'rate-limit-paused' : evidence ? 'head-changed-during-inspection' : 'evidence-unavailable']
      };
      complete = false;
    }
    const detailFiles = Array.isArray(evidence?.displayDetails?.changedFiles)
      ? evidence.displayDetails.changedFiles
      : null;
    const changedFilePaths = Array.isArray(evidence?.changedFiles)
      ? evidence.changedFiles
      : detailFiles?.map(file => file.filename);
    const detailChangedFileCount = Number.isSafeInteger(evidence?.displayDetails?.changedFilesCount)
      ? evidence.displayDetails.changedFilesCount
      : null;
    const detailAdditions = Number.isSafeInteger(evidence?.displayDetails?.totalAdditions)
      ? evidence.displayDetails.totalAdditions
      : null;
    const detailDeletions = Number.isSafeInteger(evidence?.displayDetails?.totalDeletions)
      ? evidence.displayDetails.totalDeletions
      : null;
    items.push({
      repository: pullRequest.repository,
      number: pullRequest.number,
      url: pullRequest.url,
      author: pullRequest.author,
      headSha: pullRequest.headSha,
      createdAt: pullRequest.createdAt,
      updatedAt: pullRequest.updatedAt,
      draft: pullRequest.draft,
      classification,
      ...(Array.isArray(changedFilePaths) ? { changedFilePaths } : {}),
      ...(Number.isSafeInteger(detailChangedFileCount)
        ? { changedFiles: detailChangedFileCount }
        : Array.isArray(changedFilePaths) ? { changedFiles: changedFilePaths.length } : {}),
      ...(Number.isSafeInteger(detailAdditions) ? { additions: detailAdditions } : {}),
      ...(Number.isSafeInteger(detailDeletions) ? { deletions: detailDeletions } : {}),
      ...(Number.isSafeInteger(evidence?.changedFiles) ? { changedFiles: evidence.changedFiles } : {}),
      ...(Number.isSafeInteger(evidence?.additions) ? { additions: evidence.additions } : {}),
      ...(Number.isSafeInteger(evidence?.deletions) ? { deletions: evidence.deletions } : {}),
      ...(Array.isArray(evidence?.linkedIssues) ? { linkedIssues: evidence.linkedIssues } : {}),
      ...(includeDetails && evidence?.displayDetails ? { details: evidence.displayDetails } : {})
    });
  }

  const observation = now();
  const ranked = rankPullRequests(items, { now: observation });
  return {
    complete,
    inspected,
    ranked,
    relatedGroups: findRelatedPullRequestGroups(items),
    repositories: portfolioRepositories,
    unavailableRepositories,
    ...(reason ? { reason } : {})
  };
}

export function formatPullRequestPriorityReport(result) {
  if (!result || typeof result !== 'object' || !Array.isArray(result.ranked)) {
    throw new TypeError('priority report is invalid.');
  }
  const lines = [
    'Brightdesk pull-request priority',
    'Evidence refresh: ' + (result.complete ? 'complete' : 'incomplete'),
    'Inspected: ' + result.inspected,
    ''
  ];
  for (const item of result.ranked) {
    lines.push(
      item.priority.toUpperCase().padEnd(15) + ' ' + String(item.score).padStart(3)
      + '  ' + item.repository + ' #' + item.number + ' — ' + item.status
    );
    lines.push('  Effort: ' + item.effort + '; last updated ' + item.ageDays + ' days ago');
    if (item.reasons.length) lines.push('  Reasons: ' + item.reasons.join(', '));
    lines.push('  ' + item.url);
  }
  if (result.relatedGroups?.length) {
    lines.push('', 'Related pull-request groups (shared issue/file evidence only):');
    for (const group of result.relatedGroups) {
      lines.push('- ' + group.pullRequests.map(item => item.repository + ' #' + item.number).join(', ')
        + ' — ' + group.reasons.join(', '));
    }
  }
  if (!result.complete && result.reason) lines.push('', 'Refresh incomplete: ' + result.reason);
  if (result.unavailableRepositories?.length) {
    lines.push('', 'Repositories not inspected:');
    for (const entry of result.unavailableRepositories) {
      lines.push('- ' + entry.repository + ' — ' + entry.reason);
    }
  }
  return lines.join('\n');
}
