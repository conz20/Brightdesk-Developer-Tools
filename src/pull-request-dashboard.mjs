import { createHash } from 'node:crypto';

const STATUSES = new Set([
  'needs-work', 'ready-for-owner-review', 'reviewable', 'waiting-for-review',
  'ci-not-run', 'checking', 'not-inspected', 'conflicted', 'draft'
]);
const PRIORITIES = new Set(['action-required', 'owner-review', 'inspect', 'review', 'deferred']);
const EFFORTS = new Set(['easy', 'moderate', 'complex', 'unknown']);
const FILE_STATUSES = new Set(['added', 'removed', 'modified', 'renamed', 'copied', 'changed', 'unchanged']);
const QUEUE_ERROR_KINDS = new Set([
  'rate-limited', 'forbidden', 'authentication-required', 'not-found-or-inaccessible',
  'network-unavailable', 'repository-not-allowlisted', 'invalid-pull-request-data',
  'invalid-api-response', 'github-unavailable', 'pagination-limit-reached', 'unknown-error'
]);
const REASONS = Object.freeze({
  'action-required': 'Action required',
  'owner-review-ready': 'Ready for owner review',
  'evidence-incomplete': 'Evidence incomplete',
  'stale-open-pr': 'No update for 30+ days',
  'aging-open-pr': 'No update for 7+ days',
  'unresolved-high-severity-security-findings': 'High-severity security findings',
  'unresolved-review-conversations': 'Unresolved review conversations',
  'changes-requested': 'Changes requested',
  'stale-approval': 'Approval is stale'
});

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function validateDetails(details) {
  if (!details || typeof details !== 'object' || Array.isArray(details)
      || typeof details.title !== 'string' || details.title.length > 300
      || typeof details.titleTruncated !== 'boolean'
      || typeof details.body !== 'string' || details.body.length > 12000
      || typeof details.bodyTruncated !== 'boolean'
      || !(details.headBranch === null || (typeof details.headBranch === 'string' && details.headBranch.length <= 255))
      || !(details.baseBranch === null || (typeof details.baseBranch === 'string' && details.baseBranch.length <= 255))
      || !(details.mergeable === null || typeof details.mergeable === 'boolean')
      || typeof details.evidenceInspected !== 'boolean'
      || !Array.isArray(details.changedFiles) || details.changedFiles.length > 100
      || typeof details.changedFilesTruncated !== 'boolean'
      || !Number.isSafeInteger(details.changedFilesCount) || details.changedFilesCount < details.changedFiles.length
      || details.changedFilesTruncated !== (details.changedFilesCount > details.changedFiles.length)
      || !Number.isSafeInteger(details.totalAdditions) || details.totalAdditions < 0
      || !Number.isSafeInteger(details.totalDeletions) || details.totalDeletions < 0
      || !Array.isArray(details.checks) || details.checks.length > 100
      || typeof details.checksTruncated !== 'boolean'
      || !Array.isArray(details.reviews) || details.reviews.length > 100
      || typeof details.reviewsTruncated !== 'boolean'
      || !(details.approvalRequirementSatisfied === null || typeof details.approvalRequirementSatisfied === 'boolean')
      || !(details.unresolvedConversations === null
        || (Number.isSafeInteger(details.unresolvedConversations) && details.unresolvedConversations >= 0))
      || !Array.isArray(details.securityFindings) || details.securityFindings.length > 50
      || typeof details.securityFindingsTruncated !== 'boolean') {
    throw new TypeError('dashboard contains invalid pull-request detail data.');
  }
  for (const file of details.changedFiles) {
    if (!file || typeof file.filename !== 'string' || file.filename.length < 1 || file.filename.length > 1024
        || /[\u0000-\u001f\u007f]/.test(file.filename)
        || !FILE_STATUSES.has(file.status)
        || !Number.isSafeInteger(file.additions) || file.additions < 0
        || !Number.isSafeInteger(file.deletions) || file.deletions < 0) {
      throw new TypeError('dashboard contains invalid changed-file detail data.');
    }
  }
  for (const check of details.checks) {
    if (!check || typeof check.name !== 'string' || check.name.length > 300
        || typeof check.status !== 'string' || check.status.length > 100
        || !(check.conclusion === null || (typeof check.conclusion === 'string' && check.conclusion.length <= 100))) {
      throw new TypeError('dashboard contains invalid check detail data.');
    }
  }
  for (const review of details.reviews) {
    if (!review || typeof review.reviewer !== 'string' || !/^[A-Za-z0-9-]{1,39}$/.test(review.reviewer)
        || typeof review.state !== 'string' || review.state.length > 32
        || !(review.commitId === null || (typeof review.commitId === 'string' && /^[a-f0-9]{40}$/i.test(review.commitId)))
        || !(review.submittedAt === null || (typeof review.submittedAt === 'string' && review.submittedAt.length <= 50))) {
      throw new TypeError('dashboard contains invalid review detail data.');
    }
  }
  for (const finding of details.securityFindings) {
    if (!finding || typeof finding.severity !== 'string' || finding.severity.length > 32
        || typeof finding.state !== 'string' || finding.state.length > 32
        || typeof finding.resolved !== 'boolean') {
      throw new TypeError('dashboard contains invalid security detail data.');
    }
  }
}

function validateResult(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)
      || typeof result.complete !== 'boolean'
      || !Number.isSafeInteger(result.inspected) || result.inspected < 0
      || !Array.isArray(result.ranked)
      || (result.unavailableRepositories !== undefined && !Array.isArray(result.unavailableRepositories))
      || (result.repositories !== undefined && !Array.isArray(result.repositories))) {
    throw new TypeError('dashboard data is invalid.');
  }
  for (const unavailable of result.unavailableRepositories ?? []) {
    if (!unavailable || typeof unavailable !== 'object'
        || typeof unavailable.repository !== 'string'
        || !/^conz20\/[A-Za-z0-9_.-]+$/.test(unavailable.repository)
        || !QUEUE_ERROR_KINDS.has(unavailable.reason)) {
      throw new TypeError('dashboard contains an invalid unavailable repository record.');
    }
  }
  for (const repository of result.repositories ?? []) {
    if (!repository || typeof repository !== 'object'
        || typeof repository.repository !== 'string' || !/^conz20\/[A-Za-z0-9_.-]+$/.test(repository.repository)
        || typeof repository.complete !== 'boolean'
        || !(repository.pullRequestCount === null
          || (Number.isSafeInteger(repository.pullRequestCount) && repository.pullRequestCount >= 0))
        || (repository.reason !== undefined && !QUEUE_ERROR_KINDS.has(repository.reason))) {
      throw new TypeError('dashboard contains an invalid repository record.');
    }
  }
  if (result.relatedGroups !== undefined
      && (!Array.isArray(result.relatedGroups) || result.relatedGroups.length > 500)) {
    throw new TypeError('dashboard related pull-request groups are invalid.');
  }
  for (const group of result.relatedGroups ?? []) {
    if (!group || typeof group !== 'object' || !Array.isArray(group.pullRequests)
        || group.pullRequests.length < 2 || group.pullRequests.length > 100
        || !Array.isArray(group.reasons) || group.reasons.length < 1
        || !group.reasons.every(reason => ['shared-issue', 'shared-files'].includes(reason))) {
      throw new TypeError('dashboard contains an invalid related pull-request group.');
    }
    for (const pullRequest of group.pullRequests) {
      if (!pullRequest || typeof pullRequest !== 'object'
          || typeof pullRequest.repository !== 'string' || !/^conz20\/[A-Za-z0-9_.-]+$/.test(pullRequest.repository)
          || !Number.isSafeInteger(pullRequest.number) || pullRequest.number < 1
          || pullRequest.url !== 'https://github.com/' + pullRequest.repository + '/pull/' + pullRequest.number) {
        throw new TypeError('dashboard contains an invalid related pull-request reference.');
      }
    }
  }
  for (const item of result.ranked) {
    if (!item || typeof item !== 'object'
        || typeof item.repository !== 'string' || !/^conz20\/[A-Za-z0-9_.-]+$/.test(item.repository)
        || !Number.isSafeInteger(item.number) || item.number < 1
        || item.url !== 'https://github.com/' + item.repository + '/pull/' + item.number
        || typeof item.author !== 'string' || !/^[A-Za-z0-9-]{1,39}$/.test(item.author)
        || !STATUSES.has(item.status) || !PRIORITIES.has(item.priority)
        || !Number.isSafeInteger(item.score) || item.score < 0 || item.score > 100
        || !EFFORTS.has(item.effort)
        || !Number.isSafeInteger(item.ageDays) || item.ageDays < 0
        || typeof item.headSha !== 'string' || !/^[a-f0-9]{40}$/i.test(item.headSha)
        || !Array.isArray(item.reasons) || !item.reasons.every(reason => typeof reason === 'string')) {
      throw new TypeError('dashboard contains an invalid pull-request record.');
    }
    if (item.details !== undefined && item.details !== null) validateDetails(item.details);
  }
}

const DASHBOARD_SCRIPT = `
(() => {
  const search = document.querySelector('#search');
  const status = document.querySelector('#status-filter');
  const priority = document.querySelector('#priority-filter');
  const repository = document.querySelector('#repository-filter');
  const author = document.querySelector('#author-filter');
  const age = document.querySelector('#age-filter');
  const rows = [...document.querySelectorAll('[data-pr-row]')];
  const visible = document.querySelector('#visible-count');
  function applyFilters() {
    const term = search.value.trim().toLowerCase();
    let count = 0;
    for (const row of rows) {
      const ageDays = Number(row.dataset.ageDays);
      const ageMatches = !age.value
        || (age.value === 'under-7' && ageDays < 7)
        || (age.value === '7-to-29' && ageDays >= 7 && ageDays < 30)
        || (age.value === '30-plus' && ageDays >= 30);
      const matches = row.dataset.search.includes(term)
        && (!status.value || row.dataset.status === status.value)
        && (!priority.value || row.dataset.priority === priority.value)
        && (!repository.value || row.dataset.repository === repository.value)
        && (!author.value || row.dataset.author === author.value)
        && ageMatches;
      row.hidden = !matches;
      if (matches) count += 1;
    }
    visible.textContent = String(count);
  }
  search.addEventListener('input', applyFilters);
  for (const control of [status, priority, repository, author, age]) control.addEventListener('change', applyFilters);
  for (const shortcut of document.querySelectorAll('[data-repository-shortcut]')) {
    shortcut.addEventListener('click', () => {
      repository.value = shortcut.dataset.repositoryShortcut;
      applyFilters();
      repository.focus();
    });
  }
  applyFilters();
})();
`.trim();

function renderDetailPanel(item) {
  const details = item.details;
  if (!details) {
    return '<details class="detail-panel"><summary>Details not inspected</summary><p class="detail-note">Current detail data was not loaded for this pull request. No checks or reviews are implied by this row.</p></details>';
  }
  const changedFiles = details.changedFiles.length
    ? '<ul class="detail-list">' + details.changedFiles.slice(0, 40).map(file =>
      '<li><code>' + escapeHtml(file.filename) + '</code><span class="detail-stat">'
      + escapeHtml(file.status) + ' · +' + file.additions + ' / −' + file.deletions + '</span></li>').join('') + '</ul>'
    : '<p class="detail-note">No changed-file entries were returned.</p>';
  const filesNote = (details.changedFilesTruncated || details.changedFiles.length > 40
    ? '<p class="detail-note">Showing the first 40 of ' + details.changedFilesCount + ' changed files.</p>'
    : '')
    + '<p class="detail-note">Total changes: +' + details.totalAdditions + ' / −' + details.totalDeletions + ' lines.</p>';
  const checks = details.evidenceInspected
    ? (details.checks.length
      ? '<ul class="detail-list">' + details.checks.slice(0, 30).map(check =>
        '<li><strong>' + escapeHtml(check.name) + '</strong><span class="detail-stat">'
        + escapeHtml(check.status) + ' · ' + escapeHtml(check.conclusion ?? 'no conclusion') + '</span></li>').join('') + '</ul>'
      : '<p class="detail-note">No check runs or status contexts were reported.</p>')
    : '<p class="detail-note">Check evidence was not inspected. No passing result is implied.</p>';
  const checksNote = details.checksTruncated || details.checks.length > 30
    ? '<p class="detail-note">Showing the first 30 check results.</p>' : '';
  const reviews = details.evidenceInspected
    ? (details.reviews.length
      ? '<ul class="detail-list">' + details.reviews.slice(0, 20).map(review =>
        '<li><strong>' + escapeHtml(review.reviewer) + '</strong><span class="detail-stat">'
        + escapeHtml(review.state) + ' · ' + escapeHtml(review.submittedAt ?? 'date unavailable') + '</span></li>').join('') + '</ul>'
      : '<p class="detail-note">No submitted reviews were reported.</p>')
    : '<p class="detail-note">Review evidence was not inspected.</p>';
  const reviewsNote = details.reviewsTruncated || details.reviews.length > 20
    ? '<p class="detail-note">Showing the first 20 review submissions.</p>' : '';
  const security = details.evidenceInspected
    ? (details.securityFindings.length
      ? '<ul class="detail-list">' + details.securityFindings.slice(0, 20).map(finding => {
        const severity = finding.severity.charAt(0).toUpperCase() + finding.severity.slice(1).toLowerCase();
        const state = finding.resolved ? 'resolved' : finding.state;
        return '<li><strong>' + escapeHtml(severity + ' — ' + state) + '</strong></li>';
      }).join('') + '</ul>'
      : '<p class="detail-note">No open code-scanning alerts were reported.</p>')
    : '<p class="detail-note">Code-scanning evidence was not inspected.</p>';
  const securityNote = details.securityFindingsTruncated || details.securityFindings.length > 20
    ? '<p class="detail-note">Showing the first 20 security findings.</p>' : '';
  const mergeable = details.mergeable === true ? 'GitHub reports this pull request as mergeable.'
    : details.mergeable === false ? 'Merge conflict detected.'
    : 'GitHub has not calculated mergeability.';
  const approval = details.approvalRequirementSatisfied === true ? 'Required approval condition satisfied.'
    : details.approvalRequirementSatisfied === false ? 'Required approval condition not satisfied.'
    : 'Required approval state not available.';
  const description = details.body
    ? '<div class="detail-body">' + escapeHtml(details.body) + '</div>'
    : '<p class="detail-note">No description provided.</p>';
  const truncationNote = details.bodyTruncated
    ? '<p class="detail-note">Description shortened for this local view.</p>' : '';
  const evidenceNote = details.evidenceInspected
    ? 'Current-head review and check evidence was inspected.'
    : 'Only basic PR detail was loaded; review, check and security evidence was not inspected.';
  return '<details class="detail-panel"><summary>View pull-request details</summary><div class="detail-content">'
    + '<h3>' + escapeHtml(details.title) + '</h3>' + (details.titleTruncated ? '<p class="detail-note">Title shortened.</p>' : '')
    + description + truncationNote
    + '<p class="detail-note">' + evidenceNote + '</p>'
    + '<div class="detail-grid">'
    + '<section><h4>Branches and status</h4><p><strong>Base:</strong> ' + escapeHtml(details.baseBranch ?? 'unknown')
    + '<br><strong>Head:</strong> ' + escapeHtml(details.headBranch ?? 'unknown')
    + '<br><strong>Commit:</strong> <code>' + escapeHtml(item.headSha) + '</code>'
    + '<br>' + escapeHtml(mergeable) + '<br>' + escapeHtml(approval)
    + '<br>' + escapeHtml(details.unresolvedConversations === null ? 'Unresolved conversations not inspected.' : details.unresolvedConversations + ' unresolved conversations')
    + '</p><p><a href="' + escapeHtml(item.url + '/files') + '" target="_blank" rel="noopener noreferrer">Open changed files on GitHub</a></p></section>'
    + '<section><h4>Changed files</h4>' + changedFiles + filesNote + '</section>'
    + '<section><h4>Checks</h4>' + checks + checksNote
    + '<p><a href="' + escapeHtml(item.url + '/checks') + '" target="_blank" rel="noopener noreferrer">Open checks on GitHub</a></p></section>'
    + '<section><h4>Reviews</h4>' + reviews + reviewsNote + '</section>'
    + '<section><h4>Code scanning</h4>' + security + securityNote + '</section>'
    + '</div></div></details>';
}

function renderRow(item) {
  const reasons = item.reasons.map(reason => REASONS[reason] ?? reason).join(' ');
  const title = item.details?.title ?? '';
  const searchable = [
    item.repository, item.number, item.author, item.status, item.priority,
    item.effort, title, reasons
  ].join(' ').toLowerCase();
  const reasonMarkup = item.reasons.length
    ? '<ul class="reasons">' + item.reasons.map(reason =>
      '<li>' + escapeHtml(REASONS[reason] ?? reason) + '</li>').join('') + '</ul>'
    : '<span class="muted">No additional flags</span>';
  return `<tr data-pr-row data-search="${escapeHtml(searchable)}" data-status="${escapeHtml(item.status)}" data-priority="${escapeHtml(item.priority)}" data-repository="${escapeHtml(item.repository)}" data-author="${escapeHtml(item.author)}" data-age-days="${item.ageDays}" data-head-sha="${escapeHtml(item.headSha)}">
    <td><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.repository)} #${item.number}</a><div class="subtle">by ${escapeHtml(item.author)} · head <code>${escapeHtml(item.headSha.slice(0, 12))}</code></div>${renderDetailPanel(item)}</td>
    <td><span class="status status-${escapeHtml(item.status)}">${escapeHtml(item.status)}</span></td>
    <td><strong>${escapeHtml(item.priority.replaceAll('-', ' '))}</strong><div class="subtle">Score ${item.score}/100</div></td>
    <td>${escapeHtml(item.effort)}</td>
    <td>${item.ageDays} days</td>
    <td>${reasonMarkup}</td>
  </tr>`;
}

export function renderPullRequestDashboard(result, { generatedAt = new Date() } = {}) {
  validateResult(result);
  if (!(generatedAt instanceof Date) || !Number.isFinite(generatedAt.getTime())) {
    throw new TypeError('generatedAt must be a valid date.');
  }
  const counts = Object.fromEntries([...PRIORITIES].map(priority =>
    [priority, result.ranked.filter(item => item.priority === priority).length]));
  const repositorySummaries = result.repositories?.length
    ? result.repositories
    : [...new Set(result.ranked.map(item => item.repository))].sort().map(repository => ({
      repository,
      complete: true,
      pullRequestCount: result.ranked.filter(item => item.repository === repository).length
    }));
  const authors = [...new Set(result.ranked.map(item => item.author))].sort();
  const repositoryOptions = repositorySummaries.map(entry =>
    '<option value="' + escapeHtml(entry.repository) + '">' + escapeHtml(entry.repository) + '</option>').join('');
  const authorOptions = authors.map(author =>
    '<option value="' + escapeHtml(author) + '">' + escapeHtml(author) + '</option>').join('');
  const repositoryCards = repositorySummaries.map(entry => {
    const count = entry.complete ? entry.pullRequestCount + ' open PRs' : 'Not checked — ' + (entry.reason ?? 'incomplete');
    return '<button type="button" class="repo-card" data-repository-shortcut="' + escapeHtml(entry.repository) + '"><strong>'
      + escapeHtml(entry.repository) + '</strong><span>' + escapeHtml(count) + '</span></button>';
  }).join('');
  const relatedGroups = result.relatedGroups ?? [];
  const relatedMarkup = relatedGroups.length
    ? '<section class="related-overview" aria-label="Potentially related pull requests"><h2>Potentially related changes</h2><ol>'
      + relatedGroups.map(group => '<li>' + group.pullRequests.map(pullRequest =>
        '<a href="' + escapeHtml(pullRequest.url) + '" target="_blank" rel="noopener noreferrer">'
        + escapeHtml(pullRequest.repository) + ' #' + pullRequest.number + '</a>'
      ).join(' · ') + '<span class="subtle"> — ' + escapeHtml(group.reasons.map(reason =>
        reason === 'shared-issue' ? 'shared issue reference' : 'overlapping changed files'
      ).join(', ')) + '</span></li>').join('')
      + '</ol></section>'
    : '';
  const completeLabel = result.complete ? 'Complete evidence refresh' : 'Incomplete evidence refresh';
  const unavailable = result.unavailableRepositories ?? [];
  const unavailableMarkup = unavailable.length
    ? '<ul>' + unavailable.map(entry => '<li>' + escapeHtml(entry.repository) + ' — ' + escapeHtml(entry.reason) + '</li>').join('') + '</ul>'
    : '';
  const warning = result.complete ? '' : '<div class="warning" role="status"><strong>Portfolio refresh is incomplete.</strong><p>Only returned pull requests are listed. Missing repositories or uninspected pull requests are not treated as passing or empty.</p>' + unavailableMarkup + '</div>';
  const emptyMessage = result.complete
    ? 'No open pull requests were returned by the approved repository queue.'
    : 'No pull requests were returned from the accessible repositories. The full portfolio was not checked.';
  const rows = result.ranked.length
    ? result.ranked.map(renderRow).join('')
    : '<tr><td colspan="6" class="empty">' + escapeHtml(emptyMessage) + '</td></tr>';
  const cspHash = createHash('sha256').update(DASHBOARD_SCRIPT).digest('base64');
  const csp = "default-src 'none'; base-uri 'none'; form-action 'none'; img-src 'none'; connect-src 'none'; object-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-" + cspHash + "'";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}">
<title>Brightdesk PR Review Dashboard</title>
<style>
:root{color-scheme:light;--ink:#172436;--muted:#64748b;--line:#e2e8f0;--paper:#fff;--canvas:#f5f7fb;--accent:#2457c5;--warn:#92400e}
*{box-sizing:border-box}.visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}body{margin:0;background:var(--canvas);color:var(--ink);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
main{max-width:1440px;margin:0 auto;padding:36px 28px 60px}.eyebrow{color:var(--accent);font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase}
h1{margin:5px 0 4px;font-size:30px;letter-spacing:-.04em}.muted,.subtle{color:var(--muted)}.subtle{font-size:12px;margin-top:3px}
.meta{font-size:13px;color:var(--muted)}.warning{margin:22px 0;padding:12px 15px;border-left:3px solid #d97706;background:#fff7ed;color:var(--warn);border-radius:6px}
.summary{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:25px 0}
.metric{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:17px}.metric strong{display:block;font-size:25px;letter-spacing:-.04em}.metric span{font-size:12px;color:var(--muted)}
.panel{background:var(--paper);border:1px solid var(--line);border-radius:14px;overflow:hidden}.toolbar{display:flex;gap:12px;flex-wrap:wrap;padding:16px;border-bottom:1px solid var(--line);align-items:center}
input,select{min-height:42px;border:1px solid #cbd5e1;border-radius:8px;padding:8px 11px;background:#fff;color:var(--ink);font:inherit}
input{flex:1;min-width:220px}select{min-width:175px}.count{margin-left:auto;color:var(--muted);font-size:13px}
.table-wrap{overflow-x:auto}table{width:100%;border-collapse:collapse;text-align:left;min-width:930px}th,td{padding:14px 16px;border-bottom:1px solid var(--line);vertical-align:top}th{font-size:11px;color:var(--muted);letter-spacing:.08em;text-transform:uppercase;background:#fafbfd}td{font-size:13px}
a{color:var(--accent);font-weight:650;text-decoration:none}a:hover{text-decoration:underline}.status{display:inline-block;border-radius:999px;padding:4px 8px;background:#eef2f7;font-size:11px;font-weight:700}
.status-needs-work{background:#fee2e2;color:#991b1b}.status-ready-for-owner-review{background:#dcfce7;color:#166534}.status-not-inspected,.status-conflicted{background:#fef3c7;color:#92400e}.status-draft{background:#f1f5f9;color:#475569}
.reasons{margin:0;padding-left:16px;color:#475569}.reasons li+li{margin-top:3px}.empty{padding:30px;text-align:center;color:var(--muted)}
.related-overview{margin:20px 0}.related-overview h2{font-size:16px;margin:0 0 8px}.related-overview ol{margin:0;padding-left:22px}.related-overview li{padding:5px 0;font-size:13px}
.repository-overview{margin:24px 0}.repository-overview h2{font-size:16px;margin:0 0 10px}.repo-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:9px}
.repo-card{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-height:64px;padding:12px;background:#fff;border:1px solid var(--line);border-radius:10px;text-align:left;color:var(--ink);font:inherit;cursor:pointer}
.repo-card:hover{border-color:var(--accent)}.repo-card:focus-visible{border-color:var(--accent)}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:2px}.repo-card strong{font-size:12px}.repo-card span{font-size:12px;color:var(--muted)}
.detail-panel{margin-top:9px;border-top:1px solid var(--line);padding-top:8px}.detail-panel summary{color:var(--accent);cursor:pointer;font-weight:650;font-size:12px}
.detail-content{padding:12px 0 4px;max-width:980px}.detail-content h3{font-size:16px;margin:0 0 8px}.detail-content h4{font-size:12px;margin:0 0 7px}
.detail-body{white-space:pre-wrap;overflow-wrap:anywhere;background:#f8fafc;border:1px solid var(--line);padding:10px;border-radius:8px;max-height:260px;overflow:auto;font-size:12px}
.detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:14px}.detail-grid section{min-width:0}.detail-grid p{font-size:12px;margin:5px 0;overflow-wrap:anywhere}
.detail-list{padding-left:17px;margin:4px 0;font-size:12px}.detail-list li{margin:4px 0;overflow-wrap:anywhere}.detail-stat{display:block;color:var(--muted);font-size:11px}
.detail-note{font-size:11px;color:var(--muted);margin:6px 0}.detail-grid code{overflow-wrap:anywhere}.detail-grid a{font-size:11px}
footer{margin-top:16px;color:var(--muted);font-size:12px}
@media(max-width:760px){main{padding:24px 14px}.summary{grid-template-columns:repeat(2,minmax(0,1fr))}.count{width:100%;margin-left:0}h1{font-size:25px}}
</style>
</head>
<body>
<main>
  <div class="eyebrow">Brightdesk Developer Tools</div>
  <h1>Pull-request review</h1>
  <div class="meta">${escapeHtml(completeLabel)} · ${result.inspected} inspected · generated ${escapeHtml(generatedAt.toISOString())}</div>
  ${warning}
  <section class="summary" aria-label="Pull request summary">
    <div class="metric"><strong>${result.ranked.length}</strong><span>Open pull requests</span></div>
    <div class="metric"><strong>${counts['action-required']}</strong><span>Action required</span></div>
    <div class="metric"><strong>${counts['owner-review']}</strong><span>Owner review</span></div>
    <div class="metric"><strong>${counts.inspect}</strong><span>Needs inspection</span></div>
    <div class="metric"><strong>${counts.deferred}</strong><span>Drafts deferred</span></div>
  </section>
  <section class="repository-overview" aria-label="Repository overview">
    <h2>Repositories</h2>
    <div class="repo-grid">${repositoryCards || '<p class="detail-note">No repository summary was available in this refresh.</p>'}</div>
  </section>
  ${relatedMarkup}
  <section class="panel" aria-label="Pull request queue">
    <div class="toolbar">
      <input id="search" type="search" aria-label="Search pull requests" placeholder="Search repository, author or review reason">
      <select id="status-filter" aria-label="Filter by status">
        <option value="">All statuses</option>
        <option value="needs-work">Needs work</option><option value="ready-for-owner-review">Ready for owner review</option>
        <option value="reviewable">Reviewable</option><option value="waiting-for-review">Waiting for review</option>
        <option value="ci-not-run">CI not run</option><option value="checking">Checking</option>
        <option value="not-inspected">Not inspected</option><option value="conflicted">Conflicted</option><option value="draft">Draft</option>
      </select>
      <select id="priority-filter" aria-label="Filter by priority">
        <option value="">All priorities</option><option value="action-required">Action required</option>
        <option value="owner-review">Owner review</option><option value="inspect">Inspect</option>
        <option value="review">Review</option><option value="deferred">Deferred</option>
      </select>
      <select id="repository-filter" aria-label="Filter by repository"><option value="">All repositories</option>${repositoryOptions}</select>
      <select id="author-filter" aria-label="Filter by author"><option value="">All authors</option>${authorOptions}</select>
      <select id="age-filter" aria-label="Filter by last update">
        <option value="">Any update age</option><option value="under-7">Updated within 7 days</option>
        <option value="7-to-29">Updated 7–29 days ago</option><option value="30-plus">No update for 30+ days</option>
      </select>
      <span class="count" role="status" aria-live="polite" aria-atomic="true"><strong id="visible-count">${result.ranked.length}</strong> shown</span>
    </div>
    <div class="table-wrap">
      <table>
        <caption class="visually-hidden">Pull-request queue with current review status</caption>
        <thead><tr><th scope="col">Pull request</th><th scope="col">Status</th><th scope="col">Priority</th><th scope="col">Effort</th><th scope="col">Last update</th><th scope="col">Review signals</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </section>
  <footer>Local-only review file. It may contain untrusted PR titles and descriptions, changed filenames, check names and review summaries. Text is displayed as plain text; embedded links and markup are not rendered. Do not publish or commit this file. It contains no patches, review-comment bodies, workflow logs, credentials or tokens, and it does not approve or merge pull requests.</footer>
</main>
<script>${DASHBOARD_SCRIPT}</script>
</body>
</html>`;
}
