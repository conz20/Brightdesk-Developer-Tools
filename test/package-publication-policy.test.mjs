import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workflow = fs.readFileSync(
  path.join(root, '.github/workflows/publish-github-package.yml'),
  'utf8'
);
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

test('GitHub Packages publication requires an owner-published stable release', () => {
  assert.match(workflow, /types:\s*\[published\]/);
  assert.match(
    workflow,
    /if:\s*github\.actor\s*==\s*github\.repository_owner\s*&&\s*startsWith\(github\.event\.release\.tag_name,\s*'v'\)\s*&&\s*!github\.event\.release\.prerelease/
  );
  assert.match(workflow, /expected_tag="v\$\{package_version\}"/);
});

test('package permissions are least-privilege and scoped to the publish job', () => {
  assert.match(workflow, /permissions:\s*\{\s*\}/);
  assert.match(workflow, /jobs:\s*\n\s+publish:/);
  assert.match(workflow, /publish:[\s\S]*?permissions:\s*\n\s+contents:\s*read\s+packages:\s*write/);
});

test('package contents are inspected before the publish action', () => {
  const inspect = workflow.indexOf('npm pack --dry-run');
  const publish = workflow.indexOf('run: npm publish');
  assert.ok(inspect >= 0, 'package dry-run inspection is required');
  assert.ok(publish > inspect, 'package inspection must happen before publishing');
  assert.equal(packageJson.publishConfig?.registry, 'https://npm.pkg.github.com');
});

test('publish workflow uses the repository-scoped GitHub token', () => {
  assert.match(workflow, /NODE_AUTH_TOKEN:\s*\$\{\{\s*secrets\.GITHUB_TOKEN\s*\}\}/);
  assert.doesNotMatch(workflow, /PERSONAL_ACCESS_TOKEN|NPM_TOKEN/);
});
