import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyPullRequest } from '../src/pull-request-status.mjs';

const passingCheck = { name: 'quality', status: 'completed', conclusion: 'success' };
const currentApproval = { reviewer: 'reviewer-a', state: 'APPROVED', commitId: 'head-1', submittedAt: '2026-11-12T00:00:00Z' };

function snapshot(overrides = {}) {
  return {
    headSha: 'head-1',
    draft: false,
    mergeable: true,
    checks: [passingCheck],
    reviews: [currentApproval],
    approvalRequirementSatisfied: true,
    unresolvedConversations: 0,
    securityFindings: [],
    ...overrides
  };
}

test('reports not-inspected when the current pull-request head is missing', () => {
  assert.equal(classifyPullRequest({ ...snapshot(), headSha: null }).status, 'not-inspected');
});

test('keeps drafts separate from review readiness', () => {
  assert.equal(classifyPullRequest(snapshot({ draft: true })).status, 'draft');
});

test('reports merge conflicts before considering approvals', () => {
  assert.equal(classifyPullRequest(snapshot({ mergeable: false })).status, 'conflicted');
});

test('does not treat an absent checks result as a pass', () => {
  assert.equal(classifyPullRequest(snapshot({ checks: [] })).status, 'ci-not-run');
});

test('reports active checks as checking', () => {
  const result = classifyPullRequest(snapshot({ checks: [{ name: 'quality', status: 'in_progress', conclusion: null }] }));
  assert.equal(result.status, 'checking');
});

test('reports a failed check as needs-work', () => {
  const result = classifyPullRequest(snapshot({ checks: [{ name: 'quality', status: 'completed', conclusion: 'failure' }] }));
  assert.equal(result.status, 'needs-work');
});

test('cancelled and skipped checks are never treated as passing', () => {
  for (const conclusion of ['cancelled', 'skipped']) {
    const result = classifyPullRequest(snapshot({ checks: [{ name: 'quality', status: 'completed', conclusion }] }));
    assert.equal(result.status, 'needs-work');
    assert.ok(result.reasons.includes('check-' + conclusion));
  }
});

test('does not accept an approval tied to an older head SHA', () => {
  const result = classifyPullRequest(snapshot({
    headSha: 'head-2',
    approvalRequirementSatisfied: false,
    reviews: [currentApproval]
  }));
  assert.equal(result.status, 'waiting-for-review');
  assert.ok(result.reasons.includes('stale-approval'));
});

test('a current changes-requested review blocks readiness', () => {
  const result = classifyPullRequest(snapshot({
    reviews: [{ reviewer: 'reviewer-a', state: 'CHANGES_REQUESTED', commitId: 'head-1', submittedAt: '2026-11-12T00:00:00Z' }]
  }));
  assert.equal(result.status, 'needs-work');
  assert.ok(result.reasons.includes('changes-requested'));
});

test('unresolved review conversations block readiness', () => {
  const result = classifyPullRequest(snapshot({ unresolvedConversations: 2 }));
  assert.equal(result.status, 'needs-work');
  assert.ok(result.reasons.includes('unresolved-conversations'));
});

test('an approved current head with passing checks is ready only for owner review', () => {
  const result = classifyPullRequest(snapshot());
  assert.equal(result.status, 'ready-for-owner-review');
  assert.equal(result.headSha, 'head-1');
});

test('a current non-blocking review without approval is reviewable, not ready', () => {
  const result = classifyPullRequest(snapshot({
    approvalRequirementSatisfied: false,
    reviews: [{ reviewer: 'reviewer-a', state: 'COMMENTED', commitId: 'head-1', submittedAt: '2026-11-12T00:00:00Z' }]
  }));
  assert.equal(result.status, 'reviewable');
});

test('does not treat one approval as sufficient when repository policy requires more', () => {
  const result = classifyPullRequest(snapshot({ approvalRequirementSatisfied: false }));
  assert.equal(result.status, 'waiting-for-review');
  assert.ok(result.reasons.includes('approval-requirement-unmet'));
});

test('does not mark approval policy as satisfied when that evidence was not loaded', () => {
  const result = classifyPullRequest(snapshot({ approvalRequirementSatisfied: null }));
  assert.equal(result.status, 'not-inspected');
  assert.ok(result.reasons.includes('approval-policy-not-loaded'));
});

test('does not treat missing check data as a completed CI run', () => {
  const result = classifyPullRequest(snapshot({ checks: null }));
  assert.equal(result.status, 'not-inspected');
  assert.ok(result.reasons.includes('checks-not-loaded'));
});

test('a newer current-head review supersedes an older approval from the same reviewer', () => {
  const result = classifyPullRequest(snapshot({
    approvalRequirementSatisfied: false,
    reviews: [
      { reviewer: 'reviewer-a', state: 'APPROVED', commitId: 'head-0', submittedAt: '2026-11-11T00:00:00Z' },
      { reviewer: 'reviewer-a', state: 'COMMENTED', commitId: 'head-1', submittedAt: '2026-11-12T00:00:00Z' }
    ]
  }));
  assert.equal(result.status, 'reviewable');
  assert.equal(result.reviewSummary.staleApprovals, 0);
  assert.ok(!result.reasons.includes('stale-approval'));
});


test('does not accept a successful conclusion when the check status is unknown', () => {
  const result = classifyPullRequest(snapshot({
    checks: [{ name: 'quality', status: 'unknown-state', conclusion: 'success' }]
  }));
  assert.equal(result.status, 'not-inspected');
  assert.ok(result.reasons.includes('check-state-unknown'));
});

test('does not treat a completed check without a conclusion as passing', () => {
  const result = classifyPullRequest(snapshot({
    checks: [{ name: 'quality', status: 'completed', conclusion: null }]
  }));
  assert.equal(result.status, 'not-inspected');
  assert.ok(result.reasons.includes('check-result-unknown'));
});

test('resolved or dismissed high-severity findings do not block review', () => {
  for (const finding of [
    { severity: 'high', state: 'resolved' },
    { severity: 'high', state: 'dismissed' },
    { severity: 'critical', state: 'fixed' }
  ]) {
    const result = classifyPullRequest(snapshot({ securityFindings: [finding] }));
    assert.equal(result.status, 'ready-for-owner-review');
  }
});

test('malformed security findings make the snapshot incomplete', () => {
  const result = classifyPullRequest(snapshot({ securityFindings: [{}] }));
  assert.equal(result.status, 'not-inspected');
  assert.ok(result.reasons.includes('security-findings-invalid'));
});


test('does not mark a pull request ready when a security finding uses an unknown severity', () => {
  const result = classifyPullRequest(snapshot({
    securityFindings: [{ severity: 'blocker', state: 'open' }]
  }));

  assert.equal(result.status, 'not-inspected');
  assert.ok(result.reasons.includes('security-findings-invalid'));
});
