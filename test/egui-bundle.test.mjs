import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  createEguiBundle,
  packageEguiBundleArchive,
  verifyEguiBundle
} from '../src/egui-bundle.mjs';

async function createFixture() {
  const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), 'brightdesk-egui-bundle-'));
  const repositoryRoot = path.join(temporaryRoot, 'repository');
  const appExecutable = path.join(temporaryRoot, 'native-app');
  await mkdir(path.join(repositoryRoot, 'bin'), { recursive: true });
  await mkdir(path.join(repositoryRoot, 'src'), { recursive: true });
  await mkdir(path.join(repositoryRoot, 'config'), { recursive: true });
  await mkdir(path.join(repositoryRoot, 'experiments', 'egui', 'target', 'release'), { recursive: true });
  await writeFile(path.join(repositoryRoot, 'bin', 'brightdesk-dev.mjs'), [
    'console.log(JSON.stringify({',
    '  tool: "brightdesk-dev",',
    '  ok: true,',
    '  root: process.cwd(),',
    '  runtime: { actual: process.version, required: process.version.replace(/^v/, "") },',
    '  checks: []',
    '}));',
    ''
  ].join('\n'));
  await writeFile(path.join(repositoryRoot, 'src', 'fixture.mjs'), 'export const fixture = true;\n');
  await writeFile(path.join(repositoryRoot, 'config', 'repository-allowlist.json'), '{"repositories":[]}\n');
  await writeFile(path.join(repositoryRoot, 'package.json'), JSON.stringify({
    name: 'brightdesk-developer-tools',
    version: '0.1.0',
    engines: { node: process.version.replace(/^v/, '') },
    license: 'MIT',
    scripts: { test: 'node --test' }
  }, null, 2));
  await writeFile(path.join(repositoryRoot, 'package-lock.json'), JSON.stringify({
    name: 'brightdesk-developer-tools',
    version: '0.1.0',
    lockfileVersion: 3,
    requires: true,
    packages: { '': { name: 'brightdesk-developer-tools', version: '0.1.0' } }
  }, null, 2));
  await writeFile(path.join(repositoryRoot, 'README.md'), '# Brightdesk Developer Tools\n');
  await writeFile(path.join(repositoryRoot, 'LICENSE'), 'MIT licence text fixture\n');
  await writeFile(path.join(repositoryRoot, 'LICENSING.md'), 'Third-party licence policy fixture\n');
  await writeFile(appExecutable, 'native app fixture\n');
  return { temporaryRoot, repositoryRoot, appExecutable };
}

test('bundle includes native app, Node runtime, CLI source and a working launcher layout', async t => {
  const fixture = await createFixture();
  t.after(() => rm(fixture.temporaryRoot, { recursive: true, force: true }));
  const outputDir = path.join(fixture.temporaryRoot, 'bundle');

  const created = await createEguiBundle({
    repositoryRoot: fixture.repositoryRoot,
    outputDir,
    appExecutable: fixture.appExecutable,
    nodeExecutable: process.execPath,
    platform: 'linux'
  });

  assert.equal(created.platform, 'linux');
  assert.equal(await readFile(path.join(outputDir, 'app', 'brightdesk-egui-experiment'), 'utf8'), 'native app fixture\n');
  assert.equal(await readFile(path.join(outputDir, 'src', 'fixture.mjs'), 'utf8'), 'export const fixture = true;\n');
  assert.equal(await readFile(path.join(outputDir, 'config', 'repository-allowlist.json'), 'utf8'), '{"repositories":[]}\n');
  assert.deepEqual(await readFile(path.join(outputDir, 'runtime', 'node')), await readFile(process.execPath));
  const launcher = await readFile(path.join(outputDir, 'launch-brightdesk-dev.sh'), 'utf8');
  assert.match(launcher, /BRIGHTDESK_DEV_NODE/);
  assert.match(launcher, /BRIGHTDESK_DEV_ENTRY/);
  assert.match(launcher, /BRIGHTDESK_DEV_ROOT/);
  assert.match(launcher, /brightdesk-egui-experiment/);
  assert.match(launcher, /exec /);
  assert.match(await readFile(path.join(outputDir, 'DISTRIBUTION_STATUS.txt'), 'utf8'), /NOT FOR DISTRIBUTION/);
  if (process.platform !== 'win32') {
    assert.equal((await stat(path.join(outputDir, 'launch-brightdesk-dev.sh'))).mode & 0o111, 0o111);
  }
});

test('bundle generates the Windows launcher and executable names', async t => {
  const fixture = await createFixture();
  t.after(() => rm(fixture.temporaryRoot, { recursive: true, force: true }));
  const outputDir = path.join(fixture.temporaryRoot, 'windows-bundle');

  await createEguiBundle({
    repositoryRoot: fixture.repositoryRoot,
    outputDir,
    appExecutable: fixture.appExecutable,
    nodeExecutable: process.execPath,
    platform: 'win32'
  });

  assert.deepEqual(await readFile(path.join(outputDir, 'runtime', 'node.exe')), await readFile(process.execPath));
  assert.equal(await readFile(path.join(outputDir, 'app', 'brightdesk-egui-experiment.exe'), 'utf8'), 'native app fixture\n');
  const launcher = await readFile(path.join(outputDir, 'launch-brightdesk-dev.cmd'), 'utf8');
  assert.match(launcher, /BRIGHTDESK_DEV_NODE/);
  assert.match(launcher, /BRIGHTDESK_DEV_ENTRY/);
  assert.match(launcher, /BRIGHTDESK_DEV_ROOT/);
  assert.match(launcher, /brightdesk-egui-experiment\.exe/);
  const hiddenLauncher = await readFile(path.join(outputDir, 'launch-brightdesk-dev.vbs'), 'utf8');
  assert.match(hiddenLauncher, /WScript\.Shell/);
  assert.match(hiddenLauncher, /BRIGHTDESK_DEV_NODE/);
  assert.match(hiddenLauncher, /BRIGHTDESK_DEV_ENTRY/);
  assert.match(hiddenLauncher, /BRIGHTDESK_DEV_ROOT/);
  assert.match(hiddenLauncher, /shell\.Run command, 0, False/);
});

test('macOS bundle is a Finder app with the runtime and CLI in Contents/Resources', async t => {
  const fixture = await createFixture();
  t.after(() => rm(fixture.temporaryRoot, { recursive: true, force: true }));
  const outputDir = path.join(fixture.temporaryRoot, 'Brightdesk Developer Tools.app');

  await createEguiBundle({
    repositoryRoot: fixture.repositoryRoot,
    outputDir,
    appExecutable: fixture.appExecutable,
    nodeExecutable: process.execPath,
    platform: 'darwin'
  });

  const contents = path.join(outputDir, 'Contents');
  const resources = path.join(contents, 'Resources');
  assert.deepEqual(
    await readFile(path.join(contents, 'MacOS', 'BrightdeskDeveloperTools')),
    await readFile(fixture.appExecutable)
  );
  assert.equal(
    await readFile(path.join(resources, 'runtime', 'node')).then(bytes => bytes.length),
    (await readFile(process.execPath)).length
  );
  assert.equal(
    await readFile(path.join(resources, 'bin', 'brightdesk-dev.mjs'), 'utf8'),
    await readFile(path.join(fixture.repositoryRoot, 'bin', 'brightdesk-dev.mjs'), 'utf8')
  );
  const plist = await readFile(path.join(contents, 'Info.plist'), 'utf8');
  assert.match(plist, /CFBundlePackageType/);
  assert.match(plist, /APPL/);
  assert.match(plist, /BrightdeskDeveloperTools/);
  assert.match(await readFile(path.join(resources, 'DISTRIBUTION_STATUS.txt'), 'utf8'), /NOT FOR DISTRIBUTION/);
});

test('bundle verifier runs the copied Node runtime and CLI in the bundle root', async t => {
  const fixture = await createFixture();
  t.after(() => rm(fixture.temporaryRoot, { recursive: true, force: true }));
  const outputDir = process.platform === 'darwin'
    ? path.join(fixture.temporaryRoot, 'Brightdesk Developer Tools.app')
    : path.join(fixture.temporaryRoot, 'verified-bundle');
  const layoutRoot = process.platform === 'darwin'
    ? path.join(outputDir, 'Contents', 'Resources')
    : outputDir;

  await createEguiBundle({
    repositoryRoot: fixture.repositoryRoot,
    outputDir,
    appExecutable: fixture.appExecutable,
    nodeExecutable: process.execPath,
    platform: process.platform
  });

  const result = await verifyEguiBundle(outputDir, { platform: process.platform });
  const manifest = JSON.parse(await readFile(path.join(layoutRoot, 'bundle-manifest.json'), 'utf8'));
  assert.equal(result.ok, true);
  assert.equal(result.nodeVersion, process.version);
  assert.equal(await realpath(result.cliRoot), await realpath(layoutRoot));
  assert.equal(result.architecture, process.arch);
  assert.equal(manifest.target.platform, process.platform);
  assert.equal(manifest.target.architecture, process.arch);
  assert.match(manifest.nativeExecutable.sha256, /^[a-f0-9]{64}$/);
  assert.match(manifest.nodeRuntime.sha256, /^[a-f0-9]{64}$/);
});

test('bundle refuses project dependencies that are not included in the runtime layout', async t => {
  const fixture = await createFixture();
  t.after(() => rm(fixture.temporaryRoot, { recursive: true, force: true }));
  const packageJsonPath = path.join(fixture.repositoryRoot, 'package.json');
  const packageJson = JSON.parse(await readFile(packageJsonPath, 'utf8'));
  packageJson.dependencies = { example: '1.0.0' };
  await writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2));

  await assert.rejects(
    createEguiBundle({
      repositoryRoot: fixture.repositoryRoot,
      outputDir: path.join(fixture.temporaryRoot, 'invalid-bundle'),
      appExecutable: fixture.appExecutable,
      nodeExecutable: process.execPath,
      platform: 'linux'
    }),
    /runtime dependencies are not bundled/
  );
});

test('bundle refuses an unknown target platform', async t => {
  const fixture = await createFixture();
  t.after(() => rm(fixture.temporaryRoot, { recursive: true, force: true }));

  await assert.rejects(
    createEguiBundle({
      repositoryRoot: fixture.repositoryRoot,
      outputDir: path.join(fixture.temporaryRoot, 'invalid-platform'),
      appExecutable: fixture.appExecutable,
      nodeExecutable: process.execPath,
      platform: 'plan9'
    }),
    /platform must be win32, darwin or linux/
  );
});

test('bundle archive extracts to a verified, runnable folder and records its hash', async t => {
  const fixture = await createFixture();
  t.after(() => rm(fixture.temporaryRoot, { recursive: true, force: true }));
  const outputDir = process.platform === 'darwin'
    ? path.join(fixture.temporaryRoot, 'Brightdesk Developer Tools.app')
    : path.join(fixture.temporaryRoot, 'archive-source');
  const layoutRoot = process.platform === 'darwin'
    ? path.join(outputDir, 'Contents', 'Resources')
    : outputDir;
  const archivePath = path.join(fixture.temporaryRoot, 'brightdesk-egui-test.tar.gz');

  await createEguiBundle({
    repositoryRoot: fixture.repositoryRoot,
    outputDir,
    appExecutable: fixture.appExecutable,
    nodeExecutable: process.execPath,
    platform: process.platform
  });

  const archived = await packageEguiBundleArchive(outputDir, archivePath, {
    platform: process.platform
  });
  const distributionStatus = await readFile(path.join(layoutRoot, 'DISTRIBUTION_STATUS.txt'), 'utf8');
  assert.match(distributionStatus, /bundle\/archive CLI smoke test does not launch the native GUI process/i);

  assert.equal(archived.ok, true);
  assert.equal(archived.platform, process.platform);
  assert.equal(archived.architecture, process.arch);
  assert.ok(archived.sizeBytes > 0);
  assert.match(archived.sha256, /^[a-f0-9]{64}$/);
  assert.equal((await stat(archivePath)).size, archived.sizeBytes);
  assert.equal(archived.smokeTest.ok, true);
  assert.equal(archived.smokeTest.nodeVersion, process.version);
  assert.match(archived.archivePath, /brightdesk-egui-test\.tar\.gz$/);
});

test('bundle verifier rejects a runtime modified after the manifest was written', async t => {
  const fixture = await createFixture();
  t.after(() => rm(fixture.temporaryRoot, { recursive: true, force: true }));
  const outputDir = process.platform === 'darwin'
    ? path.join(fixture.temporaryRoot, 'Brightdesk Developer Tools.app')
    : path.join(fixture.temporaryRoot, 'tampered-bundle');
  const layoutRoot = process.platform === 'darwin'
    ? path.join(outputDir, 'Contents', 'Resources')
    : outputDir;

  await createEguiBundle({
    repositoryRoot: fixture.repositoryRoot,
    outputDir,
    appExecutable: fixture.appExecutable,
    nodeExecutable: process.execPath,
    platform: process.platform
  });
  await writeFile(path.join(layoutRoot, 'runtime', process.platform === 'win32' ? 'node.exe' : 'node'), 'modified runtime');

  await assert.rejects(
    verifyEguiBundle(outputDir, { platform: process.platform }),
    /SHA-256 mismatch/
  );
});
