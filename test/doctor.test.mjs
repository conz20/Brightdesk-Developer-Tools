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
    engines: { node: '24.22.2' },
    scripts: { test: 'node --test' }
  }, null, 2));
  fs.writeFileSync(path.join(rootDir, 'package-lock.json'), JSON.stringify({ name: 'example-project', lockfileVersion: 3 }));
  mutate(rootDir);
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
  return rootDir;
}

test('doctor passes a valid npm project on the required Node runtime', t => {
  const rootDir = fixture(t);
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'darwin' });
  assert.equal(result.ok, true);
  assert.equal(result.runtime.required, '24.22.2');
  assert.equal(result.runtime.actual, 'v24.22.2');
  assert.equal(result.platform.name, 'macOS');
  assert.ok(result.checks.every(check => check.status !== 'fail'));
});

test('doctor reports an exact Node version mismatch', t => {
  const rootDir = fixture(t);
  const result = inspectProject({ rootDir, nodeVersion: 'v22.16.0', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'node-version' && check.status === 'fail'));
});

test('doctor reports missing repository and dependency metadata', t => {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brightdesk-doctor-empty-'));
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(rootDir, 'package.json'), JSON.stringify({ name: 'empty-project', engines: { node: '24.22.2' } }));
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'win32' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'readme' && check.status === 'fail'));
  assert.ok(result.checks.some(check => check.id === 'package-lock' && check.status === 'fail'));
});

test('doctor detects malformed package metadata', t => {
  const rootDir = fixture(t, root => fs.writeFileSync(path.join(root, 'package.json'), '{bad json'));
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'package-json' && check.status === 'fail'));
});

test('doctor detects conflicts between npm, pnpm and yarn lock files', t => {
  const rootDir = fixture(t, root => fs.writeFileSync(path.join(root, 'pnpm-lock.yaml'), 'lockfileVersion: 9\n'));
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'lockfile-conflict' && check.status === 'fail'));
});

test('doctor checks Rust toolchain pin and lockfile when Cargo is present', t => {
  const rootDir = fixture(t, root => {
    fs.writeFileSync(path.join(root, 'Cargo.toml'), '[package]\nname = "example"\nversion = "0.1.0"\n');
    fs.writeFileSync(path.join(root, 'rust-toolchain.toml'), '[toolchain]\nchannel = "1.99.1"\n');
    fs.writeFileSync(path.join(root, 'Cargo.lock'), 'version = 4\n');
  });
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'win32' });
  assert.equal(result.ok, true);
  assert.ok(result.checks.some(check => check.id === 'rust-toolchain' && check.status === 'pass'));
  assert.ok(result.checks.some(check => check.id === 'cargo-lock' && check.status === 'pass'));
});

test('doctor is read-only and reports unsupported operating systems', t => {
  const rootDir = fixture(t);
  const before = fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8');
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'freebsd' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'platform' && check.status === 'fail'));
  assert.equal(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'), before);
});


test('doctor rejects an older Node engine pin even when that older runtime is active', t => {
  const rootDir = fixture(t, root => {
    const packagePath = path.join(root, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    pkg.engines.node = '22.16.0';
    fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2));
  });
  const result = inspectProject({ rootDir, nodeVersion: 'v22.16.0', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'node-engine' && check.status === 'fail'));
  assert.ok(result.checks.some(check => check.id === 'node-version' && check.status === 'fail'));
});

test('doctor rejects mismatched Node version selector files', t => {
  const rootDir = fixture(t, root => {
    fs.writeFileSync(path.join(root, '.nvmrc'), '22.16.0\n');
    fs.writeFileSync(path.join(root, '.node-version'), '24.22.2\n');
  });
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'nvmrc' && check.status === 'fail'));
  assert.ok(result.checks.some(check => check.id === 'node-version-file' && check.status === 'pass'));
});

test('doctor requires exact approved Electron and builder versions in manifests and lockfiles', t => {
  const rootDir = fixture(t, root => {
    const packagePath = path.join(root, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    pkg.devDependencies = { electron: '45.2.1', 'electron-builder': '26.18.0' };
    fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2));
    const lockPath = path.join(root, 'package-lock.json');
    fs.writeFileSync(lockPath, JSON.stringify({
      name: 'example-project',
      lockfileVersion: 3,
      packages: {
        '': { devDependencies: { electron: '45.2.1', 'electron-builder': '26.18.0' } },
        'node_modules/electron': { version: '45.2.1' },
        'node_modules/electron-builder': { version: '26.18.0' }
      }
    }));
  });
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'linux' });
  assert.equal(result.ok, true);
  assert.ok(result.checks.some(check => check.id === 'electron-version' && check.status === 'pass'));
  assert.ok(result.checks.some(check => check.id === 'electron-builder-version' && check.status === 'pass'));
});

test('doctor rejects stale Electron dependency versions even when the lockfile agrees with them', t => {
  const rootDir = fixture(t, root => {
    const packagePath = path.join(root, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    pkg.devDependencies = { electron: '44.0.0', 'electron-builder': '25.0.0' };
    fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2));
    const lockPath = path.join(root, 'package-lock.json');
    fs.writeFileSync(lockPath, JSON.stringify({
      name: 'example-project',
      lockfileVersion: 3,
      packages: {
        '': { devDependencies: { electron: '44.0.0', 'electron-builder': '25.0.0' } },
        'node_modules/electron': { version: '44.0.0' },
        'node_modules/electron-builder': { version: '25.0.0' }
      }
    }));
  });
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'electron-version' && check.status === 'fail'));
  assert.ok(result.checks.some(check => check.id === 'electron-builder-version' && check.status === 'fail'));
});

test('doctor rejects a Rust toolchain other than the approved exact release', t => {
  const rootDir = fixture(t, root => {
    fs.writeFileSync(path.join(root, 'Cargo.toml'), '[package]\nname = "example"\nversion = "0.1.0"\n');
    fs.writeFileSync(path.join(root, 'rust-toolchain.toml'), '[toolchain]\nchannel = "1.88.0"\n');
    fs.writeFileSync(path.join(root, 'Cargo.lock'), 'version = 4\n');
  });
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'rust-toolchain' && check.status === 'fail'));
});

test('doctor requires every setup-node workflow to use the approved Node patch', t => {
  const rootDir = fixture(t, root => {
    fs.mkdirSync(path.join(root, '.github', 'workflows'), { recursive: true });
    fs.writeFileSync(path.join(root, '.github', 'workflows', 'ci.yml'), [
      'name: CI',
      'jobs:',
      '  test:',
      '    steps:',
      '      - uses: actions/setup-node@v4',
      '        with:',
      '          node-version: 22.16.0'
    ].join('\n'));
  });
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'ci-node-version' && check.status === 'fail'));
});


test('doctor rejects an Electron lockfile that does not match the approved manifest version', t => {
  const rootDir = fixture(t, root => {
    const packagePath = path.join(root, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    pkg.devDependencies = { electron: '45.2.1', 'electron-builder': '26.18.0' };
    fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2));
    fs.writeFileSync(path.join(root, 'package-lock.json'), JSON.stringify({
      name: 'example-project',
      lockfileVersion: 3,
      packages: {
        '': { devDependencies: { electron: '45.2.1', 'electron-builder': '26.18.0' } },
        'node_modules/electron': { version: '44.0.0' },
        'node_modules/electron-builder': { version: '26.18.0' }
      }
    }));
  });
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'linux' });
  assert.equal(result.ok, false);
  assert.ok(result.checks.some(check => check.id === 'electron-version' && check.status === 'pass'));
  assert.ok(result.checks.some(check => check.id === 'electron-lock-version' && check.status === 'fail'));
});

test('doctor accepts a workflow that pins setup-node to the approved exact patch', t => {
  const rootDir = fixture(t, root => {
    fs.mkdirSync(path.join(root, '.github', 'workflows'), { recursive: true });
    fs.writeFileSync(path.join(root, '.github', 'workflows', 'ci.yml'), [
      'name: CI',
      'jobs:',
      '  test:',
      '    steps:',
      '      - uses: actions/setup-node@v4',
      '        with:',
      '          node-version: 24.22.2'
    ].join('\n'));
  });
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'linux' });
  assert.equal(result.ok, true);
  assert.ok(result.checks.some(check => check.id === 'ci-node-version' && check.status === 'pass'));
});


test('doctor finds a nested Rust workspace and its nearest approved toolchain pin', t => {
  const rootDir = fixture(t, root => {
    const rustDir = path.join(root, 'rust');
    fs.mkdirSync(rustDir, { recursive: true });
    fs.writeFileSync(path.join(rustDir, 'Cargo.toml'), '[workspace]\nmembers = []\n');
    fs.writeFileSync(path.join(rustDir, 'Cargo.lock'), 'version = 4\n');
    fs.writeFileSync(path.join(root, 'rust-toolchain.toml'), '[toolchain]\nchannel = "1.99.1"\n');
  });
  const result = inspectProject({ rootDir, nodeVersion: 'v24.22.2', platform: 'darwin' });
  assert.equal(result.ok, true);
  assert.ok(result.checks.some(check => check.id === 'cargo-lock' && check.status === 'pass'));
  assert.ok(result.checks.some(check => check.id === 'rust-toolchain' && check.status === 'pass'));
});
