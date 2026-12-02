import { createHash } from 'node:crypto';

const STATUSES = new Set([
  'needs-work', 'ready-for-owner-review', 'reviewable', 'waiting-for-review',
  'ci-not-run', 'checking', 'not-inspected', 'conflicted', 'draft'
]);
const PRIORITIES = new Set(['action-required', 'owner-review', 'inspect', 'review', 'deferred']);
const EFFORTS = new Set(['easy', 'moderate', 'complex', 'unknown']);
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

function validateResult(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)
      || typeof result.complete !== 'boolean'
      || !Number.isSafeInteger(result.inspected) || result.inspected < 0
      || !Array.isArray(result.ranked)
      || (result.unavailableRepositories !== undefined && !Array.isArray(result.unavailableRepositories))) {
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
  for (const item of result.ranked) {
    if (!item || typeof item !== 'object'
        || typeof item.repository !== 'string' || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(item.repository)
        || !Number.isSafeInteger(item.number) || item.number < 1
        || item.url !== 'https://github.com/' + item.repository + '/pull/' + item.number
        || typeof item.author !== 'string' || !/^[A-Za-z0-9-]{1,39}$/.test(item.author)
        || !STATUSES.has(item.status) || !PRIORITIES.has(item.priority)
        || !Number.isSafeInteger(item.score) || item.score < 0 || item.score > 100
        || !EFFORTS.has(item.effort)
        || !Number.isSafeInteger(item.ageDays) || item.ageDays < 0
        || !Array.isArray(item.reasons) || !item.reasons.every(reason => typeof reason === 'string')) {
      throw new TypeError('dashboard contains an invalid pull-request record.');
    }
  }
}

const DASHBOARD_SCRIPT = `
(() => {
  const search = document.querySelector('#search');
  const status = document.querySelector('#status-filter');
  const priority = document.querySelector('#priority-filter');
  const rows = [...document.querySelectorAll('[data-pr-row]')];
  const visible = document.querySelector('#visible-count');
  function applyFilters() {
    const term = search.value.trim().toLowerCase();
    let count = 0;
    for (const row of rows) {
      const matches = row.dataset.search.includes(term)
        && (!status.value || row.dataset.status === status.value)
        && (!priority.value || row.dataset.priority === priority.value);
      row.hidden = !matches;
      if (matches) count += 1;
    }
    visible.textContent = String(count);
  }
  for (const control of [search, status, priority]) control.addEventListener('input', applyFilters);
  applyFilters();
})();
`.trim();

function renderRow(item) {
  const reasons = item.reasons.map(reason => REASONS[reason] ?? reason).join(' ');
  const searchable = [
    item.repository, item.number, item.author, item.status, item.priority,
    item.effort, reasons
  ].join(' ').toLowerCase();
  const reasonMarkup = item.reasons.length
    ? '<ul class="reasons">' + item.reasons.map(reason =>
      '<li>' + escapeHtml(REASONS[reason] ?? reason) + '</li>').join('') + '</ul>'
    : '<span class="muted">No additional flags</span>';
  return `<tr data-pr-row data-search="${escapeHtml(searchable)}" data-status="${escapeHtml(item.status)}" data-priority="${escapeHtml(item.priority)}">
    <td><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.repository)} #${item.number}</a><div class="subtle">by ${escapeHtml(item.author)}</div></td>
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
  const completeLabel = result.complete ? 'Complete evidence refresh' : 'Incomplete evidence refresh';
  const unavailable = result.unavailableRepositories ?? [];
  const unavailableMarkup = unavailable.length
    ? '<ul>' + unavailable.map(entry => '<li>' + escapeHtml(entry.repository) + ' — ' + escapeHtml(entry.reason) + '</li>').join('') + '</ul>'
    : '';
  const warning = result.complete ? '' : '<div class="warning" role="status"><strong>Portfolio refresh is incomplete.</strong><p>Only returned pull requests are listed. Missing repositories or uninspected pull requests are not treated as empty or passing.</p>' + unavailableMarkup + '</div>';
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
*{box-sizing:border-box}body{margin:0;background:var(--canvas);color:var(--ink);font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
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
      <span class="count"><strong id="visible-count">${result.ranked.length}</strong> shown</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Pull request</th><th>Status</th><th>Priority</th><th>Effort</th><th>Last update</th><th>Review signals</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </section>
  <footer>Local report only. It contains approved status/count metadata, not pull-request titles, descriptions, comments, diffs, logs, credentials or customer content. It does not approve or merge pull requests.</footer>
</main>
<script>${DASHBOARD_SCRIPT}</script>
</body>
</html>`;
}
