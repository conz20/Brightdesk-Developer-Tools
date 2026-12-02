import test from 'node:test';
import assert from 'node:assert/strict';
import { rankPullRequests, findRelatedPullRequestGroups } from '../src/pull-request-priority.mjs';

const sha = 'a'.repeat(40);
function item(overrides = {}) {
  return {
    repository: 'conz20/Brightdesk-Pages',
    number: 1,
    url: 'https://github.com/conz20/Brightdesk-Pages/pull/1',
    author: 'conz20',
    headSha: sha,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-30T00:00:00Z',
    draft: false,
    classification: {
      status: 'reviewable',
      reasons: [],
      reviewSummary: { currentApprovals: 0, staleApprovals: 0, currentChangesRequested: 0 },
      unresolvedConversations: 0,
      unresolvedHighSeverityFindings: 0
    },
    ...overrides
  };
}

test('ranks ready-for-owner-review ahead of reviewable and drafts', () => {
  const ranked = rankPullRequests([
    item({ number: 1, classification: { status: 'draft', reasons: [] }, draft: true }),
    item({ number: 2, classification: { status: 'reviewable', reasons: [] } }),
    item({ number: 3, classification: { status: 'ready-for-owner-review', reasons: [] } })
  ], { now: new Date('2026-12-02T00:00:00Z') });

  assert.deepEqual(ranked.map(x => x.number), [3, 2, 1]);
  assert.equal(ranked[0].priority, 'owner-review');
  assert.equal(ranked[2].priority, 'deferred');
});

test('raises unresolved high-severity security findings and old active PRs', () => {
  const ranked = rankPullRequests([
    item({ number: 1, updatedAt: '2026-12-01T00:00:00Z', classification: { status: 'needs-work', reasons: [], unresolvedHighSeverityFindings: 0 } }),
    item({ number: 2, updatedAt: '2026-10-01T00:00:00Z', classification: { status: 'needs-work', reasons: [], unresolvedHighSeverityFindings: 2 } })
  ], { now: new Date('2026-12-02T00:00:00Z') });

  assert.equal(ranked[0].number, 2);
  assert.ok(ranked[0].reasons.includes('unresolved-high-severity-security-findings'));
  assert.ok(ranked[0].reasons.includes('stale-open-pr'));
});

test('never upgrades incomplete or unknown classifications to ready', () => {
  const ranked = rankPullRequests([
    item({ classification: { status: 'not-inspected', reasons: ['checks-not-loaded'] } }),
    item({ classification: { status: 'ready-for-owner-review', reasons: [] } })
  ], { now: new Date('2026-12-02T00:00:00Z') });

  assert.equal(ranked[0].status, 'ready-for-owner-review');
  assert.equal(ranked[1].status, 'not-inspected');
  assert.equal(ranked[1].priority, 'inspect');
});

test('estimates effort only when complete change-size evidence is supplied', () => {
  const ranked = rankPullRequests([
    item({ changedFiles: 2, additions: 20, deletions: 5 }),
    item({ number: 2 })
  ], { now: new Date('2026-12-02T00:00:00Z') });

  assert.equal(ranked.find(x => x.number === 1).effort, 'easy');
  assert.equal(ranked.find(x => x.number === 2).effort, 'unknown');
});

test('groups PRs only on explicit shared issue IDs or meaningful shared files', () => {
  const groups = findRelatedPullRequestGroups([
    item({ number: 1, linkedIssues: ['conz20/Brightdesk-Pages#42'], changedFiles: ['src/editor.mjs'] }),
    item({ number: 2, linkedIssueNumbers: [42], changedFiles: ['src/editor.mjs'] }),
    item({ number: 3, linkedIssues: [], changedFiles: ['package-lock.json'] }),
    item({ number: 4, linkedIssueNumbers: [], changedFiles: ['package-lock.json'] })
  ]);

  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].pullRequests.map(x => x.number), [1, 2]);
  assert.ok(groups[0].reasons.includes('shared-issue'));
  assert.ok(groups[0].reasons.includes('shared-files'));
});

test('rejects malformed pull-request records and invalid observation time', () => {
  assert.throws(() => rankPullRequests([{ number: 0 }]), /invalid pull-request/);
  assert.throws(() => rankPullRequests([item()], { now: new Date('invalid') }), /valid observation time/);
});
