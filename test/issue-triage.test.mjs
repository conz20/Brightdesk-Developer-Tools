import test from 'node:test';
import assert from 'node:assert/strict';
import {
  rankIssues,
  findDuplicateIssueCandidates
} from '../src/issue-triage.mjs';

function issue(overrides = {}) {
  const value = {
    repository: 'conz20/Brightdesk-Pages',
    number: 1,
    url: 'https://github.com/conz20/Brightdesk-Pages/issues/1',
    title: 'Export PDF loses page margins',
    state: 'open',
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    labels: [],
    linkedPullRequests: [],
    ...overrides
  };
  value.url = 'https://github.com/' + value.repository + '/issues/' + value.number;
  return value;
}

test('ranks security and bug issues ahead of routine and stale work', () => {
  const ranked = rankIssues([
    issue({ number: 1, title: 'Update help wording', labels: ['documentation'] }),
    issue({ number: 2, title: 'Export crashes on large files', labels: ['bug'] }),
    issue({ number: 3, title: 'Possible data loss on save', labels: ['security'] })
  ], { now: new Date('2026-12-02T00:00:00Z') });

  assert.deepEqual(ranked.map(item => item.number), [3, 2, 1]);
  assert.equal(ranked[0].priority, 'critical-review');
  assert.equal(ranked[1].category, 'bug');
});

test('keeps closed issues out of the active queue', () => {
  const ranked = rankIssues([
    issue({ number: 1, state: 'closed' }),
    issue({ number: 2, state: 'open' })
  ], { now: new Date('2026-12-02T00:00:00Z') });

  assert.deepEqual(ranked.map(item => item.number), [2]);
});

test('uses deterministic age signals without marking an issue complete', () => {
  const ranked = rankIssues([
    issue({ number: 1, updatedAt: '2026-10-01T00:00:00Z' }),
    issue({ number: 2, updatedAt: '2026-11-30T00:00:00Z' })
  ], { now: new Date('2026-12-02T00:00:00Z') });

  assert.ok(ranked[0].reasons.includes('stale-open-issue'));
  assert.equal(ranked[0].status, 'open');
});

test('suggests likely duplicates using title similarity but never closes issues', () => {
  const groups = findDuplicateIssueCandidates([
    issue({ number: 1, title: 'PDF export loses page margins' }),
    issue({ number: 2, repository: 'conz20/Brightdesk-Decks', title: 'PDF export loses page margins' }),
    issue({ number: 3, title: 'Add keyboard shortcuts to editor' })
  ]);

  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].issues.map(item => item.number), [1, 2]);
  assert.equal(groups[0].confidence, 'high');
  assert.equal(groups[0].action, 'owner-review-suggestion');
});

test('does not report weak title overlap as a duplicate', () => {
  const groups = findDuplicateIssueCandidates([
    issue({ number: 1, title: 'Improve export PDF margins' }),
    issue({ number: 2, title: 'Improve export keyboard shortcuts' })
  ]);
  assert.deepEqual(groups, []);
});

test('rejects malformed issue records and invalid observation times', () => {
  assert.throws(() => rankIssues([{ number: 0 }]), /invalid issue record/);
  assert.throws(() => rankIssues([issue()], { now: new Date('invalid') }), /valid observation time/);
});
