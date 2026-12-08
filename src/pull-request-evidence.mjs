const SHA_PATTERN = /^[a-f0-9]{40}$/i;
const RESOLVED_ALERT_STATES = new Set(['fixed', 'dismissed', 'closed']);
const UNSUPPORTED_REVIEW_RULES = new Set(['workflows', 'required_deployments', 'code_scanning']);
const KNOWN_SECURITY_SEVERITIES = new Set(['critical', 'high', 'medium', 'low', 'error', 'warning', 'note']);

function requireRecord(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(label + ' is incomplete.');
  }
  return value;
}

function requireQueuePullRequest(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || typeof value.repository !== 'string'
      || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value.repository)
      || !Number.isSafeInteger(value.number) || value.number < 1
      || value.url !== 'https://github.com/' + value.repository + '/pull/' + value.number
      || typeof value.headSha !== 'string' || !SHA_PATTERN.test(value.headSha)) {
    throw new TypeError('queue pull-request record is invalid.');
  }
}

function normalizeReviews(value) {
  if (!Array.isArray(value)) throw new Error('review evidence is incomplete.');
  const result = [];
  for (const review of value) {
    if (!review || typeof review !== 'object' || Array.isArray(review)) {
      throw new Error('review evidence is incomplete.');
    }
    const state = typeof review.state === 'string' ? review.state.toUpperCase() : '';
    if (state === 'PENDING') continue;
    const reviewer = review.user?.login;
    const commitId = review.commit_id ?? review.commitId;
    const submittedAt = review.submitted_at ?? review.submittedAt;
    if (typeof reviewer !== 'string' || !reviewer
        || !['APPROVED', 'CHANGES_REQUESTED', 'COMMENTED', 'DISMISSED'].includes(state)
        || typeof commitId !== 'string' || !SHA_PATTERN.test(commitId)
        || typeof submittedAt !== 'string' || !Number.isFinite(Date.parse(submittedAt))) {
      throw new Error('review evidence is incomplete.');
    }
    result.push({
      reviewer,
      state,
      commitId: commitId.toLowerCase(),
      submittedAt
    });
  }
  return result;
}

function latestReviews(reviews) {
  const latestByReviewer = new Map();
  for (const review of reviews) {
    const previous = latestByReviewer.get(review.reviewer);
    if (!previous || Date.parse(review.submittedAt) >= Date.parse(previous.submittedAt)) {
      latestByReviewer.set(review.reviewer, review);
    }
  }
  return [...latestByReviewer.values()];
}

function normalizeCheckRuns(value) {
  if (!Array.isArray(value)) throw new Error('check-run evidence is incomplete.');
  return value.map(check => {
    if (!check || typeof check !== 'object' || Array.isArray(check)
        || typeof check.name !== 'string' || !check.name
        || typeof check.status !== 'string') {
      throw new Error('check-run evidence is incomplete.');
    }
    return {
      name: check.name,
      status: check.status,
      conclusion: typeof check.conclusion === 'string' ? check.conclusion : null
    };
  });
}

function normalizeCommitStatuses(value) {
  requireRecord(value, 'combined commit status');
  if (!Array.isArray(value.statuses)) throw new Error('combined commit status evidence is incomplete.');
  return value.statuses.map(status => {
    if (!status || typeof status !== 'object' || Array.isArray(status)
        || typeof status.context !== 'string' || !status.context
        || typeof status.state !== 'string') {
      throw new Error('combined commit status evidence is incomplete.');
    }
    const state = status.state.toLowerCase();
    if (state === 'pending') {
      return { name: status.context, status: 'pending', conclusion: null };
    }
    if (state === 'success') {
      return { name: status.context, status: 'completed', conclusion: 'success' };
    }
    if (state === 'failure' || state === 'error') {
      return { name: status.context, status: 'completed', conclusion: 'failure' };
    }
    return { name: status.context, status: 'unknown-state', conclusion: null };
  });
}

function assertUnrestrictedRulesetStatusCheckSource(integrationId) {
  // An omitted ruleset integration ID leaves the check unrestricted by provider.
  if (integrationId === undefined || integrationId === null) return;
  throw new Error('app-restricted required status-check source is not supported.');
}

function assertUnrestrictedClassicStatusCheckSource(appId) {
  // Classic branch protection only documents -1 as an explicit any-App value.
  // An omitted app_id may select the App that most recently supplied the check.
  if (appId === -1) return;
  if (appId === undefined || appId === null) {
    throw new Error('classic required status-check source is not explicitly unrestricted.');
  }
  throw new Error('app-restricted required status-check source is not supported.');
}

function requiredStatusContexts(rules, protection) {
  const contexts = new Set();
  for (const rule of rules) {
    if (rule?.type !== 'required_status_checks') continue;
    const entries = rule.parameters?.required_status_checks;
    if (!Array.isArray(entries)) throw new Error('required status-check policy is incomplete.');
    for (const entry of entries) {
      if (!entry || typeof entry.context !== 'string' || !entry.context) {
        throw new Error('required status-check policy is incomplete.');
      }
      assertUnrestrictedRulesetStatusCheckSource(entry.integration_id);
      contexts.add(entry.context);
    }
  }

  const classic = protection?.required_status_checks;
  if (classic) {
    if (!Array.isArray(classic.contexts) || !Array.isArray(classic.checks)) {
      throw new Error('classic required status-check policy is incomplete.');
    }

    const explicitlyAnyAppContexts = new Set();
    for (const check of classic.checks) {
      if (!check || typeof check.context !== 'string' || !check.context) {
        throw new Error('classic required status-check policy is incomplete.');
      }
      assertUnrestrictedClassicStatusCheckSource(check.app_id);
      explicitlyAnyAppContexts.add(check.context);
      contexts.add(check.context);
    }

    // The legacy contexts list can inherit an App restriction from its most
    // recent provider. Require a matching checks entry that explicitly allows
    // any App; a name-only context is not proof of an unrestricted source.
    for (const context of classic.contexts) {
      if (typeof context !== 'string' || !context) {
        throw new Error('classic required status-check policy is incomplete.');
      }
      if (!explicitlyAnyAppContexts.has(context)) {
        throw new Error('classic required status-check source is not explicitly unrestricted.');
      }
      contexts.add(context);
    }
  }
  return [...contexts];
}

function approvalRequirement(rules, protection, reviews, headSha) {
  let required = 0;
  for (const rule of rules) {
    if (UNSUPPORTED_REVIEW_RULES.has(rule?.type)) {
      return null;
    }
    if (rule?.type !== 'pull_request') continue;
    const parameters = rule.parameters;
    if (!parameters || !Number.isInteger(parameters.required_approving_review_count)
        || parameters.required_approving_review_count < 0) {
      return null;
    }
    if (parameters.require_code_owner_review === true
        || parameters.require_last_push_approval === true
        || (Array.isArray(parameters.required_reviewers) && parameters.required_reviewers.length > 0)) {
      return null;
    }
    if (parameters.required_reviewers !== undefined && !Array.isArray(parameters.required_reviewers)) {
      return null;
    }
    required = Math.max(required, parameters.required_approving_review_count);
  }

  const classic = protection?.required_pull_request_reviews;
  if (classic) {
    if (!Number.isInteger(classic.required_approving_review_count)
        || classic.required_approving_review_count < 0) return null;
    if (classic.require_code_owner_reviews === true || classic.require_last_push_approval === true) {
      return null;
    }
    required = Math.max(required, classic.required_approving_review_count);
  }

  const latest = latestReviews(reviews);
  const approvals = latest.filter(review => review.state === 'APPROVED' && review.commitId === headSha).length;
  return approvals >= required;
}

function normalizeSecurityFindings(value) {
  if (!Array.isArray(value)) throw new Error('code-scanning evidence is incomplete.');
  return value.map(alert => {
    const severity = alert?.rule?.security_severity_level ?? alert?.rule?.severity;
    const state = alert?.state;
    if (typeof severity !== 'string' || !KNOWN_SECURITY_SEVERITIES.has(severity.toLowerCase())
        || typeof state !== 'string' || !state) {
      throw new Error('code-scanning evidence is incomplete.');
    }
    return {
      severity: severity.toLowerCase(),
      state: state.toLowerCase(),
      resolved: RESOLVED_ALERT_STATES.has(state.toLowerCase())
    };
  });
}

function normalizeThreadSummary(value) {
  if (!value || typeof value !== 'object' || value.complete !== true
      || !Number.isInteger(value.unresolved) || value.unresolved < 0) {
    throw new Error('incomplete review-thread evidence.');
  }
  return value.unresolved;
}

function normalizeChangedFiles(value) {
  const allowedStatuses = new Set(['added', 'removed', 'modified', 'renamed', 'copied', 'changed', 'unchanged']);
  if (!Array.isArray(value)) throw new Error('changed-file evidence is incomplete.');
  return value.map(file => {
    if (!file || typeof file !== 'object' || Array.isArray(file)
        || typeof file.filename !== 'string' || file.filename.length < 1 || file.filename.length > 1024
        || /[\u0000-\u001f\u007f]/.test(file.filename)
        || typeof file.status !== 'string' || !allowedStatuses.has(file.status)
        || !Number.isSafeInteger(file.additions) || file.additions < 0
        || !Number.isSafeInteger(file.deletions) || file.deletions < 0) {
      throw new Error('changed-file evidence is incomplete.');
    }
    return {
      filename: file.filename,
      status: file.status,
      additions: file.additions,
      deletions: file.deletions
    };
  });
}

function makeDisplayDetails(detail, changedFiles, evidence = null) {
  if (typeof detail.title !== 'string') throw new Error('pull-request title is incomplete.');
  if (detail.body !== undefined && detail.body !== null && typeof detail.body !== 'string') {
    throw new Error('pull-request description is incomplete.');
  }
  const rawBody = detail.body ?? '';
  const rawTitle = detail.title;
  const checks = evidence?.checks ?? [];
  const reviews = evidence?.reviews ?? [];
  const securityFindings = evidence?.securityFindings ?? [];
  return {
    title: rawTitle.slice(0, 300),
    titleTruncated: rawTitle.length > 300,
    body: rawBody.slice(0, 12000),
    bodyTruncated: rawBody.length > 12000,
    headBranch: typeof detail.head?.ref === 'string' ? detail.head.ref.slice(0, 255) : null,
    baseBranch: typeof detail.base?.ref === 'string' ? detail.base.ref.slice(0, 255) : null,
    mergeable: typeof detail.mergeable === 'boolean' ? detail.mergeable : null,
    evidenceInspected: Boolean(evidence),
    changedFiles: changedFiles.slice(0, 100),
    changedFilesTruncated: changedFiles.length > 100,
    changedFilesCount: changedFiles.length,
    totalAdditions: changedFiles.reduce((total, file) => total + file.additions, 0),
    totalDeletions: changedFiles.reduce((total, file) => total + file.deletions, 0),
    checks: checks.slice(0, 100),
    checksTruncated: checks.length > 100,
    reviews: reviews.slice(0, 100),
    reviewsTruncated: reviews.length > 100,
    approvalRequirementSatisfied: evidence?.approvalRequirementSatisfied ?? null,
    unresolvedConversations: evidence?.unresolvedConversations ?? null,
    securityFindings: securityFindings.slice(0, 50),
    securityFindingsTruncated: securityFindings.length > 50
  };
}

function addMissingRequiredChecks(checks, contexts) {
  const known = new Set(checks.map(check => check.name));
  for (const context of contexts) {
    if (!known.has(context)) {
      checks.push({ name: context, status: 'pending', conclusion: null });
    }
  }
  return checks;
}

/**
 * Assemble current-head PR evidence from narrowly scoped read-only clients.
 *
 * The detail response is the first read. If its head changed, the reader
 * returns that new SHA and does not combine subsequent requests from a
 * different observation. Drafts, conflicts and unresolved mergeability are
 * returned as partial evidence for the classifier to mark appropriately.
 *
 * By default, raw PR bodies, review bodies and alert details are reduced
 * in memory to the exact fields needed by the deterministic classifier and
 * are never included in the returned evidence object. The explicit
 * includeDetails option adds bounded display-only PR text and changed-file
 * metadata for the local HTML dashboard. Callers must keep that optional
 * detail object out of durable dashboard-history records.
 */
export function createPullRequestEvidenceReader({ restClient, reviewThreadReader } = {}) {
  const requiredMethods = [
    'getPullRequest',
    'listReviews',
    'listCheckRuns',
    'getCombinedStatus',
    'listBranchRules',
    'getBranchProtection',
    'listCodeScanningAlerts',
    'listChangedFiles'
  ];
  if (!restClient || requiredMethods.some(name => typeof restClient[name] !== 'function')) {
    throw new TypeError('restClient is missing required read-only methods.');
  }
  if (!reviewThreadReader || typeof reviewThreadReader.list !== 'function') {
    throw new TypeError('reviewThreadReader.list is required.');
  }

  async function inspect(queuePullRequest, { includeDetails = false } = {}) {
    if (typeof includeDetails !== 'boolean') throw new TypeError('includeDetails must be a boolean.');
    requireQueuePullRequest(queuePullRequest);
    const detail = requireRecord(
      await restClient.getPullRequest(queuePullRequest.repository, queuePullRequest.number),
      'pull-request detail'
    );
    if (detail.number !== queuePullRequest.number
        || detail.state !== 'open'
        || detail.html_url !== queuePullRequest.url
        || !detail.head || typeof detail.head !== 'object') {
      throw new Error('pull-request detail does not match the requested open pull request.');
    }

    const headSha = typeof detail.head.sha === 'string' && SHA_PATTERN.test(detail.head.sha)
      ? detail.head.sha.toLowerCase()
      : null;
    const draft = typeof detail.draft === 'boolean' ? detail.draft : null;
    const mergeable = typeof detail.mergeable === 'boolean' ? detail.mergeable : null;
    const baseBranch = typeof detail.base?.ref === 'string' ? detail.base.ref : null;

    const partial = { headSha, draft, mergeable };
    if (!headSha || headSha !== queuePullRequest.headSha.toLowerCase()) return partial;
    if (draft === true || mergeable === false || mergeable !== true || !baseBranch) {
      if (!includeDetails) return partial;
      const changedFiles = normalizeChangedFiles(
        await restClient.listChangedFiles(queuePullRequest.repository, queuePullRequest.number)
      );
      return {
        ...partial,
        displayDetails: makeDisplayDetails(detail, changedFiles)
      };
    }

    const reviewsRaw = await restClient.listReviews(queuePullRequest.repository, queuePullRequest.number);
    const checkRunsRaw = await restClient.listCheckRuns(queuePullRequest.repository, headSha);
    const combinedStatusRaw = await restClient.getCombinedStatus(queuePullRequest.repository, headSha);
    const branchRules = await restClient.listBranchRules(queuePullRequest.repository, baseBranch);
    const branchProtection = await restClient.getBranchProtection(queuePullRequest.repository, baseBranch);
    const threadSummary = await reviewThreadReader.list(queuePullRequest.repository, queuePullRequest.number);
    const codeScanningAlerts = await restClient.listCodeScanningAlerts(queuePullRequest.repository, queuePullRequest.number);

    if (!Array.isArray(branchRules)) throw new Error('active branch-rule evidence is incomplete.');
    if (branchProtection !== null) requireRecord(branchProtection, 'classic branch protection');

    const normalizedReviews = normalizeReviews(reviewsRaw);
    const checks = normalizeCheckRuns(checkRunsRaw);
    checks.push(...normalizeCommitStatuses(combinedStatusRaw));
    addMissingRequiredChecks(checks, requiredStatusContexts(branchRules, branchProtection));
    const policySatisfied = approvalRequirement(branchRules, branchProtection, normalizedReviews, headSha);
    const unresolvedConversations = normalizeThreadSummary(threadSummary);
    const securityFindings = normalizeSecurityFindings(codeScanningAlerts);

    const evidence = {
      headSha,
      draft,
      mergeable,
      checks,
      reviews: normalizedReviews,
      approvalRequirementSatisfied: policySatisfied,
      unresolvedConversations,
      securityFindings
    };
    if (includeDetails) {
      const changedFiles = normalizeChangedFiles(
        await restClient.listChangedFiles(queuePullRequest.repository, queuePullRequest.number)
      );
      evidence.displayDetails = makeDisplayDetails(detail, changedFiles, evidence);
    }
    return evidence;
  }

  return Object.freeze({ inspect });
}
