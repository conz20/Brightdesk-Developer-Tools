const OWNER = 'conz20';
const LANGUAGE_NAME = /^[A-Za-z0-9_+.#-]{1,80}$/;

function validateAllowlist(repositories) {
  if (!Array.isArray(repositories) || repositories.length === 0) {
    throw new TypeError('An approved repository allowlist is required.');
  }
  const seen = new Set();
  for (const fullName of repositories) {
    if (typeof fullName !== 'string') throw new TypeError('The repository allowlist contains an invalid entry.');
    const [owner, name, ...extra] = fullName.split('/');
    if (extra.length || owner !== OWNER || !/^[A-Za-z0-9_.-]+$/.test(name || '')
        || name === '.' || name === '..') {
      throw new TypeError('Every repository must use the approved owner conz20.');
    }
    if (seen.has(fullName)) throw new TypeError('The repository allowlist contains a duplicate entry.');
    seen.add(fullName);
  }
  return [...seen];
}

function parseResponse(stdout) {
  if (typeof stdout !== 'string' || stdout.length === 0) throw new Error('empty-response');
  const separator = stdout.search(/\r?\n\r?\n/);
  if (separator < 0) throw new Error('invalid-http-response');
  const lines = stdout.slice(0, separator).split(/\r?\n/);
  const status = Number(lines.shift()?.match(/^HTTP\/\S+\s+(\d{3})(?:\s|$)/i)?.[1]);
  if (!Number.isInteger(status)) throw new Error('invalid-http-status');
  let data;
  try {
    data = JSON.parse(stdout.slice(separator).replace(/^\r?\n\r?\n/, ''));
  } catch {
    throw new Error('invalid-json-response');
  }
  return { status, data };
}

function normalizeLanguageMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid-language-map');
  const languages = [];
  for (const [name, bytes] of Object.entries(value)) {
    if (!LANGUAGE_NAME.test(name) || !Number.isSafeInteger(bytes) || bytes < 0) {
      throw new Error('invalid-language-entry');
    }
    languages.push({ name, bytes });
  }
  return languages.sort((a, b) => a.name.localeCompare(b.name));
}

async function mapLimit(items, limit, task) {
  const output = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      output[index] = await task(items[index]);
    }
  }));
  return output;
}

function roundPercentage(bytes, total) {
  return total === 0 ? 0 : Math.round((bytes / total) * 10000) / 100;
}

function aggregate(repositories) {
  const totals = new Map();
  let totalBytes = 0;
  for (const repository of repositories) {
    if (repository.status !== 'checked') continue;
    for (const entry of repository.languages) {
      const current = totals.get(entry.name) ?? { name: entry.name, bytes: 0, repositories: [] };
      current.bytes += entry.bytes;
      if (!current.repositories.includes(repository.repository)) current.repositories.push(repository.repository);
      totals.set(entry.name, current);
      totalBytes += entry.bytes;
      if (!Number.isSafeInteger(current.bytes) || !Number.isSafeInteger(totalBytes)) {
        throw new Error('language-byte-total-overflow');
      }
    }
  }
  return [...totals.values()]
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name))
    .map(item => ({
      name: item.name,
      bytes: item.bytes,
      percentage: roundPercentage(item.bytes, totalBytes),
      repositoryCount: item.repositories.length,
      repositories: item.repositories.sort()
    }));
}

function freezeReport(value) {
  return Object.freeze({
    ...value,
    repositories: value.repositories.map(item => Object.freeze({
      ...item,
      languages: item.languages === null ? null : item.languages.map(language => Object.freeze({ ...language }))
    })),
    languages: value.languages.map(item => Object.freeze({
      ...item,
      repositories: [...item.repositories]
    }))
  });
}

/**
 * Read GitHub's language statistics endpoint for each explicitly allowlisted
 * Brightdesk repository. This is a GET-only metadata inventory; it does not
 * clone source, download blobs, execute code or modify repositories.
 *
 * The language totals are GitHub's Linguist classification byte counts.
 * They are not source-file counts and do not certify that code is used.
 */
export function createGitHubLanguageAuditClient({
  allowlistedRepositories,
  repositoryRoles = {},
  run,
  concurrency = 4,
  now = () => new Date()
} = {}) {
  const repositories = validateAllowlist(allowlistedRepositories);
  if (typeof run !== 'function') throw new TypeError('A GitHub CLI runner is required.');
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) {
    throw new TypeError('concurrency must be between 1 and 8.');
  }

  async function inspect(repository) {
    const role = repositoryRoles[repository] ?? 'unknown';
    try {
      const endpoint = '/repos/' + repository + '/languages';
      const response = await run(['api', '--include', endpoint]);
      if (response && Number.isInteger(response.status) && response.status >= 400) {
        return {
          repository, role, status: 'unavailable', languages: null,
          totalBytes: null, error: 'http-' + response.status
        };
      }
      const parsed = parseResponse(response?.stdout);
      if (parsed.status !== 200) {
        return {
          repository, role, status: 'unavailable', languages: null,
          totalBytes: null, error: parsed.status === 403 ? 'forbidden-or-rate-limited' : 'http-' + parsed.status
        };
      }
      const languages = normalizeLanguageMap(parsed.data);
      const totalBytes = languages.reduce((sum, item) => {
        const next = sum + item.bytes;
        if (!Number.isSafeInteger(next)) throw new Error('language-byte-total-overflow');
        return next;
      }, 0);
      return { repository, role, status: 'checked', languages, totalBytes, error: null };
    } catch (error) {
      const allowedErrors = new Set([
        'empty-response','invalid-http-response','invalid-http-status','invalid-json-response',
        'invalid-language-map','invalid-language-entry','language-byte-total-overflow'
      ]);
      const kind = allowedErrors.has(error?.message) ? error.message : 'request-failed';
      return {
        repository, role, status: 'unavailable', languages: null,
        totalBytes: null, error: kind
      };
    }
  }

  async function auditPortfolio() {
    const results = await mapLimit(repositories, concurrency, inspect);
    const languages = aggregate(results);
    const repositoriesChecked = results.filter(item => item.status === 'checked').length;
    const repositoriesUnavailable = results.length - repositoriesChecked;
    const totalBytes = results.reduce((sum, item) => sum + (item.totalBytes ?? 0), 0);
    return freezeReport({
      schemaVersion: 1,
      generatedAt: now().toISOString(),
      owner: OWNER,
      source: 'GitHub Linguist language statistics',
      complete: repositoriesUnavailable === 0,
      summary: {
        repositoriesExpected: repositories.length,
        repositoriesChecked,
        repositoriesUnavailable,
        languagesDetected: languages.length,
        totalBytes
      },
      repositories: results,
      languages
    });
  }

  return Object.freeze({ auditPortfolio });
}

export function formatGitHubLanguageAuditMarkdown(report) {
  const lines = [
    '# Brightdesk source-language inventory',
    '',
    '- Generated: ' + report.generatedAt,
    '- Source: ' + report.source,
    '- Repositories checked: ' + report.summary.repositoriesChecked + '/' + report.summary.repositoriesExpected,
    '- Complete: ' + (report.complete ? 'yes' : 'no'),
    '- Total classified bytes: ' + report.summary.totalBytes,
    '',
    '## Portfolio language totals',
    '',
    '| Language | Bytes | Share | Repositories |',
    '|---|---:|---:|---:|'
  ];
  for (const item of report.languages) {
    lines.push('| ' + item.name + ' | ' + item.bytes + ' | ' + item.percentage.toFixed(2) + '% | ' + item.repositoryCount + ' |');
  }
  lines.push('', '## Repository coverage', '', '| Repository | Role | Languages | Classified bytes | Status |', '|---|---|---:|---:|---|');
  for (const item of report.repositories) {
    lines.push('| ' + item.repository + ' | ' + item.role + ' | '
      + (item.languages?.length ?? 'unavailable') + ' | '
      + (item.totalBytes ?? 'unavailable') + ' | ' + item.status + ' |');
  }
  lines.push('', 'This report uses GitHub language statistics. It reports the byte counts GitHub classifies for each language; it does not count source files, analyse imports, inspect generated content or prove that a language is a runtime dependency. Inaccessible repositories are shown as unavailable, never as empty.');
  return lines.join('\n') + '\n';
}
