const REPOSITORY = /^conz20\/[A-Za-z0-9_.-]+$/;
const AUTHORITATIVE_LABELS = Object.freeze({
  security: new Set(['security', 'vulnerability', 'data-loss', 'privacy']),
  bug: new Set(['bug', 'defect', 'regression', 'crash']),
  feature: new Set(['enhancement', 'feature', 'feature request']),
  documentation: new Set(['documentation', 'docs']),
  maintenance: new Set(['maintenance', 'dependencies', 'tooling'])
});
const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'for', 'from',
  'in', 'into', 'is', 'it', 'of', 'on', 'or', 'the', 'to', 'with'
]);

function validDate(value, field) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new TypeError(field + ' must be a valid timestamp.');
  }
  return Date.parse(value);
}

function validateIssue(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)
      || typeof item.repository !== 'string' || !REPOSITORY.test(item.repository)
      || !Number.isSafeInteger(item.number) || item.number < 1
      || item.url !== 'https://github.com/' + item.repository + '/issues/' + item.number
      || typeof item.title !== 'string' || item.title.trim().length < 4
      || !['open', 'closed'].includes(item.state)
      || !Array.isArray(item.labels)
      || !item.labels.every(label => typeof label === 'string' && label.trim().length > 0)) {
    throw new TypeError('invalid issue record for deterministic triage.');
  }
  const created = validDate(item.createdAt, 'createdAt');
  const updated = validDate(item.updatedAt, 'updatedAt');
  if (updated < created) throw new TypeError('issue update time cannot precede its creation time.');
  return { created, updated };
}

function categoryFor(labels) {
  const normalized = new Set(labels.map(label => label.trim().toLowerCase()));
  for (const category of ['security', 'bug', 'feature', 'documentation', 'maintenance']) {
    if ([...AUTHORITATIVE_LABELS[category]].some(label => normalized.has(label))) return category;
  }
  return 'other';
}

/**
 * Rank open issue metadata for human attention. Labels are hints, not proof;
 * no issue is closed, edited, assigned, or otherwise mutated.
 */
export function rankIssues(items, { now = new Date() } = {}) {
  if (!Array.isArray(items)) throw new TypeError('issues must be an array.');
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new TypeError('now must be a valid observation time.');
  }
  const observed = now.getTime();
  return items.map(item => {
    const dates = validateIssue(item);
    if (item.state !== 'open') return null;
    const category = categoryFor(item.labels);
    const ageDays = Math.max(0, Math.floor((observed - dates.updated) / 86400000));
    const reasons = [];
    let score = category === 'security' ? 100
      : category === 'bug' ? 85
      : category === 'feature' ? 55
      : category === 'documentation' ? 35
      : category === 'maintenance' ? 30 : 40;

    if (category === 'security') reasons.push('security-label-review-required');
    if (category === 'bug') reasons.push('bug-label');
    if (ageDays >= 30) {
      score += 10;
      reasons.push('stale-open-issue');
    } else if (ageDays >= 7) {
      score += 5;
      reasons.push('aging-open-issue');
    }
    score = Math.min(100, score);
    const priority = category === 'security' ? 'critical-review'
      : category === 'bug' ? 'action-required'
      : ageDays >= 30 ? 'inspect-stale'
      : 'normal';
    return {
      repository: item.repository,
      number: item.number,
      url: item.url,
      category,
      status: 'open',
      priority,
      score,
      ageDays,
      reasons,
      linkedPullRequestCount: Array.isArray(item.linkedPullRequests)
        ? item.linkedPullRequests.length : 0
    };
  }).filter(Boolean).sort((a, b) =>
    b.score - a.score || b.ageDays - a.ageDays
    || a.repository.localeCompare(b.repository) || a.number - b.number
  );
}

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
 * Return pairwise duplicate candidates from title metadata only. The score is
 * a review signal, not a semantic verdict. Nothing is closed or modified.
 */
export function findDuplicateIssueCandidates(items, { threshold = 0.72 } = {}) {
  if (!Array.isArray(items)) throw new TypeError('issues must be an array.');
  if (typeof threshold !== 'number' || !Number.isFinite(threshold)
      || threshold < 0.5 || threshold > 1) {
    throw new TypeError('threshold must be between 0.5 and 1.');
  }
  const open = items.filter(item => {
    validateIssue(item);
    return item.state === 'open';
  }).map(item => ({ item, tokens: titleTokens(item.title) }));
  const candidates = [];
  for (let left = 0; left < open.length; left += 1) {
    for (let right = left + 1; right < open.length; right += 1) {
      const a = open[left];
      const b = open[right];
      if (a.item.repository === b.item.repository && a.item.number === b.item.number) continue;
      const score = similarity(a.tokens, b.tokens);
      if (a.tokens.size < 3 || b.tokens.size < 3 || score < threshold) continue;
      candidates.push({
        issues: [a.item, b.item].map(item => ({
          repository: item.repository,
          number: item.number,
          url: item.url
        })).sort((x, y) => x.repository.localeCompare(y.repository) || x.number - y.number),
        similarity: Number(score.toFixed(3)),
        confidence: score >= 0.9 ? 'high' : 'possible',
        action: 'owner-review-suggestion'
      });
    }
  }
  return candidates.sort((a, b) =>
    b.similarity - a.similarity
    || a.issues[0].repository.localeCompare(b.issues[0].repository)
    || a.issues[0].number - b.issues[0].number
  );
}
