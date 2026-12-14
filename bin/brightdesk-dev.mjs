#!/usr/bin/env node
import fs from 'node:fs';
import { inspectProject } from '../src/doctor.mjs';
import { createBrightdeskGitHubReadOnlyClient, createBrightdeskGitHubIssueReadOnlyClient, createBrightdeskPullRequestEvidenceReader } from '../src/brightdesk-github.mjs';
import { formatPullRequestQueue } from '../src/pull-request-queue-view.mjs';
import { createBrightdeskDashboardHistoryStore, loadBrightdeskRepositoryAllowlist } from '../src/brightdesk-dashboard-history.mjs';
import { createGitHubPackageAuditClient, formatPackageAuditMarkdown } from '../src/github-package-audit.mjs';
import { createGitHubToolchainAuditClient, formatGitHubToolchainAuditMarkdown } from '../src/github-toolchain-audit.mjs';
import { refreshDashboardHistory } from '../src/dashboard-refresh.mjs';
import { loadDashboardHistoryView } from '../src/dashboard-history-view.mjs';
import { runGitHubCli } from '../src/github-cli-request.mjs';
import { createGitHubRateLimitAwareRunner } from '../src/github-rate-limit.mjs';
import { createDashboardCache } from '../src/dashboard-cache.mjs';
import { loadBrightdeskGitHubRepositoryNames } from '../src/brightdesk-github.mjs';
import { checkGitHubCliAccess } from '../src/github-auth-smoke.mjs';
import { rankPortfolioPullRequests, formatPullRequestPriorityReport } from '../src/pull-request-priority.mjs';
import { renderPullRequestDashboard } from '../src/pull-request-dashboard.mjs';
import { rankGitHubIssues, findPotentialDuplicateIssues } from '../src/issue-triage.mjs';
import { formatGitHubIssueQueue, formatGitHubIssuePriorityReport, formatPotentialDuplicateIssues } from '../src/issue-queue-view.mjs';
import { checkBrightdeskPortfolio } from '../src/portfolio-integrity.mjs';
import { launchEguiDeveloperTools } from '../src/egui-launch.mjs';

function usage() {
  return [
    'Brightdesk Developer Tools',
    '',
    'Usage:',
    '  brightdesk-dev doctor [--root PATH] [--json]',
    '  brightdesk-dev gui [--release]',
    '  brightdesk-dev prs [--json] [--cache]',
    '  brightdesk-dev prs [--json] --cached',
    '  brightdesk-dev prs [--json] --clear-cache',
    '  brightdesk-dev prs [--json] [--history] [--refresh-history]',
    '  brightdesk-dev prs [--json] --rank',
    '  brightdesk-dev prs --dashboard > brightdesk-pr-dashboard.html',
    '  brightdesk-dev packages [--json] [--markdown]',
    '  brightdesk-dev toolchains [--json] [--markdown]',
    '  brightdesk-dev issues [--json] [--rank | --duplicates]',
    '  brightdesk-dev auth-check [--json]',
    '  brightdesk-dev portfolio-check [--json]',
    '  brightdesk-dev --help',
    '',
    'The doctor command is read-only and inspects local metadata only.',
    'The gui command launches the native egui interface and connects its panels to existing CLI commands.',
    'Use --release with gui to build an optimised native application.',
    'The packages command reads dependency manifests and lockfiles on main for the approved Brightdesk repositories. It uses GitHub API GET requests only.',
    'The toolchains command checks stable runtime and compiler pins on main across the approved repository allowlist. It uses GitHub API GET requests only and never runs repository code.',
    'The prs and issues commands require the GitHub CLI to be installed and authenticated.',
    'The issues command reads open issue metadata from the approved repository allowlist using GET requests only. Use --rank for deterministic priorities or --duplicates for human-review suggestions.',
    'Use auth-check to verify the signed-in GitHub identity and read access to every approved repository. It performs GET requests only and never displays credentials.',
    'Use portfolio-check to compare the live Brightdesk repository inventory, visibility and main branches with the current approved inventory. It is read-only.',
    'It reads open PR metadata from the approved private Brightdesk repository allowlist.',
    'Use --history to read saved snapshots from private GitHub storage.',
    'Use --refresh-history to inspect current PR evidence and save minimal history records to private GitHub storage.',
    'Use --rank to inspect current PR evidence and produce a deterministic, read-only human review priority list. It never merges or changes PRs.',
    'Use --dashboard to print a self-contained local HTML review dashboard. Redirect the output to save it; it makes no remote browser requests.',
    'Use --cache to save a complete minimal queue locally, --cached to read it offline, and --clear-cache to remove it.'
  ].join('\n');
}

function parseArgs(args) {
  const result = { rootDir: process.cwd(), json: false, help: false };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--help' || arg === '-h') result.help = true;
    else if (arg === '--json') result.json = true;
    else if (arg === '--root') {
      const next = args[index + 1];
      if (!next || next.startsWith('--')) throw new Error('--root requires a directory path.');
      result.rootDir = next;
      index += 1;
    } else {
      throw new Error('Unknown option: ' + arg);
    }
  }
  return result;
}

function renderText(report) {
  const lines = [
    'Brightdesk project doctor',
    'Project: ' + report.root,
    'Platform: ' + (report.platform.name || report.platform.id),
    'Node.js: ' + report.runtime.actual + (report.runtime.required ? ' (requires ' + report.runtime.required + ')' : ''),
    ''
  ];
  for (const check of report.checks) {
    lines.push(check.status.toUpperCase().padEnd(5) + ' ' + check.label + ': ' + check.message);
  }
  lines.push('', report.ok ? 'Result: checks completed with no failures.' : 'Result: one or more checks failed.');
  return lines.join('\n');
}

const args = process.argv.slice(2);
if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
  console.log(usage());
} else if (args[0] === 'gui') {
  const options = args.slice(1);
  const valid = options.every(option => option === '--release' || option === '--help')
    && new Set(options).size === options.length
    && !(options.includes('--release') && options.includes('--help'));
  if (!valid) {
    console.error('Use gui with only the optional --release flag.');
    console.error(usage());
    process.exitCode = 2;
  } else if (options.includes('--help')) {
    console.log('Usage: brightdesk-dev gui [--release]');
    console.log('Launch the native egui interface connected to the existing Brightdesk Developer Tools CLI.');
  } else {
    try {
      const exitCode = await launchEguiDeveloperTools({
        release: options.includes('--release')
      });
      if (exitCode !== 0) process.exitCode = exitCode;
    } catch (error) {
      console.error('Could not launch the native Developer Tools window. Check that Rust 1.100.1 and Cargo are installed.');
      console.error(error.message);
      process.exitCode = 1;
    }
  }
} else if (args[0] === 'packages') {
  const options = args.slice(1);
  const allowed = new Set(['--json', '--markdown']);
  const valid = options.every(option => allowed.has(option))
    && new Set(options).size === options.length;
  const json = options.includes('--json');
  if (!valid || (json && options.includes('--markdown'))) {
    console.error('Use packages with either --json or --markdown. The default output is readable Markdown.');
    console.error(usage());
    process.exitCode = 2;
  } else {
    try {
      const inventory = loadBrightdeskRepositoryAllowlist();
      const allowlistedRepositories = inventory.repositories.map(item => item.fullName);
      const repositoryRoles = Object.fromEntries(
        inventory.repositories.map(item => [item.fullName, item.role])
      );
      const githubRun = createGitHubRateLimitAwareRunner({ run: runGitHubCli });
      const report = await createGitHubPackageAuditClient({
        allowlistedRepositories,
        repositoryRoles,
        run: githubRun
      }).auditPortfolio();
      console.log(json ? JSON.stringify(report, null, 2) : formatPackageAuditMarkdown(report));
      if (!report.complete) process.exitCode = 1;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
} else if (args[0] === 'toolchains') {
  const options = args.slice(1);
  const allowed = new Set(['--json', '--markdown']);
  const valid = options.every(option => allowed.has(option))
    && new Set(options).size === options.length;
  const json = options.includes('--json');
  if (!valid || (json && options.includes('--markdown'))) {
    console.error('Use toolchains with either --json or --markdown. The default output is readable Markdown.');
    console.error(usage());
    process.exitCode = 2;
  } else {
    try {
      const inventory = loadBrightdeskRepositoryAllowlist();
      const allowlistedRepositories = inventory.repositories.map(item => item.fullName);
      const repositoryRoles = Object.fromEntries(
        inventory.repositories.map(item => [item.fullName, item.role])
      );
      const standards = JSON.parse(fs.readFileSync(
        new URL('../config/toolchain-standards.json', import.meta.url), 'utf8'
      ));
      const githubRun = createGitHubRateLimitAwareRunner({ run: runGitHubCli });
      const report = await createGitHubToolchainAuditClient({
        allowlistedRepositories,
        repositoryRoles,
        standards,
        run: githubRun
      }).auditPortfolio();
      console.log(json
        ? JSON.stringify(report, null, 2)
        : formatGitHubToolchainAuditMarkdown(report));
      if (!report.complete) process.exitCode = 1;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
} else if (args[0] === 'issues') {
  const options = args.slice(1);
  const allowed = new Set(['--json', '--rank', '--duplicates']);
  const valid = options.every(option => allowed.has(option))
    && new Set(options).size === options.length;
  const json = options.includes('--json');
  const rankMode = options.includes('--rank');
  const duplicateMode = options.includes('--duplicates');
  if (!valid || (rankMode && duplicateMode)) {
    console.error('Use issues with optional --json, --rank or --duplicates. Choose only one report mode.');
    console.error(usage());
    process.exitCode = 2;
  } else {
    try {
      const githubRun = createGitHubRateLimitAwareRunner({ run: runGitHubCli });
      const result = await createBrightdeskGitHubIssueReadOnlyClient({ run: githubRun }).listPortfolioOpenIssues();
      const unavailableRepositories = result.repositories
        .filter(item => item.complete === false)
        .map(item => ({ repository: item.repository, error: item.error }));
      if (rankMode) {
        const ranked = rankGitHubIssues(result.issues);
        const report = { complete: result.complete, unavailableRepositories, ranked };
        console.log(json ? JSON.stringify(report, null, 2) : formatGitHubIssuePriorityReport({
          complete: result.complete, ranked, repositories: result.repositories
        }));
      } else if (duplicateMode) {
        const candidates = findPotentialDuplicateIssues(result.issues);
        const report = { complete: result.complete, unavailableRepositories, candidates };
        console.log(json ? JSON.stringify(report, null, 2) : formatPotentialDuplicateIssues({
          complete: result.complete, candidates, repositories: result.repositories
        }));
      } else {
        console.log(json ? JSON.stringify(result, null, 2) : formatGitHubIssueQueue(result));
      }
      if (!result.complete) process.exitCode = 1;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
} else if (args[0] === 'prs') {
  const options = args.slice(1);
  const allowed = new Set([
    '--json', '--history', '--refresh-history', '--cache', '--cached', '--clear-cache', '--rank', '--dashboard'
  ]);
  const valid = options.every(option => allowed.has(option))
    && new Set(options).size === options.length;
  const json = options.includes('--json');
  const refreshHistory = options.includes('--refresh-history');
  const showHistory = options.includes('--history');
  const saveCache = options.includes('--cache');
  const showCached = options.includes('--cached');
  const clearCache = options.includes('--clear-cache');
  const rankMode = options.includes('--rank');
  const dashboardMode = options.includes('--dashboard');
  const historyModeCount = [refreshHistory, showHistory, rankMode, dashboardMode].filter(Boolean).length;
  const cacheModeCount = [saveCache, showCached, clearCache].filter(Boolean).length;
  if (!valid || (dashboardMode && json) || historyModeCount > 1 || cacheModeCount > 1
      || (historyModeCount > 0 && cacheModeCount > 0)) {
    console.error('Use one PR mode: live queue, --cache, --cached, --clear-cache, --history, --refresh-history or --rank. --json may be combined with any mode except --dashboard.');
    console.error(usage());
    process.exitCode = 2;
  } else {
    try {
      const githubRun = createGitHubRateLimitAwareRunner({ run: runGitHubCli });
      const localCache = () => createDashboardCache({
        allowlistedRepositories: loadBrightdeskGitHubRepositoryNames()
      });
      if (clearCache) {
        const result = await localCache().clearQueue();
        console.log(json
          ? JSON.stringify(result, null, 2)
          : result.cleared
            ? 'Local pull-request queue cache cleared.'
            : 'No local pull-request queue cache was present.');
      } else if (showCached) {
        const result = await localCache().loadQueue();
        if (result.state === 'missing') {
          console.error('No local PR cache exists. Run brightdesk-dev prs --cache while online.');
          process.exitCode = 1;
        } else if (result.state === 'invalid') {
          console.error('The local PR cache is invalid. Refresh it with --cache or remove it with --clear-cache.');
          process.exitCode = 1;
        } else {
          const metadata = {
            cacheStatus: result.state,
            savedAt: result.savedAt,
            ageMs: result.ageMs
          };
          console.log(json
            ? JSON.stringify({ localCache: metadata, queue: result.data }, null, 2)
            : [
              'Local cache: ' + result.state.toUpperCase()
                + (result.state === 'stale' ? ' — this is not current GitHub state.' : ''),
              'Saved: ' + result.savedAt,
              'Age: ' + Math.round(result.ageMs / 1000) + ' seconds',
              '',
              formatPullRequestQueue(result.data)
            ].join('\n'));
        }
      } else if (refreshHistory) {
        const evidenceReader = createBrightdeskPullRequestEvidenceReader({ run: githubRun });
        const result = await refreshDashboardHistory({
          queueClient: createBrightdeskGitHubReadOnlyClient({ run: githubRun }),
          inspectPullRequest: pullRequest => evidenceReader.inspect(pullRequest),
          historyStore: createBrightdeskDashboardHistoryStore({ run: githubRun })
        });
        const lines = [
          'Brightdesk GitHub pull-request history refresh',
          'Refresh complete: ' + (result.complete ? 'yes' : 'no'),
          'Pull requests inspected: ' + result.inspected,
          'History records written: ' + result.persisted,
          ''
        ];
        if (result.reason === 'rate-limited') {
          lines.push('GitHub rate limit reached.');
          if (Number.isSafeInteger(result.retryAt)) {
            lines.push('Retry after: ' + new Date(result.retryAt * 1000).toISOString());
          }
          lines.push('');
        }
        for (const item of result.items) {
          lines.push(item.repository + ' #' + item.pullRequestNumber + ' — ' + item.status);
          if (item.persisted) lines.push('  Saved: ' + (item.path ?? 'GitHub history'));
          else if (item.reason === 'rate-limited') {
            lines.push('  Paused by GitHub rate limit.');
            if (Number.isSafeInteger(item.retryAt)) lines.push('  Retry after: ' + new Date(item.retryAt * 1000).toISOString());
          } else if (item.reason) lines.push('  Not saved: ' + item.reason);
        }
        console.log(json ? JSON.stringify(result, null, 2) : lines.join('\n'));
        if (!result.complete) process.exitCode = 1;
      } else if (rankMode || dashboardMode) {
        const evidenceReader = createBrightdeskPullRequestEvidenceReader({ run: githubRun });
        const result = await rankPortfolioPullRequests({
          queueClient: createBrightdeskGitHubReadOnlyClient({ run: githubRun }),
          inspectPullRequest: pullRequest => evidenceReader.inspect(pullRequest)
        });
        console.log(dashboardMode ? renderPullRequestDashboard(result) : json ? JSON.stringify(result, null, 2) : formatPullRequestPriorityReport(result));
        if (!result.complete) process.exitCode = 1;
      } else if (showHistory) {
        const result = await loadDashboardHistoryView({
          queueClient: createBrightdeskGitHubReadOnlyClient({ run: githubRun }),
          historyStore: createBrightdeskDashboardHistoryStore({ run: githubRun })
        });
        const lines = [
          'Brightdesk saved pull-request history',
          'History read complete: ' + (result.complete ? 'yes' : 'no'),
          'PR histories checked: ' + result.checked,
          ''
        ];
        if (result.reason === 'rate-limited') {
          lines.push('GitHub rate limit reached.');
          if (Number.isSafeInteger(result.retryAt)) {
            lines.push('Retry after: ' + new Date(result.retryAt * 1000).toISOString());
          }
          lines.push('');
        }
        for (const item of result.items) {
          lines.push(item.repository + ' #' + item.pullRequestNumber);
          if (item.historyStatus === 'loaded') {
            lines.push('  Latest saved status: ' + item.latest.status);
            lines.push('  Observed: ' + item.latest.observedAt);
            lines.push('  Saved snapshots: ' + item.snapshotCount);
          } else if (item.historyStatus === 'not-recorded') {
            lines.push('  No saved history yet.');
          } else if (item.historyStatus === 'rate-limited') {
            lines.push('  Paused by GitHub rate limit.');
            if (Number.isSafeInteger(item.retryAt)) lines.push('  Retry after: ' + new Date(item.retryAt * 1000).toISOString());
          } else {
            lines.push('  Saved history unavailable.');
          }
          lines.push('');
        }
        console.log(json ? JSON.stringify(result, null, 2) : lines.join('\n'));
        if (!result.complete) process.exitCode = 1;
      } else {
        const result = await createBrightdeskGitHubReadOnlyClient({ run: githubRun }).listPortfolioOpenPullRequests();
        const cacheResult = saveCache ? await localCache().saveQueue(result) : null;
        if (json) {
          console.log(JSON.stringify(
            cacheResult ? { ...result, localCache: cacheResult } : result,
            null,
            2
          ));
        } else {
          const lines = [formatPullRequestQueue(result)];
          if (cacheResult) {
            lines.push('');
            lines.push(cacheResult.saved
              ? 'Local queue cache saved at ' + cacheResult.savedAt + '.'
              : 'Local queue cache not saved because the portfolio result was incomplete.');
          }
          console.log(lines.join('\n'));
        }
        if (!result.complete) process.exitCode = 1;
      }
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
} else if (args[0] === 'portfolio-check') {
  const options = args.slice(1);
  const valid = options.every(option => option === '--json')
    && new Set(options).size === options.length;
  if (!valid) {
    console.error('Use portfolio-check with only the optional --json flag.');
    console.error(usage());
    process.exitCode = 2;
  } else {
    try {
      const result = await checkBrightdeskPortfolio({
        inventory: loadBrightdeskRepositoryAllowlist(),
        run: runGitHubCli
      });
      if (options.includes('--json')) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        const lines = [
          'Brightdesk live portfolio integrity check',
          'Identity: ' + (result.identity ?? 'not verified'),
          'Status: ' + result.status,
          'Approved repositories: ' + result.expectedCount,
          'Connected repositories: ' + result.connectedCount,
          ''
        ];
        for (const item of result.repositories) {
          lines.push(item.repository + ' — ' + item.status);
        }
        if (result.issues.length) {
          lines.push('', 'Portfolio differences:');
          for (const item of result.issues) {
            lines.push('- ' + item.type + (item.repository ? ': ' + item.repository : ''));
          }
        }
        if (result.message) lines.push('', result.message);
        console.log(lines.join('\n'));
      }
      if (!result.complete) process.exitCode = 1;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
} else if (args[0] === 'auth-check') {
  const options = args.slice(1);
  const valid = options.every(option => option === '--json')
    && new Set(options).size === options.length;
  if (!valid) {
    console.error('Use auth-check with only the optional --json flag.');
    console.error(usage());
    process.exitCode = 2;
  } else {
    try {
      const result = await checkGitHubCliAccess({
        allowlistedRepositories: loadBrightdeskGitHubRepositoryNames()
      });
      if (options.includes('--json')) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        const lines = [
          'Brightdesk GitHub CLI access check',
          'Identity: ' + (result.identity ?? 'not verified'),
          'Status: ' + result.status,
          'Readable repositories: ' + result.readableCount,
          'Inaccessible or failed: ' + result.inaccessibleCount,
          ''
        ];
        for (const item of result.repositories) {
          lines.push(item.repository + ' — ' + item.status);
        }
        if (result.retryAt) lines.push('', 'Retry after: ' + new Date(result.retryAt * 1000).toISOString());
        console.log(lines.join('\n'));
      }
      if (!result.complete) process.exitCode = 1;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
} else if (args[0] !== 'doctor') {
  console.error('Unknown command: ' + args[0]);
  console.error(usage());
  process.exitCode = 2;
} else {
  try {
    const options = parseArgs(args.slice(1));
    if (options.help) {
      console.log(usage());
    } else {
      const report = inspectProject({ rootDir: options.rootDir });
      console.log(options.json ? JSON.stringify(report, null, 2) : renderText(report));
      if (!report.ok) process.exitCode = 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
