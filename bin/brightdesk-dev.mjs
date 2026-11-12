#!/usr/bin/env node
import { inspectProject } from '../src/doctor.mjs';
import { createBrightdeskGitHubReadOnlyClient } from '../src/brightdesk-github.mjs';
import { formatPullRequestQueue } from '../src/pull-request-queue-view.mjs';

function usage() {
  return [
    'Brightdesk Developer Tools',
    '',
    'Usage:',
    '  brightdesk-dev doctor [--root PATH] [--json]',
    '  brightdesk-dev prs [--json]',
    '  brightdesk-dev --help',
    '',
    'The doctor command is read-only and inspects local metadata only.',
    'The prs command requires the GitHub CLI to be installed and authenticated.',
    'It reads open PR metadata from the approved private Brightdesk repository allowlist.'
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
} else if (args[0] === 'prs') {
  const options = args.slice(1);
  const json = options.length === 1 && options[0] === '--json';
  if (options.length > 1 || (options.length === 1 && !json)) {
    console.error('The prs command accepts only --json.');
    console.error(usage());
    process.exitCode = 2;
  } else {
    try {
      const result = await createBrightdeskGitHubReadOnlyClient().listPortfolioOpenPullRequests();
      console.log(json ? JSON.stringify(result, null, 2) : formatPullRequestQueue(result));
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
