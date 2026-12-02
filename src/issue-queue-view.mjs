const SAFE_ERROR_KINDS = new Set([
  'rate-limited', 'forbidden', 'authentication-required', 'not-found-or-inaccessible',
  'network-unavailable', 'repository-not-allowlisted', 'invalid-issue-data',
  'invalid-api-response', 'github-unavailable', 'pagination-limit-reached', 'unknown-error'
]);
const REPOSITORY = /^conz20\/[A-Za-z0-9_.-]+$/;

function safeErrorKind(error) {
  const kind = typeof error?.kind === 'string' ? error.kind : '';
  return SAFE_ERROR_KINDS.has(kind) ? kind : 'unknown-error';
}

function validateIssueQueue(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)
      || typeof result.complete !== 'boolean'
      || !Array.isArray(result.repositories)
      || !Array.isArray(result.issues)) {
    throw new TypeError('issue queue result must include complete, repositories and issues.');
  }
  for (const entry of result.repositories) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)
        || typeof entry.repository !== 'string' || !REPOSITORY.test(entry.repository)
        || typeof entry.complete !== 'boolean' || !Array.isArray(entry.issues)) {
      throw new TypeError('issue queue result contains an invalid repository entry.');
    }
    if (!entry.complete && safeErrorKind(entry.error) !== entry.error?.kind) {
      throw new TypeError('issue queue result contains an invalid error classification.');
    }
    for (const issue of entry.issues) {
      if (!issue || typeof issue !== 'object' || Array.isArray(issue)
          || issue.repository !== entry.repository
          || !Number.isSafeInteger(issue.number) || issue.number < 1
          || issue.url !== 'https://github.com/' + entry.repository + '/issues/' + issue.number
          || typeof issue.title !== 'string' || !issue.title.trim()
          || issue.state !== 'open' || !Array.isArray(issue.labels)
          || !issue.labels.every(label => typeof label === 'string')
          || !Number.isSafeInteger(issue.comments) || issue.comments < 0) {
        throw new TypeError('issue queue result contains invalid issue metadata.');
      }
    }
  }
  if (result.repositories.some(entry => entry.complete === false) && result.complete) {
    throw new TypeError('an incomplete repository cannot be reported in a complete issue queue.');
  }
}

function safeTitle(value) {
  return value.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Render only normalized issue metadata. Issue bodies, comments, raw API errors
 * and arbitrary HTML are never included in this terminal report.
 */
export function formatGitHubIssueQueue(result) {
  validateIssueQueue(result);
  const lines = [
    'Brightdesk open-issue queue',
    'Portfolio refresh: ' + (result.complete ? 'complete' : 'incomplete'),
    'Open issues returned: ' + result.issues.length,
    ''
  ];

  for (const entry of result.repositories) {
    lines.push(entry.repository);
    if (!entry.complete) {
      lines.push('  Could not inspect: ' + safeErrorKind(entry.error));
      lines.push('');
      continue;
    }
    if (entry.issues.length === 0) {
      lines.push('  No open issues.');
      lines.push('');
      continue;
    }
    for (const issue of entry.issues) {
      lines.push('  #' + issue.number + ' ' + safeTitle(issue.title));
      lines.push('    ' + issue.url);
    }
    lines.push('');
  }

  if (!result.complete) {
    lines.push('This is a partial portfolio result. Inaccessible or unchecked repositories are not treated as empty.');
  }
  return lines.join('\n');
}

export function formatGitHubIssuePriorityReport({ complete, ranked, repositories = [] } = {}) {
  if (typeof complete !== 'boolean' || !Array.isArray(ranked) || !Array.isArray(repositories)) {
    throw new TypeError('issue priority report is invalid.');
  }
  const lines = [
    'Brightdesk issue triage',
    'Portfolio refresh: ' + (complete ? 'complete' : 'incomplete'),
    'Issues ranked: ' + ranked.length,
    ''
  ];
  for (const item of ranked) {
    if (!item || !REPOSITORY.test(item.repository) || !Number.isSafeInteger(item.number)
        || typeof item.title !== 'string' || typeof item.priority !== 'string'
        || !Number.isSafeInteger(item.score) || !Number.isSafeInteger(item.ageDays)) {
      throw new TypeError('issue priority report contains invalid metadata.');
    }
    lines.push(item.priority.toUpperCase() + ' — ' + item.repository + ' #' + item.number);
    lines.push('  ' + safeTitle(item.title));
    lines.push('  Score ' + item.score + '/100; updated ' + item.ageDays + ' days ago');
  }
  const unavailable = repositories.filter(item => item && item.complete === false);
  for (const item of unavailable) {
    lines.push('  Not inspected: ' + item.repository + ' (' + safeErrorKind(item.error) + ')');
  }
  if (!complete) lines.push('', 'Priorities cover only the accessible portion of the portfolio.');
  return lines.join('\n');
}

export function formatPotentialDuplicateIssues({ complete, candidates, repositories = [] } = {}) {
  if (typeof complete !== 'boolean' || !Array.isArray(candidates) || !Array.isArray(repositories)) {
    throw new TypeError('issue duplicate report is invalid.');
  }
  const lines = [
    'Brightdesk potential duplicate issue review',
    'Portfolio refresh: ' + (complete ? 'complete' : 'incomplete'),
    'Suggestions: ' + candidates.length,
    'These are review suggestions only. No issue has been changed or closed.',
    ''
  ];
  for (const item of candidates) {
    if (!item || !item.first || !item.second
        || !REPOSITORY.test(item.first.repository) || !REPOSITORY.test(item.second.repository)
        || !Number.isSafeInteger(item.first.number) || !Number.isSafeInteger(item.second.number)
        || typeof item.similarity !== 'number') {
      throw new TypeError('issue duplicate report contains invalid metadata.');
    }
    lines.push(
      item.first.repository + ' #' + item.first.number + ' ↔ '
      + item.second.repository + ' #' + item.second.number
      + ' — similarity ' + item.similarity
    );
    lines.push('  ' + item.first.url);
    lines.push('  ' + item.second.url);
  }
  for (const item of repositories.filter(entry => entry && entry.complete === false)) {
    lines.push('Not inspected: ' + item.repository + ' (' + safeErrorKind(item.error) + ')');
  }
  if (!complete) lines.push('', 'This is a partial comparison; inaccessible repositories were not compared.');
  return lines.join('\n');
}
