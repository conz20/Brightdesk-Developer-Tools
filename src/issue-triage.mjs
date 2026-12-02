const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const PRIORITY_LABELS = new Set(['priority:critical', 'priority:high', 'critical', 'urgent', 'security']);
const BUG_LABELS = new Set(['bug', 'type:bug']);
const DEFERRED_STATES = new Set(['closed']);

function validDate(value, name) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new TypeError(name + ' must be a valid timestamp.');
  }
  return Date.parse(value);
}

function validateIssue(issue) {
  if (!issue || typeof issue !== 'object' || Array.isArray(issue)
      || typeof issue.repository !== 'string' || !REPOSITORY.test(issue.repository)
      || !Number.isSafeInteger(issue.number) || issue.number < 1
      || typeof issue.title !== 'string' || !issue.title.trim()
      || issue.title.length > 500
      || issue.url !== 'https://github.com/' + issue.repository + '/issues/' + issue.number
      || !['open', 'closed'].includes(issue.state)
      || !Array.isArray(issue.labels)
      || !issue.labels.every(label => typeof label === 'string' && label.length <= 100)
      || !Number.isSafeInteger(issue.comments ?? 0) || (issue.comments ?? 0) < 0) {
    throw new TypeError('invalid GitHub issue record.');
  }
  const created = validDate(issue.createdAt, 'createdAt');
  const updated = validDate(issue.updatedAt, 'updatedAt');
  if (updated < created) throw new TypeError('issue update time cannot precede its creation time.');
  return { created, updated };
}

/**
 * Deterministically rank already-fetched GitHub issues for human attention.
 * This function performs no I/O and never changes issue state or metadata.
 */
export function rankGitHubIssues(issues, { now = new Date() } = {}) {
  if (!Array.isArray(issues)) throw new TypeError('issues must be an array.');
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError('now must be a valid observation time.');
  }
  const observed = now.getTime();
  return issues.map(issue => {
    const dates = validateIssue(issue);
    const labels = new Set(issue.labels.map(label => label.trim().toLowerCase()));
    const ageDays = Math.max(0, Math.floor((observed - dates.updated) / 86400000));
    const reasons = [];
    let score = 20;

    if ([...PRIORITY_LABELS].some(label => labels.has(label))) {
      score += 45;
      reasons.push('urgent-or-security-label');
    }
    if ([...BUG_LABELS].some(label => labels.has(label))) {
      score += 15;
      reasons.push('bug');
    }
    if (ageDays >= 30 && issue.state === 'open') {
      score += 15;
      reasons.push('stale-issue');
    } else if (ageDays >= 7 && issue.state === 'open') {
      score += 8;
      reasons.push('aging-issue');
    }
    if ((issue.comments ?? 0) >= 10 && issue.state === 'open') {
      score += 5;
      reasons.push('high-discussion');
    }
    const priority = issue.state === 'closed' ? 'deferred'
      : score >= 70 ? 'action-required'
      : score >= 45 ? 'owner-attention'
      : score >= 30 ? 'inspect'
      : 'normal';
    return {
      repository: issue.repository,
      number: issue.number,
      title: issue.title,
      url: issue.url,
      state: issue.state,
      priority,
      score: Math.min(100, score),
      ageDays,
      reasons
    };
  }).sort((a, b) =>
    b.score - a.score
    || b.ageDays - a.ageDays
    || a.repository.localeCompare(b.repository)
    || a.number - b.number
  );
}

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'in',
  'is', 'it', 'of', 'on', 'or', 'the', 'to', 'with'
]);

function titleTokens(title) {
  return new Set(title.toLowerCase().normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().split(/\s+/)
    .filter(token => token.length > 1 && !STOP_WORDS.has(token)));
}

function similarity(left, right) {
  const union = new Set([...left, ...right]);
  if (union.size === 0) return 0;
  let intersection = 0;
  for (const token of left) if (right.has(token)) intersection += 1;
  return intersection / union.size;
}

/**
 * Return review suggestions only. Similar titles are not proof of duplication;
 * no issue is closed, labelled, edited or otherwise written by this function.
 */
export function findPotentialDuplicateIssues(issues, { threshold = 0.8 } = {}) {
  if (!Array.isArray(issues)) throw new TypeError('issues must be an array.');
  if (typeof threshold !== 'number' || !Number.isFinite(threshold)
      || threshold < 0.5 || threshold > 1) {
    throw new TypeError('threshold must be between 0.5 and 1.');
  }
  const normalized = issues.map(issue => {
    validateIssue(issue);
    return { issue, tokens: titleTokens(issue.title) };
  }).filter(entry => entry.issue.state === 'open');
  const candidates = [];
  for (let i = 0; i < normalized.length; i += 1) {
    for (let j = i + 1; j < normalized.length; j += 1) {
      const left = normalized[i];
      const right = normalized[j];
      if (left.issue.repository === right.issue.repository
          && left.issue.number === right.issue.number) continue;
      if (left.tokens.size < 3 || right.tokens.size < 3) continue;
      const score = similarity(left.tokens, right.tokens);
      if (score >= threshold) {
        candidates.push({
          first: { repository: left.issue.repository, number: left.issue.number, url: left.issue.url },
          second: { repository: right.issue.repository, number: right.issue.number, url: right.issue.url },
          similarity: Number(score.toFixed(3)),
          reason: 'similar-title-review-required'
        });
      }
    }
  }
  return candidates.sort((a, b) =>
    b.similarity - a.similarity
    || a.first.repository.localeCompare(b.first.repository)
    || a.first.number - b.first.number
    || a.second.repository.localeCompare(b.second.repository)
    || a.second.number - b.second.number
  );
}
