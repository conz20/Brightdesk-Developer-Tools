const DEFAULT_BACKOFF_MS = 60_000;

function readHeader(headers, name) {
  if (!headers || typeof headers !== 'object') return null;
  const key = Object.keys(headers).find(candidate => candidate.toLowerCase() === name.toLowerCase());
  return key ? String(headers[key]) : null;
}

function inspectRateLimit(value) {
  const headers = value?.headers ?? {};
  const raw = [
    typeof value?.stdout === 'string' ? value.stdout : '',
    typeof value?.stderr === 'string' ? value.stderr : '',
    typeof value?.message === 'string' ? value.message : ''
  ].join('\n');
  const status = Number.isInteger(value?.status)
    ? value.status
    : Number(raw.match(/^HTTP\/\S+\s+(\d{3})/im)?.[1] ?? NaN);
  const hasHttpEnvelope = /^HTTP\/\S+\s+\d{3}/i.test(raw);
  const separator = hasHttpEnvelope ? raw.search(/\r?\n\r?\n/) : -1;
  const body = separator >= 0 ? raw.slice(separator).replace(/^\r?\n\r?\n/, '') : raw;
  let payload = null;
  try {
    payload = JSON.parse(body);
  } catch {
    payload = null;
  }
  const graphRateLimit = payload?.data?.rateLimit ?? payload?.rateLimit ?? null;
  const remaining = readHeader(headers, 'x-ratelimit-remaining')
    ?? raw.match(/x-ratelimit-remaining\s*:\s*(\d+)/i)?.[1]
    ?? (Number.isInteger(graphRateLimit?.remaining) ? String(graphRateLimit.remaining) : null);
  const resetAtDate = typeof graphRateLimit?.resetAt === 'string'
    ? Date.parse(graphRateLimit.resetAt)
    : NaN;
  const reset = readHeader(headers, 'x-ratelimit-reset')
    ?? raw.match(/x-ratelimit-reset\s*:\s*(\d+)/i)?.[1]
    ?? (Number.isFinite(resetAtDate) ? String(Math.ceil(resetAtDate / 1000)) : null);
  const retryAfter = readHeader(headers, 'retry-after')
    ?? raw.match(/retry-after\s*:\s*(\d+)/i)?.[1]
    ?? null;
  const rateLimitMessage = /rate.?limit|secondary rate limit/i.test(raw);
  const graphQLErrorIsRateLimited = Array.isArray(payload?.errors)
    && payload.errors.some(error => /rate.?limit|abuse detection/i.test(String(error?.type ?? '') + ' ' + String(error?.message ?? '')));
  const limited = status === 429
    || (status === 403 && (remaining === '0' || rateLimitMessage))
    || remaining === '0'
    || graphQLErrorIsRateLimited;

  return { limited, reset, retryAfter, status };
}

function rateLimitError(retryAt) {
  const error = new Error('GitHub API rate limit reached; further requests are paused until the retry time.');
  error.name = 'GitHubRateLimitError';
  error.kind = 'rate-limited';
  error.status = 403;
  error.retryAt = retryAt;
  return error;
}

/**
 * Wrap a GitHub CLI runner with a shared in-process rate-limit circuit breaker.
 *
 * A primary/secondary rate-limit response records GitHub's reset/retry time.
 * All subsequent REST, GraphQL and Contents calls using the same wrapped
 * runner are rejected locally until that time, without another network call.
 * Credentials and raw error text are never stored or included in the error.
 */
export function createGitHubRateLimitAwareRunner({
  run,
  now = () => Date.now(),
  defaultBackoffMs = DEFAULT_BACKOFF_MS
} = {}) {
  if (typeof run !== 'function') throw new TypeError('run must be a function.');
  if (typeof now !== 'function') throw new TypeError('now must be a function.');
  if (!Number.isSafeInteger(defaultBackoffMs) || defaultBackoffMs < 1) {
    throw new TypeError('defaultBackoffMs must be a positive integer.');
  }

  let blockedUntil = 0;

  function currentTime() {
    const value = now();
    if (!Number.isFinite(value) || value < 0) {
      throw new TypeError('now must return a finite non-negative timestamp in milliseconds.');
    }
    return value;
  }

  function recordLimit(info, timestamp) {
    const resetSeconds = info.reset && /^\d+$/.test(info.reset) ? Number(info.reset) : null;
    const retrySeconds = info.retryAfter && /^\d+$/.test(info.retryAfter)
      ? Math.ceil(timestamp / 1000) + Number(info.retryAfter)
      : null;
    const fallbackSeconds = Math.ceil((timestamp + defaultBackoffMs) / 1000);
    const retryAt = resetSeconds && resetSeconds > Math.floor(timestamp / 1000)
      ? resetSeconds
      : retrySeconds && retrySeconds > Math.floor(timestamp / 1000)
        ? retrySeconds
        : fallbackSeconds;
    blockedUntil = Math.max(blockedUntil, retryAt * 1000);
    return Math.ceil(blockedUntil / 1000);
  }

  return async function runWithRateLimitGuard(args) {
    const timestamp = currentTime();
    if (timestamp < blockedUntil) {
      throw rateLimitError(Math.ceil(blockedUntil / 1000));
    }

    try {
      const result = await run(args);
      const info = inspectRateLimit(result);
      if (info.limited) recordLimit(info, timestamp);
      return result;
    } catch (error) {
      const info = inspectRateLimit(error);
      if (info.limited) {
        throw rateLimitError(recordLimit(info, timestamp));
      }
      throw error;
    }
  };
}
