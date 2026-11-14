const PASSING_CONCLUSIONS = new Set(['success']);
const FAILING_CONCLUSIONS = new Set(['failure', 'timed_out', 'action_required', 'startup_failure', 'stale']);
const INCOMPLETE_CONCLUSIONS = new Set(['cancelled', 'canceled', 'skipped']);
const RESOLVED_FINDING_STATES = new Set(['resolved', 'dismissed', 'fixed', 'closed']);
const KNOWN_SECURITY_SEVERITIES = new Set(['critical', 'high', 'medium', 'low', 'error', 'warning', 'note']);
const PENDING_STATUSES = new Set(['queued', 'requested', 'waiting', 'pending', 'in_progress', 'startup_in_progress']);

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeReview(review, index) {
  const reviewer = text(review?.reviewer)
    || text(review?.user?.login)
    || (review?.user?.id !== undefined ? String(review.user.id) : 'review-' + index);
  return {
    reviewer,
    state: text(review?.state).toUpperCase(),
    commitId: text(review?.commitId) || text(review?.commit_id),
    submittedAt: text(review?.submittedAt) || text(review?.submitted_at)
  };
}

function latestReviews(reviews) {
  const latestByReviewer = new Map();
  reviews.map(normalizeReview).forEach(review => {
    const previous = latestByReviewer.get(review.reviewer);
    const previousTime = previous ? Date.parse(previous.submittedAt) || 0 : -1;
    const currentTime = Date.parse(review.submittedAt) || 0;
    if (!previous || currentTime >= previousTime) latestByReviewer.set(review.reviewer, review);
  });
  return [...latestByReviewer.values()];
}

function inspectChecks(checks) {
  if (checks.length === 0) {
    return { state: 'not-run', total: 0, passed: 0, pending: 0, blocked: 0, reasons: [] };
  }

  let passed = 0;
  let pending = 0;
  let blocked = 0;
  let unknown = 0;
  const reasons = [];

  for (const check of checks) {
    if (!check || typeof check !== 'object' || Array.isArray(check)) {
      unknown += 1;
      reasons.push('check-state-unknown');
      continue;
    }

    const status = text(check.status).toLowerCase();
    const conclusion = text(check.conclusion).toLowerCase();

    if (status === 'completed') {
      if (!conclusion) {
        unknown += 1;
        reasons.push('check-result-unknown');
      } else if (PASSING_CONCLUSIONS.has(conclusion)) {
        passed += 1;
      } else {
        blocked += 1;
        if (INCOMPLETE_CONCLUSIONS.has(conclusion)) reasons.push('check-' + conclusion);
        else if (FAILING_CONCLUSIONS.has(conclusion)) reasons.push('check-failed');
        else reasons.push('check-result-unknown');
      }
    } else if (PENDING_STATUSES.has(status)) {
      pending += 1;
    } else {
      unknown += 1;
      reasons.push('check-state-unknown');
    }
  }

  return {
    state: blocked > 0 ? 'blocked' : unknown > 0 ? 'unknown' : pending > 0 ? 'pending' : 'passed',
    total: checks.length,
    passed,
    pending,
    blocked,
    reasons: [...new Set(reasons)]
  };
}

function inspectSecurityFindings(findings) {
  let unresolvedHigh = 0;
  for (const finding of findings) {
    if (!finding || typeof finding !== 'object' || Array.isArray(finding) || !text(finding.severity)) {
      return { valid: false, unresolvedHigh: null };
    }

    const state = text(finding.state).toLowerCase();
    const resolved = finding.resolved === true || RESOLVED_FINDING_STATES.has(state);
    const severity = text(finding.severity).toLowerCase();
    if (!KNOWN_SECURITY_SEVERITIES.has(severity)) {
      return { valid: false, unresolvedHigh: null };
    }
    if (!resolved && (severity === 'critical' || severity === 'high')) {
      unresolvedHigh += 1;
    }
  }
  return { valid: true, unresolvedHigh };
}

/**
 * Classify one already-fetched pull-request evidence snapshot.
 * No I/O, network access or writes occur in this function.
 *
 * Required inputs: headSha, mergeable, checks, reviews,
 * approvalRequirementSatisfied, unresolvedConversations and securityFindings.
 * approvalRequirementSatisfied must come from current repository review-policy
 * evidence; an individual approval is not a substitute for that evidence.
 */
export function classifyPullRequest(snapshot = {}) {
  const headSha = text(snapshot.headSha) || null;
  const reasons = [];
  const base = {
    headSha,
    reasons,
    checkSummary: { total: 0, passed: 0, pending: 0, blocked: 0 },
    reviewSummary: { currentApprovals: 0, staleApprovals: 0, currentChangesRequested: 0, currentComments: 0 },
    approvalRequirementSatisfied: typeof snapshot.approvalRequirementSatisfied === 'boolean'
      ? snapshot.approvalRequirementSatisfied
      : null,
    unresolvedConversations: Number.isInteger(snapshot.unresolvedConversations) ? snapshot.unresolvedConversations : null,
    unresolvedHighSeverityFindings: null
  };

  const notInspected = reason => {
    reasons.push(reason);
    return { ...base, status: 'not-inspected', reasons: [...reasons] };
  };

  if (!headSha) return notInspected('missing-head-sha');
  if (snapshot.draft === true) return { ...base, status: 'draft' };
  if (snapshot.mergeable === false) return { ...base, status: 'conflicted', reasons: ['merge-conflict'] };
  if (snapshot.mergeable !== true) return notInspected('mergeability-unknown');
  if (!Array.isArray(snapshot.checks)) return notInspected('checks-not-loaded');
  if (!Array.isArray(snapshot.reviews)) return notInspected('reviews-not-loaded');
  if (typeof snapshot.approvalRequirementSatisfied !== 'boolean') return notInspected('approval-policy-not-loaded');
  if (!Number.isInteger(snapshot.unresolvedConversations) || snapshot.unresolvedConversations < 0) {
    return notInspected('review-conversations-not-loaded');
  }
  if (!Array.isArray(snapshot.securityFindings)) return notInspected('security-findings-not-loaded');

  const security = inspectSecurityFindings(snapshot.securityFindings);
  if (!security.valid) return notInspected('security-findings-invalid');
  base.unresolvedHighSeverityFindings = security.unresolvedHigh;

  const checks = inspectChecks(snapshot.checks);
  base.checkSummary = {
    total: checks.total,
    passed: checks.passed,
    pending: checks.pending,
    blocked: checks.blocked
  };

  const latest = latestReviews(snapshot.reviews);
  const currentReviews = latest.filter(review => review.commitId === headSha);
  const currentApprovals = currentReviews.filter(review => review.state === 'APPROVED').length;
  const currentChangesRequested = currentReviews.filter(review => review.state === 'CHANGES_REQUESTED').length;
  const currentComments = currentReviews.filter(review => review.state === 'COMMENTED').length;
  const staleApprovals = latest.filter(review => review.state === 'APPROVED' && review.commitId !== headSha).length;

  base.reviewSummary = { currentApprovals, staleApprovals, currentChangesRequested, currentComments };
  if (staleApprovals > 0) reasons.push('stale-approval');
  if (currentChangesRequested > 0) reasons.push('changes-requested');
  if (!snapshot.approvalRequirementSatisfied) reasons.push('approval-requirement-unmet');
  if (snapshot.unresolvedConversations > 0) reasons.push('unresolved-conversations');
  if (base.unresolvedHighSeverityFindings > 0) reasons.push('unresolved-high-severity-finding');
  reasons.push(...checks.reasons);

  if (currentChangesRequested > 0
      || snapshot.unresolvedConversations > 0
      || base.unresolvedHighSeverityFindings > 0
      || checks.state === 'blocked') {
    return { ...base, status: 'needs-work', reasons: [...new Set(reasons)] };
  }
  if (checks.state === 'unknown') {
    return { ...base, status: 'not-inspected', reasons: [...new Set(reasons)] };
  }
  if (checks.state === 'pending') {
    reasons.push('checks-running');
    return { ...base, status: 'checking', reasons: [...new Set(reasons)] };
  }
  if (checks.state === 'not-run') {
    reasons.push('checks-not-run');
    return { ...base, status: 'ci-not-run', reasons: [...new Set(reasons)] };
  }
  if (!snapshot.approvalRequirementSatisfied) {
    return {
      ...base,
      status: currentComments > 0 ? 'reviewable' : 'waiting-for-review',
      reasons: [...new Set(reasons)]
    };
  }

  return { ...base, status: 'ready-for-owner-review', reasons: [...new Set(reasons)] };
}
