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
    reviews: [{ reviewer: 'reviewer-a', state: 'COMMENTED', commitId: 'head-1', submittedAt: '2026-11-12T00:00:00Z' }]
  }));
  assert.equal(result.status, 'reviewable');
});
