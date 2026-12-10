import test from 'node:test';
import assert from 'node:assert/strict';
import { findPotentialDuplicateIssues, rankGitHubIssues } from '../src/issue-triage.mjs';

function issue(overrides = {}) {
  const value = {
    repository: 'conz20/Brightdesk-Pages',
    number: 1,
    title: 'Editor loses formatting after save',
    url: 'https://github.com/conz20/Brightdesk-Pages/issues/1',
    state: 'open',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    labels: [],
    comments: 0,
    ...overrides
  };
  value.url = 'https://github.com/' + value.repository + '/issues/' + value.number;
  return value;
}

test('ranks urgent and security-labelled issues ahead of routine work', () => {
  const ranked = rankGitHubIssues([
    issue({ number: 1 }),
    issue({ number: 2, labels: ['security'] }),
    issue({ number: 3, labels: ['bug'], updatedAt: '2026-10-01T00:00:00Z' })
  ], { now: new Date('2026-12-02T00:00:00Z') });
  assert.equal(ranked[0].number, 2);
  assert.equal(ranked[0].priority, 'action-required');
  assert.ok(ranked[0].reasons.includes('urgent-or-security-label'));
});

test('marks aging open issues and never raises closed issues into active priorities', () => {
  const ranked = rankGitHubIssues([
    issue({ number: 1, updatedAt: '2026-11-01T00:00:00Z' }),
    issue({ number: 2, state: 'closed', updatedAt: '2026-09-01T00:00:00Z', labels: ['urgent'] })
  ], { now: new Date('2026-12-02T00:00:00Z') });
  assert.equal(ranked.find(item => item.number === 1).priority, 'inspect');
  assert.equal(ranked.find(item => item.number === 2).priority, 'deferred');
});

test('uses stable ordering when scores and ages match', () => {
  const ranked = rankGitHubIssues([
    issue({ number: 2 }),
    issue({ number: 1 })
  ], { now: new Date('2026-12-02T00:00:00Z') });
  assert.deepEqual(ranked.map(item => item.number), [1, 2]);
});

test('rejects malformed issue records and invalid observation times', () => {
  assert.throws(() => rankGitHubIssues([{ number: 0 }]), /invalid GitHub issue/);
  assert.throws(() => rankGitHubIssues([issue()], { now: new Date('invalid') }), /valid observation time/);
});

test('suggests exact and highly similar titles across repositories', () => {
  const pairs = findPotentialDuplicateIssues([
    issue(),
    issue({ repository: 'conz20/Brightdesk-Sheets', number: 8, title: 'Editor loses formatting after save process' }),
    issue({ repository: 'conz20/Brightdesk-Decks', number: 9, title: 'Add export to PDF' })
  ]);
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].similarity, 0.833);
  assert.equal(pairs[0].reason, 'similar-title-review-required');
});

test('does not suggest duplicates for closed issues or short generic titles', () => {
  const pairs = findPotentialDuplicateIssues([
    issue({ state: 'closed' }),
    issue({ repository: 'conz20/Brightdesk-Sheets', number: 2, title: 'Editor loses formatting after save' }),
    issue({ repository: 'conz20/Brightdesk-Decks', number: 3, title: 'Fix bug' })
  ]);
  assert.deepEqual(pairs, []);
});

test('allows an explicit stricter threshold and validates its bounds', () => {
  const pair = [
    issue(),
    issue({ repository: 'conz20/Brightdesk-Sheets', number: 2, title: 'Editor loses formatting after save process' })
  ];
  assert.deepEqual(findPotentialDuplicateIssues(pair, { threshold: 0.9 }), []);
  assert.throws(() => findPotentialDuplicateIssues(pair, { threshold: 0.4 }), /threshold/);
});

test('never emits mutation instructions or changes the supplied records', () => {
  const records = [issue(), issue({ repository: 'conz20/Brightdesk-Sheets', number: 2 })];
  const before = structuredClone(records);
  const suggestions = findPotentialDuplicateIssues(records);
  assert.deepEqual(records, before);
  assert.ok(suggestions.every(item => !('action' in item) && !('close' in item)));
});

test('rejects issue metadata outside the approved conz20 repository owner', () => {
  assert.throws(
    () => rankGitHubIssues([issue({
      repository: 'outside-owner/other-repository',
      url: 'https://github.com/outside-owner/other-repository/issues/1'
    })]),
    /invalid GitHub issue record/
  );
  assert.throws(
    () => findPotentialDuplicateIssues([issue({
      repository: 'outside-owner/other-repository',
      url: 'https://github.com/outside-owner/other-repository/issues/1'
    })]),
    /invalid GitHub issue record/
  );
});
