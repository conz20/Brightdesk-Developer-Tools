import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { renderPullRequestDashboard } from '../src/pull-request-dashboard.mjs';

function item(overrides = {}) {
  const repository = 'conz20/Brightdesk-Pages';
  const number = 12;
  return {
    repository, number, headSha: 'a'.repeat(40), author: 'conz20',
    url: 'https://github.com/' + repository + '/pull/' + number,
    status: 'needs-work', priority: 'action-required',
    score: 100, effort: 'moderate', ageDays: 34,
    reasons: ['action-required', 'unresolved-high-severity-security-findings'],
    ...overrides
  };
}

function renderBaselineDashboard() {
  return renderPullRequestDashboard({
    complete: true, inspected: 1, ranked: [item()]
  }, { generatedAt: new Date('2026-12-02T00:00:00Z') });
}

test('renders the dashboard title', () => {
  assert.match(renderBaselineDashboard(), /Brightdesk PR Review Dashboard/);
});

test('renders the canonical repository and pull-request reference', () => {
  assert.ok(renderBaselineDashboard().includes('conz20/Brightdesk-Pages #12'));
});

test('renders the human-readable action-required label', () => {
  assert.match(renderBaselineDashboard(), /Action required/);
});

test('renders the pull-request age in days', () => {
  assert.match(renderBaselineDashboard(), /34 days/);
});

test('includes a Content Security Policy', () => {
  assert.match(renderBaselineDashboard(), /content-security-policy/i);
});

test('restricts default content sources in the Content Security Policy', () => {
  assert.match(renderBaselineDashboard(), /default-src &#39;none&#39;/);
});

test('uses only approved GitHub destinations', () => {
  const html = renderBaselineDashboard();
  const destinations = [...html.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
  assert.ok(destinations.length > 0);
  assert.ok(destinations.every(url => url.startsWith('https://github.com/')));
});
test('escapes untrusted review reason text rather than executing markup', () => {
  const html = renderPullRequestDashboard({
    complete: true, inspected: 1,
    ranked: [item({ reasons: ['<img src=x onerror=alert(1)>'] })]
  });

  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img src=x onerror=/);
});

test('uses a Content Security Policy hash for its only inline script', () => {
  const html = renderPullRequestDashboard({ complete: true, inspected: 0, ranked: [] });
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  const expected = createHash('sha256').update(script).digest('base64');

  assert.ok(script);
  assert.ok(html.includes("script-src &#39;sha256-" + expected + "&#39;"));
  assert.match(html, /id="status-filter"/);
  assert.match(html, /id="priority-filter"/);
});

test('warns when the evidence refresh is incomplete and keeps uninspected PRs visible', () => {
  const html = renderPullRequestDashboard({
    complete: false, inspected: 0,
    ranked: [item({ status: 'not-inspected', priority: 'inspect', score: 40, reasons: ['evidence-incomplete'] })]
  });

  assert.match(html, /Incomplete evidence refresh/);
  assert.match(html, /not treated as passing/);
  assert.match(html, /not-inspected/);
});

test('rejects malformed dashboard evidence and invalid generation times', () => {
  assert.throws(() => renderPullRequestDashboard({ complete: true, inspected: 0, ranked: [{ ...item(), url: 'https://example.com' }] }), /invalid pull-request record/);
  assert.throws(() => renderPullRequestDashboard({ complete: true, inspected: 0, ranked: [] }, { generatedAt: new Date('invalid') }), /valid date/);
});


test('explains unavailable repositories when showing a partial portfolio queue', () => {
  const html = renderPullRequestDashboard({
    complete: false,
    inspected: 0,
    unavailableRepositories: [{
      repository: 'conz20/Brightdesk-Database',
      reason: 'not-found-or-inaccessible'
    }],
    ranked: [item({
      status: 'not-inspected',
      priority: 'inspect',
      score: 40,
      reasons: ['evidence-incomplete']
    })]
  });

  assert.match(html, /Portfolio refresh is incomplete/);
  assert.match(html, /conz20\/Brightdesk-Database/);
  assert.match(html, /not-found-or-inaccessible/);
  assert.match(html, /not-inspected/);
  assert.match(html, /not treated as passing/);
});


test('renders escaped PR descriptions and repository detail evidence as plain text', () => {
  const html = renderPullRequestDashboard({
    complete: true,
    inspected: 1,
    ranked: [item({
      details: {
        title: '<script>alert(1)</script> feature title',
        titleTruncated: false,
        body: '<img src=x onerror=alert(1)>',
        bodyTruncated: false,
        headBranch: 'feature/detail-view',
        baseBranch: 'main',
        mergeable: false,
        evidenceInspected: true,
        changedFiles: [{
          filename: 'src/<unsafe>.mjs',
          status: 'modified',
          additions: 12,
          deletions: 3
        }],
        changedFilesTruncated: false,
        changedFilesCount: 1,
        totalAdditions: 12,
        totalDeletions: 3,
        checks: [{ name: 'quality <script>', status: 'completed', conclusion: 'failure' }],
        checksTruncated: false,
        reviews: [{ reviewer: 'reviewer-a', state: 'CHANGES_REQUESTED', commitId: 'a'.repeat(40), submittedAt: '2026-12-01T00:00:00Z' }],
        reviewsTruncated: false,
        approvalRequirementSatisfied: false,
        unresolvedConversations: 2,
        securityFindings: [{ severity: 'high', state: 'open', resolved: false }],
        securityFindingsTruncated: false
      }
    })]
  });

  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; feature title/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /src\/&lt;unsafe&gt;\.mjs/);
  assert.match(html, /quality &lt;script&gt;/);
  assert.match(html, /CHANGES_REQUESTED/);
  assert.match(html, /2 unresolved conversations/);
  assert.match(html, /Total changes: \+12 \/ −3 lines/);
  assert.match(html, /<strong>High — open<\/strong>/);
  assert.match(html, /Merge conflict detected/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.doesNotMatch(html, /<img src=x onerror=/);
});

test('offers repository, author and age filters alongside review status and priority', () => {
  const html = renderPullRequestDashboard({
    complete: true,
    inspected: 2,
    ranked: [
      item(),
      item({
        repository: 'conz20/Brightdesk-Sheets',
        number: 20,
        url: 'https://github.com/conz20/Brightdesk-Sheets/pull/20',
        author: 'reviewer-a',
        ageDays: 3,
        details: null
      })
    ]
  });

  assert.match(html, /id="repository-filter"/);
  assert.match(html, /id="author-filter"/);
  assert.match(html, /id="age-filter"/);
  assert.match(html, /Brightdesk-Pages/);
  assert.match(html, /Brightdesk-Sheets/);
  assert.match(html, /reviewer-a/);
  assert.match(html, /data-head-sha/);
});


test('renders only validated links for related pull requests and explains the shared evidence', () => {
  const html = renderPullRequestDashboard({
    complete: true,
    inspected: 2,
    relatedGroups: [{
      pullRequests: [
        { repository: 'conz20/Brightdesk-Pages', number: 12, url: 'https://github.com/conz20/Brightdesk-Pages/pull/12' },
        { repository: 'conz20/Brightdesk-Sheets', number: 20, url: 'https://github.com/conz20/Brightdesk-Sheets/pull/20' }
      ],
      reasons: ['shared-files', 'shared-issue']
    }],
    ranked: [item()]
  });

  assert.match(html, /Potentially related changes/);
  assert.match(html, /overlapping changed files/);
  assert.match(html, /shared issue reference/);
  assert.match(html, /Brightdesk-Sheets #20/);
  assert.throws(() => renderPullRequestDashboard({
    complete: true,
    inspected: 1,
    relatedGroups: [{
      pullRequests: [
        { repository: 'conz20/Brightdesk-Pages', number: 12, url: 'https://example.com/unsafe' },
        { repository: 'conz20/Brightdesk-Sheets', number: 20, url: 'https://github.com/conz20/Brightdesk-Sheets/pull/20' }
      ],
      reasons: ['shared-files']
    }],
    ranked: [item()]
  }), /invalid related pull-request reference/);
});

test('rejects detail filenames containing control characters', () => {
  const invalid = item({
    details: {
      title: 'Title',
      titleTruncated: false,
      body: '',
      bodyTruncated: false,
      headBranch: 'feature/detail',
      baseBranch: 'main',
      mergeable: true,
      evidenceInspected: true,
      changedFiles: [{
        filename: 'src/a' + String.fromCharCode(0) + '.mjs',
        status: 'modified',
        additions: 1,
        deletions: 0
      }],
      changedFilesTruncated: false,
      changedFilesCount: 1,
      totalAdditions: 1,
      totalDeletions: 0,
      checks: [],
      checksTruncated: false,
      reviews: [],
      reviewsTruncated: false,
      approvalRequirementSatisfied: true,
      unresolvedConversations: 0,
      securityFindings: [],
      securityFindingsTruncated: false
    }
  });

  assert.throws(() => renderPullRequestDashboard({
    complete: true,
    inspected: 1,
    ranked: [invalid]
  }), /invalid changed-file detail data/);
});

test('rejects pull-request rows outside the approved conz20 repository owner', () => {
  const repository = 'outside-owner/private-repo';
  const url = 'https://github.com/' + repository + '/pull/12';
  assert.throws(() => renderPullRequestDashboard({
    complete: true,
    inspected: 1,
    ranked: [item({ repository, url })]
  }), /invalid pull-request record/);
});

test('provides an accessible table caption, column headers and keyboard focus indicators', () => {
  const html = renderBaselineDashboard();

  assert.match(html, /<table>\s*<caption class="visually-hidden">Pull-request queue with current review status<\/caption>/);
  assert.equal((html.match(/<th scope="col">/g) ?? []).length, 6);
  assert.match(html, /a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible/);
  assert.match(html, /\.visually-hidden\{/);
});


test('announces pull-request queue result count changes to assistive technology', () => {
  const html = renderBaselineDashboard();
  const countRegion = html.match(/<span class="count"[^>]*>[\\s\\S]*?<\\/span>/)?.[0];

  assert.ok(countRegion, 'the visible result count must have a semantic container');
  assert.match(countRegion, /role="status"/);
  assert.match(countRegion, /aria-live="polite"/);
  assert.match(countRegion, /aria-atomic="true"/);
  assert.match(countRegion, /id="visible-count"/);
});
