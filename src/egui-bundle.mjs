import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmod,
  copyFile,
  mkdir,
  readFile,
  readdir,
  stat,
  writeFile
} from 'node:fs/promises';
import path from 'node:path';

const REQUIRED_NODE_VERSION = '26.14.0';
const SUPPORTED_PLATFORMS = new Set(['win32', 'darwin', 'linux']);
const RUNTIME_FILES = [
  'README.md',
  'LICENSE',
  'LICENSING.md',
  'package.json',
  'package-lock.json'
];

function assertPlatform(platform) {
  if (!SUPPORTED_PLATFORMS.has(platform)) {
    throw new TypeError('platform must be win32, darwin or linux.');
  }
}

async function copyFileWithMode(source, destination, { executable = false, platform } = {}) {
  const sourceStat = await stat(source);
  if (!sourceStat.isFile()) {
    throw new Error('Expected a regular file at ' + source);
  }
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(source, destination);
  if (platform !== 'win32') {
    const mode = executable ? (sourceStat.mode & 0o777) | 0o111 : sourceStat.mode & 0o666;
    await chmod(destination, mode);
  }
}

async function copyDirectory(source, destination, platform) {
  const sourceStat = await stat(source);
  if (!sourceStat.isDirectory()) {
    throw new Error('Expected a directory at ' + source);
  }
  await mkdir(destination, { recursive: true });
  const entries = await readdir(source, { withFileTypes: true });
  for (const entry of entries) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error('Bundle source contains an unsupported symbolic link: ' + from);
    }
    if (entry.isDirectory()) {
      await copyDirectory(from, to, platform);
    } else if (entry.isFile()) {
      await copyFileWithMode(from, to, { platform });
    } else {
      throw new Error('Bundle source contains an unsupported filesystem entry: ' + from);
    }
  }
}

function makeUnixLauncher() {
  return [
    '#!/bin/sh',
    'set -eu',
    'ROOT="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"',
    'export BRIGHTDESK_DEV_NODE="$ROOT/runtime/node"',
    'export BRIGHTDESK_DEV_ENTRY="$ROOT/bin/brightdesk-dev.mjs"',
    'export BRIGHTDESK_DEV_ROOT="$ROOT"',
    'cd "$ROOT"',
    'exec "$ROOT/app/brightdesk-egui-experiment" "$@"',
    ''
  ].join('\n');
}

function makeWindowsLauncher() {
  return [
    '@echo off',
    'setlocal',
    'set "ROOT=%~dp0"',
    'set "BRIGHTDESK_DEV_NODE=%ROOT%runtime\\node.exe"',
    'set "BRIGHTDESK_DEV_ENTRY=%ROOT%bin\\brightdesk-dev.mjs"',
    'set "BRIGHTDESK_DEV_ROOT=%ROOT%"',
    'cd /d "%ROOT%"',
    '"%ROOT%app\\brightdesk-egui-experiment.exe" %*',
    ''
  ].join('\r\n');
}

function distributionStatus() {
  return [
    'BRIGHTDESK EGUI — CI BUNDLE LAYOUT CHECK',
    '',
    'NOT FOR DISTRIBUTION.',
    '',
    'This folder is assembled only inside a temporary GitHub Actions runner to test',
    'that the native executable, Node.js runtime and Brightdesk CLI fit together.',
    'The workflow does not upload this folder or publish a GitHub Release.',
    '',
    'The complete third-party notices bundle and legal review are not complete.',
    'Platform signing, macOS notarisation, OS packaging and update/rollback checks',
    'have not been completed. Do not redistribute this folder.',
    '',
    'The official GitHub CLI (gh) must be installed and authenticated separately',
    'for live GitHub panels. No GitHub credentials are included in this folder.',
    ''
  ].join('\n');
}

async function sha256(filePath) {
  const bytes = await readFile(filePath);
  return createHash('sha256').update(bytes).digest('hex');
}

function assertNoRuntimeDependencies(packageJson) {
  const sections = ['dependencies', 'optionalDependencies', 'peerDependencies'];
  const pending = sections.flatMap(section => Object.keys(packageJson[section] ?? {}).map(name => section + ': ' + name));
  if (pending.length > 0) {
    throw new Error(
      'Bundle runtime dependencies are not bundled: ' + pending.join(', ')
    );
  }
}

function isWithin(parent, child) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}

export async function createEguiBundle({
  repositoryRoot,
  outputDir,
  appExecutable,
  nodeExecutable = process.execPath,
  platform = process.platform
} = {}) {
  assertPlatform(platform);
  if (typeof repositoryRoot !== 'string' || repositoryRoot.trim() === '') {
    throw new TypeError('repositoryRoot must be a non-empty path.');
  }
  if (typeof outputDir !== 'string' || outputDir.trim() === '') {
    throw new TypeError('outputDir must be a non-empty path.');
  }
  if (typeof nodeExecutable !== 'string' || nodeExecutable.trim() === '') {
    throw new TypeError('nodeExecutable must be a non-empty path.');
  }

  const root = path.resolve(repositoryRoot);
  const output = path.resolve(outputDir);
  const nodePath = path.resolve(nodeExecutable);
  const executableName = platform === 'win32'
    ? 'brightdesk-egui-experiment.exe'
    : 'brightdesk-egui-experiment';
  const appPath = path.resolve(appExecutable ?? path.join(
    root, 'experiments', 'egui', 'target', 'release', executableName
  ));

  if (isWithin(root, output)) {
    throw new Error('Bundle output must be outside the source repository.');
  }

  const packageJson = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  if (packageJson.engines?.node !== REQUIRED_NODE_VERSION) {
    throw new Error('Bundle requires the repository Node.js pin ' + REQUIRED_NODE_VERSION + '.');
  }
  assertNoRuntimeDependencies(packageJson);

  for (const relativePath of ['bin/brightdesk-dev.mjs', 'src', 'config', ...RUNTIME_FILES]) {
    const source = path.join(root, relativePath);
    const metadata = await stat(source);
    if (relativePath === 'src' || relativePath === 'config') {
      if (!metadata.isDirectory()) throw new Error('Expected a source directory at ' + source);
    } else if (!metadata.isFile()) {
      throw new Error('Required bundle file is missing: ' + source);
    }
  }
  await stat(appPath);
  await stat(nodePath);

  await mkdir(output, { recursive: true });
  if ((await readdir(output)).length > 0) {
    throw new Error('Bundle output directory must be empty: ' + output);
  }

  await mkdir(path.join(output, 'app'), { recursive: true });
  await mkdir(path.join(output, 'runtime'), { recursive: true });
  await copyFileWithMode(appPath, path.join(output, 'app', executableName), {
    executable: true,
    platform
  });
  await copyFileWithMode(nodePath, path.join(output, 'runtime', platform === 'win32' ? 'node.exe' : 'node'), {
    executable: true,
    platform
  });

  for (const directory of ['src', 'config']) {
    await copyDirectory(path.join(root, directory), path.join(output, directory), platform);
  }
  await mkdir(path.join(output, 'bin'), { recursive: true });
  await copyFileWithMode(
    path.join(root, 'bin', 'brightdesk-dev.mjs'),
    path.join(output, 'bin', 'brightdesk-dev.mjs'),
    { platform }
  );
  for (const file of RUNTIME_FILES) {
    await copyFileWithMode(path.join(root, file), path.join(output, file), { platform });
  }

  await writeFile(
    path.join(output, 'launch-brightdesk-dev.' + (platform === 'win32' ? 'cmd' : 'sh')),
    platform === 'win32' ? makeWindowsLauncher() : makeUnixLauncher(),
    { mode: 0o755 }
  );
  if (platform !== 'win32') {
    await chmod(path.join(output, 'launch-brightdesk-dev.sh'), 0o755);
  }
  await writeFile(path.join(output, 'DISTRIBUTION_STATUS.txt'), distributionStatus());

  const manifest = {
    schemaVersion: 1,
    target: {
      platform,
      architecture: process.arch
    },
    nativeExecutable: {
      file: path.posix.join('app', executableName),
      sha256: await sha256(path.join(output, 'app', executableName))
    },
    nodeRuntime: {
      file: path.posix.join('runtime', platform === 'win32' ? 'node.exe' : 'node'),
      version: process.version,
      sha256: await sha256(path.join(output, 'runtime', platform === 'win32' ? 'node.exe' : 'node'))
    },
    sourceCommit: process.env.GITHUB_SHA ?? null,
    distribution: 'not-approved-ci-smoke-bundle'
  };
  await writeFile(path.join(output, 'bundle-manifest.json'), JSON.stringify(manifest, null, 2) + '\\n');

  return {
    platform,
    outputDir: output,
    appPath: path.join(output, 'app', executableName),
    nodePath: path.join(output, 'runtime', platform === 'win32' ? 'node.exe' : 'node'),
    cliPath: path.join(output, 'bin', 'brightdesk-dev.mjs'),
    launcherPath: path.join(output, 'launch-brightdesk-dev.' + (platform === 'win32' ? 'cmd' : 'sh'))
  };
}

export async function verifyEguiBundle(outputDir, { platform = process.platform } = {}) {
  assertPlatform(platform);
  const root = path.resolve(outputDir);
  const packageJson = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  const manifest = JSON.parse(await readFile(path.join(root, 'bundle-manifest.json'), 'utf8'));
  if (manifest.schemaVersion !== 1 || manifest.target?.platform !== platform
      || manifest.target?.architecture !== process.arch) {
    throw new Error('Bundle target platform or architecture does not match this runner.');
  }
  const executableName = platform === 'win32'
    ? 'brightdesk-egui-experiment.exe'
    : 'brightdesk-egui-experiment';
  const nodePath = path.join(root, 'runtime', platform === 'win32' ? 'node.exe' : 'node');
  const appPath = path.join(root, 'app', executableName);
  const cliPath = path.join(root, 'bin', 'brightdesk-dev.mjs');
  const launcherPath = path.join(root, 'launch-brightdesk-dev.' + (platform === 'win32' ? 'cmd' : 'sh'));

  const expectedAppFile = path.posix.join('app', executableName);
  const expectedNodeFile = path.posix.join('runtime', platform === 'win32' ? 'node.exe' : 'node');
  if (manifest.nativeExecutable?.file !== expectedAppFile
      || manifest.nodeRuntime?.file !== expectedNodeFile
      || manifest.nodeRuntime?.version !== 'v' + packageJson.engines?.node
      || manifest.distribution !== 'not-approved-ci-smoke-bundle') {
    throw new Error('Bundle manifest metadata is incomplete or inconsistent.');
  }
  if (await sha256(appPath) !== manifest.nativeExecutable.sha256
      || await sha256(nodePath) !== manifest.nodeRuntime.sha256) {
    throw new Error('Bundle SHA-256 mismatch: a staged executable was changed after packaging.');
  }

  for (const file of [nodePath, appPath, cliPath, launcherPath]) {
    const metadata = await stat(file);
    if (!metadata.isFile()) throw new Error('Bundle file is missing: ' + file);
    if (process.platform !== 'win32' && platform !== 'win32' && (metadata.mode & 0o111) === 0 && (file === nodePath || file === appPath || file === launcherPath)) {
      throw new Error('Bundle executable does not have execute permission: ' + file);
    }
  }

  const launcher = await readFile(launcherPath, 'utf8');
  for (const variable of ['BRIGHTDESK_DEV_NODE', 'BRIGHTDESK_DEV_ENTRY', 'BRIGHTDESK_DEV_ROOT']) {
    if (!launcher.includes(variable)) {
      throw new Error('Bundle launcher does not set ' + variable + '.');
    }
  }

  const versionResult = spawnSync(nodePath, ['--version'], {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 1024 * 1024
  });
  if (versionResult.error) throw versionResult.error;
  if (versionResult.status !== 0) {
    throw new Error('Bundled Node.js did not start: ' + (versionResult.stderr || versionResult.stdout));
  }
  const expectedVersion = 'v' + packageJson.engines?.node;
  const nodeVersion = versionResult.stdout.trim();
  if (nodeVersion !== expectedVersion || packageJson.engines?.node !== REQUIRED_NODE_VERSION) {
    throw new Error('Bundled Node.js version mismatch: expected ' + expectedVersion + ', found ' + nodeVersion + '.');
  }

  const doctorResult = spawnSync(nodePath, [
    cliPath,
    'doctor',
    '--root',
    root,
    '--json'
  ], {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 2 * 1024 * 1024
  });
  if (doctorResult.error) throw doctorResult.error;
  if (doctorResult.status !== 0) {
    throw new Error('Bundled CLI doctor failed: ' + (doctorResult.stderr || doctorResult.stdout));
  }

  let report;
  try {
    report = JSON.parse(doctorResult.stdout);
  } catch (error) {
    throw new Error('Bundled CLI doctor returned invalid JSON: ' + error.message);
  }
  if (report.tool !== 'brightdesk-dev' || report.ok !== true || report.root !== root) {
    throw new Error('Bundled CLI doctor did not verify the staged runtime root.');
  }
  if (report.runtime?.actual !== nodeVersion || report.runtime?.required !== packageJson.engines.node) {
    throw new Error('Bundled CLI doctor reported an unexpected Node.js version.');
  }

  const distributionNotice = await readFile(path.join(root, 'DISTRIBUTION_STATUS.txt'), 'utf8');
  if (!distributionNotice.includes('NOT FOR DISTRIBUTION')) {
    throw new Error('Bundle is missing its non-distribution warning.');
  }

  return {
    ok: true,
    platform,
    architecture: manifest.target.architecture,
    nodeVersion,
    cliRoot: report.root,
    appExecutable: appPath
  };
}
