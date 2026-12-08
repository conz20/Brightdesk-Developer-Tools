import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inspectProject } from '../src/doctor.mjs';

function fixture(t, mutate = root => root) {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-doctor-'));
  fs.writeFileSync(path.join(rootDir, 'README.md'), '# Example project\n');
  fs.writeFileSync(path.join(rootDir, 'package.json'), JSON.stringify({
    name: 'example-project',
    version: '0.1.0',
    engines: { node: '26.14.0' },
    scripts: { test: 'node --test' }
  }, null, 2));
  fs.writeFileSync(path.join(rootDir, 'package-lock.json'), JSON.stringify({ name: 'example-project', lockfileVersion: 3 }));
  mutate(rootDir);
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
  return rootDir;
}

test('doctor passes a valid npm project on the required Node runtime', t => {
  const rootDir = fixture(t);
  const result = inspectProject({ rootDir, nodeVersion: 'v26.14.0', platform: 'darwin' });
  assert.equal(result.ok, true);
  assert.equal(result.runtime.required, '26.14.0');
  assert.equal(result.runtime.actual, 'v26.14.0');
  assert.equal(result.platform.name, 'macOS');
  assert.ok(result.checks.every(check => check.status !== 'fail'));
});

test('doctor reports an exact Node version mismatch', t => {
  const rootDir = fixture(t);
  const result = inspectProject({ rootDir, nodeVersion: 'v24.23.0', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'node-version' && check.status === 'fail'));
});

test('doctor reports missing repository and dependency metadata', t => {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-doctor-empty-'));
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(rootDir, 'package.json'), JSON.stringify({ name: 'empty-project', engines: { node: '26.14.0' } }));
  const result = inspectProject({ rootDir, nodeVersion: 'v26.14.0', platform: 'win32' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'readme' && check.status === 'fail'));
  assert.ok(result.checks.some(check => check.id === 'package-lock' && check.status === 'fail'));
});

test('doctor detects malformed package metadata', t => {
  const rootDir = fixture(t, root => fs.writeFileSync(path.join(root, 'package.json'), '{bad json'));
  const result = inspectProject({ rootDir, nodeVersion: 'v26.14.0', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'package-json' && check.status === 'fail'));
});

test('doctor detects conflicts between npm, pnpm and yarn lock files', t => {
  const rootDir = fixture(t, root => fs.writeFileSync(path.join(root, 'pnpm-lock.yaml'), 'lockfileVersion: 9\n'));
  const result = inspectProject({ rootDir, nodeVersion: 'v26.14.0', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'lockfile-conflict' && check.status === 'fail'));
});

test('doctor checks Rust toolchain pin and lockfile when Cargo is present', t => {
  const rootDir = fixture(t, root => {
    fs.writeFileSync(path.join(root, 'Cargo.toml'), '[package]\nname = "example"\nversion = "0.1.0"\n');
    fs.writeFileSync(path.join(root, 'rust-toolchain.toml'), '[toolchain]\nchannel = "1.100.1"\n');
    fs.writeFileSync(path.join(root, 'Cargo.lock'), 'version = 4\n');
  });
  const result = inspectProject({ rootDir, nodeVersion: 'v26.14.0', platform: 'win32' });
  assert.equal(result.ok, true);
  assert.ok(result.checks.some(check => check.id === 'rust-toolchain' && check.status === 'pass'));
  assert.ok(result.checks.some(check => check.id === 'cargo-lock' && check.status === 'pass'));
});

test('doctor is read-only and reports unsupported operating systems', t => {
  const rootDir = fixture(t);
  const before = fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8');
  const result = inspectProject({ rootDir, nodeVersion: 'v26.14.0', platform: 'freebsd' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'platform' && check.status === 'fail'));
  assert.equal(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'), before);
});
