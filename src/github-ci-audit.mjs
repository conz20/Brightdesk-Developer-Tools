const SAFE_OWNER = 'conz20';
const REPOSITORY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/;
const SHA_PATTERN = /^[a-f0-9]{40}$/i;
const MAX_JOBS = 100;

export class GitHubCiAuditError extends Error {
  constructor(kind, status = null) {
    const messages = {
      'authentication-required': 'GitHub authentication is required.',
      forbidden: 'GitHub denied access to Actions run metadata for an approved repository.',
      'not-found-or-inaccessible': 'The approved repository or Actions resource was not found or is inaccessible.',
      'rate-limited': 'GitHub API rate limit reached.',
      unavailable: 'GitHub Actions metadata is temporarily unavailable.',
      'invalid-response': 'GitHub returned incomplete or invalid Actions metadata.'
    };
    super(messages[kind] ?? messages['invalid-response']);
    this.name = 'GitHubCiAuditError';
    this.kind = kind;
    this.status = status;
  }
}

function validateAllowlist(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new TypeError('allowlistedRepositories must be a non-empty array.');
  }
  const seen = new Set();
  for (const value of values) {
    if (typeof value !== 'string') throw new TypeError('allowlistedRepositories contains an invalid repository.');
    const [owner, name, ...extra] = value.split('/');
    if (extra.length || owner !== SAFE_OWNER || !REPOSITORY_PATTERN.test(name || '')) {
      throw new TypeError('allowlistedRepositories contains an invalid repository.');
    }
    if (seen.has(value)) throw new TypeError('allowlistedRepositories contains a duplicate repository.');
    seen.add(value);
  }
  return seen;
}

function statusFromError(error) {
  if (Number.isInteger(error?.status)) return error.status;
  if (Number.isInteger(error?.statusCode)) return error.statusCode;
  const message = String(error?.stderr ?? error?.stdout ?? error?.message ?? '');
  const match = message.match(/HTTP\s+(\d{3})/i);
  return match ? Number(match[1]) : null;
}

function errorForStatus(status, headers = {}) {
  if (status === 401) return new GitHubCiAuditError('authentication-required', status);
  if (status === 403) {
    const remaining = Object.entries(headers).find(([key]) => key.toLowerCase() === 'x-ratelimit-remaining')?.[1];
    return new GitHubCiAuditError(String(remaining) === '0' ? 'rate-limited' : 'forbidden', status);
  }
  if (status === 404) return new GitHubCiAuditError('not-found-or-inaccessible', status);
  return new GitHubCiAuditError('unavailable', status);
}

function parseIncludedResponse(stdout) {
  if (typeof stdout !== 'string' || stdout.length === 0) {
    throw new GitHubCiAuditError('invalid-response');
  }
  const separator = stdout.search(/\r?\n\r?\n/);
  if (separator < 0) throw new GitHubCiAuditError('invalid-response');
  const headersText = stdout.slice(0, separator);
  const body = stdout.slice(separator).replace(/^\r?\n\r?\n/, '');
  const headerLines = headersText.split(/\r?\n/);
  const statusMatch = headerLines.shift()?.match(/^HTTP\/\S+\s+(\d{3})(?:\s|$)/i);
  if (!statusMatch) throw new GitHubCiAuditError('invalid-response');
  const headers = {};
  for (const line of headerLines) {
    const index = line.indexOf(':');
    if (index > 0) headers[line.slice(0, index).trim().toLowerCase()] = line.slice(index + 1).trim();
  }
  let data = null;
  if (body.trim()) {
    try { data = JSON.parse(body); } catch { throw new GitHubCiAuditError('invalid-response'); }
  }
  return { status: Number(statusMatch[1]), headers, data };
}

function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function requireString(value, max = 200) {
  return typeof value === 'string' && value.length > 0 && value.length <= max;
}

function normalizeRun(value, repository) {
  if (!isRecord(value)
      || !Number.isSafeInteger(value.id) || value.id < 1
      || !requireString(value.name)
      || !requireString(value.event, 80)
      || !requireString(value.status, 40)
      || !(value.conclusion === null || requireString(value.conclusion, 40))
      || value.head_branch !== 'main'
      || typeof value.head_sha !== 'string' || !SHA_PATTERN.test(value.head_sha)
      || typeof value.created_at !== 'string' || !Number.isFinite(Date.parse(value.created_at))
      || typeof value.updated_at !== 'string' || !Number.isFinite(Date.parse(value.updated_at))
      || value.html_url !== 'https://github.com/' + repository + '/actions/runs/' + value.id) {
    throw new GitHubCiAuditError('invalid-response');
  }
  return {
    id: value.id,
    name: value.name,
    event: value.event,
    status: value.status,
    conclusion: value.conclusion,
    branch: value.head_branch,
    headSha: value.head_sha.toLowerCase(),
    createdAt: value.created_at,
    updatedAt: value.updated_at,
    url: value.html_url
  };
}

function normalizeJobs(payload) {
  if (!isRecord(payload)
      || !Number.isSafeInteger(payload.total_count) || payload.total_count < 0
      || !Array.isArray(payload.jobs)
      || payload.jobs.length > MAX_JOBS
      || payload.total_count !== payload.jobs.length) {
    throw new GitHubCiAuditError('invalid-response');
  }
  return payload.jobs.map(job => {
    if (!isRecord(job)
        || !Number.isSafeInteger(job.id) || job.id < 1
        || !requireString(job.name)
        || !requireString(job.status, 40)
        || !(job.conclusion === null || requireString(job.conclusion, 40))
        || !(job.runner_id === null || (Number.isSafeInteger(job.runner_id) && job.runner_id >= 0))
        || !(job.runner_name === null || requireString(job.runner_name, 200))
        || !Array.isArray(job.labels) || !job.labels.every(label => requireString(label, 100))
        || !Array.isArray(job.steps)
        || !job.steps.every(step => isRecord(step)
          && Number.isSafeInteger(step.number) && step.number >= 1
          && requireString(step.name)
          && requireString(step.status, 40)
          && (step.conclusion === null || requireString(step.conclusion, 40)))) {
      throw new GitHubCiAuditError('invalid-response');
    }
    return {
      id: job.id,
      name: job.name,
      status: job.status,
      conclusion: job.conclusion,
      startedAt: typeof job.started_at === 'string' ? job.started_at : null,
      completedAt: typeof job.completed_at === 'string' ? job.completed_at : null,
      runnerId: job.runner_id,
      runnerName: job.runner_name,
      labels: job.labels,
      steps: job.steps.map(step => ({
        number: step.number,
        name: step.name,
        status: step.status,
        conclusion: step.conclusion
      }))
    };
  });
}

function classifyRun(run, jobs) {
  if (run.status !== 'completed') return 'in-progress';
  if (run.conclusion === 'success') return 'passed';
  if (run.conclusion === 'cancelled') return 'cancelled';
  if (run.conclusion === 'skipped') return 'skipped';
  if (run.conclusion === 'failure') {
    const failedJobs = jobs.filter(job => job.conclusion === 'failure');
    if (failedJobs.length > 0 && failedJobs.every(job =>
      job.steps.length === 0 && !(job.runnerId > 0) && job.runnerName === null
    )) return 'failed-before-steps';
    if (jobs.some(job => job.steps.length > 0)) return 'failed-after-steps';
    return 'failed-unknown';
  }
  return 'unknown';
}

function summarizeRepository(repository, status, extras = {}) {
  return {
    repository,
    status,
    run: null,
    jobs: [],
    runnerAssigned: false,
    stepsRecorded: 0,
    ...extras
  };
}

/**
 * Read the latest main-branch GitHub Actions run and its jobs for each
 * explicitly allowlisted Brightdesk repository. GET-only; never retries,
 * re-runs, edits, or changes workflow or runner settings.
 */
export function createGitHubActionsAuditClient({
  allowlistedRepositories,
  run,
  maxJobs = MAX_JOBS
} = {}) {
  const allowlist = validateAllowlist(allowlistedRepositories);
  if (typeof run !== 'function') throw new TypeError('run must be a GitHub CLI runner function.');
  if (!Number.isInteger(maxJobs) || maxJobs < 1 || maxJobs > MAX_JOBS) {
    throw new TypeError('maxJobs must be an integer between 1 and 100.');
  }

  async function request(repository, endpoint, query) {
    const name = repository.split('/')[1];
    const path = '/repos/' + SAFE_OWNER + '/' + name + endpoint;
    const args = ['api', '--method', 'GET', '--include', path];
    for (const [key, value] of Object.entries(query ?? {})) {
      args.push('-F', key + '=' + value);
    }
    let response;
    try {
      response = await run(args);
    } catch (error) {
      if (error?.kind === 'rate-limited') throw new GitHubCiAuditError('rate-limited', error.status ?? 403);
      const status = statusFromError(error);
      if (status !== null) throw errorForStatus(status, error?.headers);
      throw new GitHubCiAuditError('unavailable');
    }
    if (response && Number.isInteger(response.status) && response.status >= 400) {
      throw errorForStatus(response.status, response.headers);
    }
    const parsed = parseIncludedResponse(response?.stdout);
    if (parsed.status !== 200) throw errorForStatus(parsed.status, parsed.headers);
    return parsed.data;
  }

  async function inspectRepository(repository) {
    if (typeof repository !== 'string' || !allowlist.has(repository)) {
      throw new Error('Repository is outside the approved Brightdesk allowlist.');
    }

    const runPayload = await request(repository, '/actions/runs', { branch: 'main', per_page: 1, page: 1 });
    if (!isRecord(runPayload)
        || !Number.isSafeInteger(runPayload.total_count) || runPayload.total_count < 0
        || !Array.isArray(runPayload.workflow_runs)
        || runPayload.workflow_runs.length > 1
        || (runPayload.total_count === 0 && runPayload.workflow_runs.length !== 0)
        || (runPayload.total_count > 0 && runPayload.workflow_runs.length !== 1)) {
      throw new GitHubCiAuditError('invalid-response');
    }

    if (runPayload.workflow_runs.length === 0) {
      return summarizeRepository(repository, 'no-runs');
    }

    const latest = normalizeRun(runPayload.workflow_runs[0], repository);
    const jobPayload = await request(
      repository,
      '/actions/runs/' + latest.id + '/jobs',
      { per_page: maxJobs, page: 1 }
    );
    const jobs = normalizeJobs(jobPayload);
    const status = classifyRun(latest, jobs);
    const failedJobs = jobs.filter(job => job.conclusion === 'failure').length;
    return summarizeRepository(repository, status, {
      run: latest,
      jobs,
      runnerAssigned: jobs.some(job => job.runnerId > 0 && job.runnerName !== null),
      stepsRecorded: jobs.reduce((total, job) => total + job.steps.length, 0),
      failedJobs
    });
  }

  async function auditPortfolio() {
    const repositories = [];
    for (const repository of allowlist) {
      try {
        repositories.push(await inspectRepository(repository));
      } catch (error) {
        const kind = error instanceof GitHubCiAuditError ? error.kind : 'unavailable';
        const status = kind === 'rate-limited' ? 'rate-limited'
          : kind === 'not-found-or-inaccessible' || kind === 'forbidden' || kind === 'authentication-required' ? 'inaccessible'
            : kind === 'invalid-response' ? 'invalid-evidence' : 'unavailable';
        repositories.push(summarizeRepository(repository, status, { reason: kind }));
        if (kind === 'rate-limited') {
          for (const remaining of [...allowlist].slice(repositories.length)) {
            repositories.push(summarizeRepository(remaining, 'rate-limited', { reason: kind }));
          }
          break;
        }
      }
    }
    const incompleteStatuses = new Set(['rate-limited', 'inaccessible', 'invalid-evidence', 'unavailable']);
    const complete = repositories.length === allowlist.size
      && repositories.every(item => !incompleteStatuses.has(item.status));
    const counts = {};
    for (const item of repositories) counts[item.status] = (counts[item.status] ?? 0) + 1;
    return {
      complete,
      expectedCount: allowlist.size,
      checkedCount: repositories.filter(item => !incompleteStatuses.has(item.status)).length,
      summary: counts,
      repositories
    };
  }

  return Object.freeze({ inspectRepository, auditPortfolio });
}
