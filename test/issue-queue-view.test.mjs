import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatGitHubIssueQueue,
  formatGitHubIssuePriorityReport,
  formatPotentialDuplicateIssues
} from '../src/issue-queue-view.mjs';

const repository = 'conz20/Brightdesk-Pages';
const issue = {
  repository, number: 1, title: 'A title with\\nANSI\\u001b[31m controls',
  url: 'https://github.com/' + repository + '/issues/1',
  state: 'open', labels: ['bug'], comments: 0
};

test('renders only normalized issue metadata and sanitises terminal controls in titles', () => {
  const output = formatGitHubIssueQueue({
    complete: true,
    repositories: [{ repository, complete: true, issues: [issue] }],
    issues: [issue]
  });
  assert.match(output, /Brightdesk open-issue queue/);
  assert.match(output, /A title with ANSI \[31m controls/);
  assert.doesNotMatch(output, /\\u001b/);
});

test('shows incomplete repositories without treating them as empty', () => {
  const output = formatGitHubIssueQueue({
    complete: false,
    repositories: [
      { repository, complete: false, issues: [], error: { kind: 'forbidden' } }
    ],
    issues: []
  });
  assert.match(output, /Portfolio refresh: incomplete/);
  assert.match(output, /Could not inspect: forbidden/);
  assert.match(output, /not treated as empty/);
});

test('rejects a falsely complete queue with an inaccessible repository', () => {
  assert.throws(() => formatGitHubIssueQueue({
    complete: true,
    repositories: [{ repository, complete: false, issues: [], error: { kind: 'forbidden' } }],
    issues: []
  }), /incomplete repository/);
});

test('formats ranked issue priorities with partial-portfolio warnings', () => {
  const output = formatGitHubIssuePriorityReport({
    complete: false,
    ranked: [{ repository, number: 1, title: 'Fix editor save', priority: 'action-required', score: 80, ageDays: 4 }],
    repositories: [{ repository: 'conz20/Brightdesk-Sheets', complete: false, error: { kind: 'rate-limited' } }]
  });
  assert.match(output, /ACTION-REQUIRED/);
  assert.match(output, /Priorities cover only the accessible portion/);
  assert.match(output, /rate-limited/);
});

test('formats duplicate candidates as suggestions and never implies automatic closure', () => {
  const first = { repository, number: 1, url: 'https://github.com/' + repository + '/issues/1' };
  const second = { repository: 'conz20/Brightdesk-Sheets', number: 2, url: 'https://github.com/conz20/Brightdesk-Sheets/issues/2' };
  const output = formatPotentialDuplicateIssues({
    complete: true, candidates: [{ first, second, similarity: 0.9, reason: 'similar-title-review-required' }]
  });
  assert.match(output, /Suggestions: 1/);
  assert.match(output, /review suggestions only/);
  assert.match(output, /no issue has been changed or closed/);
});
