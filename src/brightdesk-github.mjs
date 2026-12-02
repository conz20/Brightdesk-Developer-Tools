import {
  getAllowedRepositoryNames
} from './repository-allowlist.mjs';
import {
  loadBrightdeskRepositoryAllowlist
} from './brightdesk-dashboard-history.mjs';
import { createGitHubReadOnlyClient } from './github-readonly.mjs';
import { createGitHubCliReadOnlyRequest } from './github-cli-request.mjs';
import { createGitHubReviewThreadReader } from './github-review-threads.mjs';
import { createGitHubReviewRestClient } from './github-review-rest.mjs';
import { createPullRequestEvidenceReader } from './pull-request-evidence.mjs';

/**
 * Return the validated repository names from the current checked-in allowlist.
 * The list is data-driven; no fixed repository count is embedded here.
 */
export function loadBrightdeskGitHubRepositoryNames() {
  const inventory = loadBrightdeskRepositoryAllowlist();
  return getAllowedRepositoryNames(inventory);
}

/**
 * Create the live read-only pull-request queue client for Brightdesk.
 * It uses the checked-in private repository allowlist and local gh CLI auth.
 * The client exposes only GET requests to the approved open-PR queue endpoint.
 */
export function createBrightdeskGitHubReadOnlyClient({
  run,
  maxPages
} = {}) {
  const allowlistedRepositories = loadBrightdeskGitHubRepositoryNames();
  const requestOptions = { allowlistedRepositories };
  if (run !== undefined) requestOptions.run = run;

  const request = createGitHubCliReadOnlyRequest(requestOptions);
  return createGitHubReadOnlyClient({
    allowlistedRepositories,
    request,
    ...(maxPages === undefined ? {} : { maxPages })
  });
}

/**
 * Create the live read-only issue queue client for Brightdesk.
 * It shares the current repository allowlist and fixed GET-only CLI transport;
 * issue titles and labels stay in the local operator session.
 */
export function createBrightdeskGitHubIssueReadOnlyClient({
  run,
  maxPages
} = {}) {
  const allowlistedRepositories = loadBrightdeskGitHubRepositoryNames();
  const requestOptions = { allowlistedRepositories };
  if (run !== undefined) requestOptions.run = run;

  const request = createGitHubCliReadOnlyRequest(requestOptions);
  return createGitHubReadOnlyClient({
    allowlistedRepositories,
    request,
    ...(maxPages === undefined ? {} : { maxPages })
  });
}

/**
 * Create the read-only GraphQL review-thread reader using the current
 * owner-approved repository inventory and the operator's authenticated gh CLI.
 * It retrieves only thread resolution flags, never comment text.
 */
export function createBrightdeskGitHubReviewThreadReader({ run, maxPages } = {}) {
  const allowlistedRepositories = loadBrightdeskGitHubRepositoryNames();
  const options = { allowlistedRepositories };
  if (run !== undefined) options.run = run;
  if (maxPages !== undefined) options.maxPages = maxPages;
  return createGitHubReviewThreadReader(options);
}

/**
 * Create the fixed-endpoint, read-only REST client for PR review evidence.
 * It uses only repositories in the checked-in owner-approved inventory.
 */
export function createBrightdeskGitHubReviewRestClient({ run, maxPages } = {}) {
  const allowlistedRepositories = loadBrightdeskGitHubRepositoryNames();
  const options = { allowlistedRepositories };
  if (run !== undefined) options.run = run;
  if (maxPages !== undefined) options.maxPages = maxPages;
  return createGitHubReviewRestClient(options);
}

/**
 * Create the evidence inspector from the allowlist-wired REST and thread readers.
 * Inject clients in tests; production defaults to the authenticated local gh CLI.
 */
export function createBrightdeskPullRequestEvidenceReader({
  restClient,
  reviewThreadReader,
  run
} = {}) {
  let resolvedRestClient = restClient;
  let resolvedThreadReader = reviewThreadReader;
  const options = run === undefined ? {} : { run };
  if (!resolvedRestClient) resolvedRestClient = createBrightdeskGitHubReviewRestClient(options);
  if (!resolvedThreadReader) resolvedThreadReader = createBrightdeskGitHubReviewThreadReader(options);
  return createPullRequestEvidenceReader({
    restClient: resolvedRestClient,
    reviewThreadReader: resolvedThreadReader
  });
}
