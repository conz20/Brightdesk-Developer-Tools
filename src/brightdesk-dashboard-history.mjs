import { readFileSync } from 'node:fs';
import {
  getAllowedRepositoryNames,
  parseRepositoryAllowlist
} from './repository-allowlist.mjs';
import { createGitHubDashboardHistoryStore } from './dashboard-history.mjs';
import { createGitHubContentsAdapter } from './github-contents-adapter.mjs';

const INVENTORY_URL = new URL('../config/repository-allowlist.json', import.meta.url);

/**
 * Load and validate the checked-in owner-approved Brightdesk repository inventory.
 * A caller may inspect the returned normalized object, but must not expand it
 * implicitly with GitHub search results or repositories outside the file.
 */
export function loadBrightdeskRepositoryAllowlist() {
  const source = readFileSync(INVENTORY_URL, 'utf8');
  return parseRepositoryAllowlist(source);
}

/**
 * Create the ready-to-use GitHub-backed dashboard history store.
 *
 * The only remote write target is the private Brightdesk-Developer-Tools
 * repository, dashboard-history branch and allowlisted history-file path.
 * The GitHub CLI must already be installed and authenticated by the operator.
 * Inject run(args) in tests; production uses the restricted no-shell CLI adapter.
 */
export function createBrightdeskDashboardHistoryStore({
  run,
  historyLimit
} = {}) {
  const inventory = loadBrightdeskRepositoryAllowlist();
  const allowlistedRepositories = getAllowedRepositoryNames(inventory);
  const adapterOptions = { allowlistedRepositories };
  if (run !== undefined) adapterOptions.run = run;

  const githubContents = createGitHubContentsAdapter(adapterOptions);
  return createGitHubDashboardHistoryStore({
    allowlistedRepositories,
    ...githubContents,
    ...(historyLimit === undefined ? {} : { historyLimit })
  });
}
