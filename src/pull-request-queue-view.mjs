const SAFE_ERROR_KINDS = new Set([
  'rate-limited',
  'forbidden',
  'authentication-required',
  'not-found-or-inaccessible',
  'network-unavailable',
  'repository-not-allowlisted',
  'invalid-pull-request-data',
  'invalid-api-response',
  'github-unavailable',
  'pagination-limit-reached'
]);

function requireQueueResult(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || typeof value.complete !== 'boolean'
      || !Array.isArray(value.repositories)
      || !Array.isArray(value.pullRequests)) {
    throw new TypeError('queue result must include complete, repositories and pullRequests.');
  }
  for (const repository of value.repositories) {
    if (!repository || typeof repository !== 'object' || Array.isArray(repository)
        || typeof repository.repository !== 'string'
        || typeof repository.complete !== 'boolean'
        || !Array.isArray(repository.pullRequests)) {
      throw new TypeError('queue result contains an invalid repository entry.');
    }
  }
}

function safeErrorKind(error) {
  const kind = typeof error?.kind === 'string' ? error.kind : '';
  return SAFE_ERROR_KINDS.has(kind) ? kind : 'unknown-error';
}

function validatePullRequest(repository, pullRequest) {
  if (!pullRequest || typeof pullRequest !== 'object' || Array.isArray(pullRequest)
      || pullRequest.repository !== repository
      || !Number.isSafeInteger(pullRequest.number) || pullRequest.number < 1
      || pullRequest.url !== 'https://github.com/' + repository + '/pull/' + pullRequest.number
      || typeof pullRequest.draft !== 'boolean'
      || typeof pullRequest.author !== 'string' || !pullRequest.author
      || typeof pullRequest.updatedAt !== 'string' || !Number.isFinite(Date.parse(pullRequest.updatedAt))
      || typeof pullRequest.headSha !== 'string' || !/^[a-f0-9]{40}$/i.test(pullRequest.headSha)) {
    throw new TypeError('queue result contains invalid pull-request metadata.');
  }
}

/**
 * Render only minimal, already-normalized PR metadata. This view never renders
 * titles, descriptions, comments, diffs, raw logs or untrusted API error text.
 */
export function formatPullRequestQueue(result) {
  requireQueueResult(result);
  const lines = [
    'Brightdesk pull-request queue',
    'Portfolio refresh: ' + (result.complete ? 'complete' : 'incomplete'),
    ''
  ];

  for (const entry of result.repositories) {
    lines.push(entry.repository);
    if (!entry.complete) {
      lines.push('  Could not inspect: ' + safeErrorKind(entry.error));
      lines.push('');
      continue;
    }
    if (entry.pullRequests.length === 0) {
      lines.push('  No open pull requests.');
      lines.push('');
      continue;
    }

    for (const pullRequest of entry.pullRequests) {
      validatePullRequest(entry.repository, pullRequest);
      lines.push('  #' + pullRequest.number + ' ' + (pullRequest.draft ? 'Draft' : 'Open') + ' — by ' + pullRequest.author);
      lines.push('    Updated: ' + pullRequest.updatedAt);
      lines.push('    Head: ' + pullRequest.headSha);
      lines.push('    ' + pullRequest.url);
    }
    lines.push('');
  }

  lines.push('This is the open-PR inventory only. Detailed reviews, CI evidence and merge readiness have not been inspected.');
  return lines.join('\n');
}
