import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmod,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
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

function resolveBundleLayout(outputDir, platform) {
  const output = path.resolve(outputDir);
  if (platform === 'darwin') {
    const contents = path.join(output, 'Contents');
    return {
      output,
      root: path.join(contents, 'Resources'),
      appDirectory: path.join(contents, 'MacOS'),
      appFile: 'BrightdeskDeveloperTools',
      nodeFile: 'node',
      appRelativeFile: '../MacOS/BrightdeskDeveloperTools',
      launcherFile: null
    };
  }

  const windows = platform === 'win32';
  return {
    output,
    root: output,
    appDirectory: path.join(output, 'app'),
    appFile: windows ? 'brightdesk-egui-experiment.exe' : 'brightdesk-egui-experiment',
    nodeFile: windows ? 'node.exe' : 'node',
    appRelativeFile: path.posix.join(
      'app',
      windows ? 'brightdesk-egui-experiment.exe' : 'brightdesk-egui-experiment'
    ),
    launcherFile: windows ? 'launch-brightdesk-dev.cmd' : 'launch-brightdesk-dev.sh'
  };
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

function makeWindowsVbsLauncher() {
  return [
    'Option Explicit',
    'Dim fileSystem, shell, environment, root, command',
    'Set fileSystem = CreateObject("Scripting.FileSystemObject")',
    'Set shell = CreateObject("WScript.Shell")',
    'Set environment = shell.Environment("PROCESS")',
    'root = fileSystem.GetParentFolderName(WScript.ScriptFullName)',
    'environment("BRIGHTDESK_DEV_NODE") = root & "\\runtime\\node.exe"',
    'environment("BRIGHTDESK_DEV_ENTRY") = root & "\\bin\\brightdesk-dev.mjs"',
    'environment("BRIGHTDESK_DEV_ROOT") = root',
    'shell.CurrentDirectory = root',
    'command = Chr(34) & root & "\\app\\brightdesk-egui-experiment.exe" & Chr(34)',
    'shell.Run command, 0, False',
    ''
  ].join('\r\n');
}

function makeMacInfoPlist() {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    '<dict>',
    '  <key>CFBundleName</key>',
    '  <string>Brightdesk Developer Tools</string>',
    '  <key>CFBundleDisplayName</key>',
    '  <string>Brightdesk Developer Tools</string>',
    '  <key>CFBundleIdentifier</key>',
    '  <string>com.brightdesk.developer-tools</string>',
    '  <key>CFBundleExecutable</key>',
    '  <string>BrightdeskDeveloperTools</string>',
    '  <key>CFBundlePackageType</key>',
    '  <string>APPL</string>',
    '  <key>CFBundleShortVersionString</key>',
    '  <string>0.1.0</string>',
    '  <key>CFBundleVersion</key>',
    '  <string>0.1.0</string>',
    '</dict>',
    '</plist>',
    ''
  ].join('\n');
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
    'The bundle/archive CLI smoke test does not launch the native GUI process.',
    'A separate Linux virtual-display check only verifies that the GUI starts;',
    'real desktop interaction and accessibility remain unverified.',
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

  const sourceRoot = path.resolve(repositoryRoot);
  const layout = resolveBundleLayout(outputDir, platform);
  const output = layout.output;
  const root = layout.root;
  const nodePath = path.resolve(nodeExecutable);
  const cargoExecutableName = platform === 'win32'
    ? 'brightdesk-egui-experiment.exe'
    : 'brightdesk-egui-experiment';
  const appSourcePath = path.resolve(appExecutable ?? path.join(
    sourceRoot, 'experiments', 'egui', 'target', 'release', cargoExecutableName
  ));
  const appPath = path.join(layout.appDirectory, layout.appFile);

  if (isWithin(sourceRoot, output)) {
    throw new Error('Bundle output must be outside the source repository.');
  }

  const packageJson = JSON.parse(await readFile(path.join(sourceRoot, 'package.json'), 'utf8'));
  if (packageJson.engines?.node !== REQUIRED_NODE_VERSION) {
    throw new Error('Bundle requires the repository Node.js pin ' + REQUIRED_NODE_VERSION + '.');
  }
  assertNoRuntimeDependencies(packageJson);

  for (const relativePath of ['bin/brightdesk-dev.mjs', 'src', 'config', ...RUNTIME_FILES]) {
    const source = path.join(sourceRoot, relativePath);
    const metadata = await stat(source);
    if (relativePath === 'src' || relativePath === 'config') {
      if (!metadata.isDirectory()) throw new Error('Expected a source directory at ' + source);
    } else if (!metadata.isFile()) {
      throw new Error('Required bundle file is missing: ' + source);
    }
  }
  await stat(appSourcePath);
  await stat(nodePath);

  await mkdir(output, { recursive: true });
  if ((await readdir(output)).length > 0) {
    throw new Error('Bundle output directory must be empty: ' + output);
  }

  await mkdir(layout.appDirectory, { recursive: true });
  await mkdir(root, { recursive: true });
  await copyFileWithMode(appSourcePath, appPath, {
    executable: true,
    platform
  });
  await copyFileWithMode(nodePath, path.join(root, 'runtime', layout.nodeFile), {
    executable: true,
    platform
  });

  for (const directory of ['src', 'config']) {
    await copyDirectory(path.join(sourceRoot, directory), path.join(root, directory), platform);
  }
  await mkdir(path.join(root, 'bin'), { recursive: true });
  await copyFileWithMode(
    path.join(sourceRoot, 'bin', 'brightdesk-dev.mjs'),
    path.join(root, 'bin', 'brightdesk-dev.mjs'),
    { platform }
  );
  for (const file of RUNTIME_FILES) {
    await copyFileWithMode(path.join(sourceRoot, file), path.join(root, file), { platform });
  }

  if (layout.launcherFile) {
    const launcherPath = path.join(output, layout.launcherFile);
    await writeFile(
      launcherPath,
      platform === 'win32' ? makeWindowsLauncher() : makeUnixLauncher(),
      { mode: 0o755 }
    );
    if (platform !== 'win32') {
      await chmod(launcherPath, 0o755);
    }
    if (platform === 'win32') {
      await writeFile(
        path.join(output, 'launch-brightdesk-dev.vbs'),
        makeWindowsVbsLauncher(),
        'utf8'
      );
    }
  }

  if (platform === 'darwin') {
    const contents = path.join(output, 'Contents');
    await writeFile(path.join(contents, 'Info.plist'), makeMacInfoPlist());
    await writeFile(path.join(contents, 'PkgInfo'), 'APPL????');
  }

  await writeFile(path.join(root, 'DISTRIBUTION_STATUS.txt'), distributionStatus());

  const manifest = {
    schemaVersion: 1,
    target: {
      platform,
      architecture: process.arch
    },
    nativeExecutable: {
      file: layout.appRelativeFile,
      sha256: await sha256(appPath)
    },
    nodeRuntime: {
      file: path.posix.join('runtime', layout.nodeFile),
      version: process.version,
      sha256: await sha256(path.join(root, 'runtime', layout.nodeFile))
    },
    sourceCommit: process.env.GITHUB_SHA ?? null,
    distribution: 'not-approved-ci-smoke-bundle'
  };
  await writeFile(path.join(root, 'bundle-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  return {
    platform,
    outputDir: output,
    layoutRoot: root,
    appPath,
    nodePath: path.join(root, 'runtime', layout.nodeFile),
    cliPath: path.join(root, 'bin', 'brightdesk-dev.mjs'),
    launcherPath: layout.launcherFile ? path.join(output, layout.launcherFile) : null
  };
}

export async function verifyEguiBundle(outputDir, { platform = process.platform } = {}) {
  assertPlatform(platform);
  const layout = resolveBundleLayout(outputDir, platform);
  const bundlePath = layout.output;
  const root = layout.root;
  const packageJson = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  const manifest = JSON.parse(await readFile(path.join(root, 'bundle-manifest.json'), 'utf8'));
  if (manifest.schemaVersion !== 1 || manifest.target?.platform !== platform
      || manifest.target?.architecture !== process.arch) {
    throw new Error('Bundle target platform or architecture does not match this runner.');
  }

  const appPath = path.join(layout.appDirectory, layout.appFile);
  const nodePath = path.join(root, 'runtime', layout.nodeFile);
  const cliPath = path.join(root, 'bin', 'brightdesk-dev.mjs');
  const launcherPath = layout.launcherFile ? path.join(bundlePath, layout.launcherFile) : null;

  if (manifest.nativeExecutable?.file !== layout.appRelativeFile
      || manifest.nodeRuntime?.file !== path.posix.join('runtime', layout.nodeFile)
      || manifest.nodeRuntime?.version !== 'v' + packageJson.engines?.node
      || manifest.distribution !== 'not-approved-ci-smoke-bundle') {
    throw new Error('Bundle manifest metadata is incomplete or inconsistent.');
  }
  if (await sha256(appPath) !== manifest.nativeExecutable.sha256
      || await sha256(nodePath) !== manifest.nodeRuntime.sha256) {
    throw new Error('Bundle SHA-256 mismatch: a staged executable was changed after packaging.');
  }

  const requiredFiles = [nodePath, appPath, cliPath];
  const windowsVbsPath = platform === 'win32'
    ? path.join(bundlePath, 'launch-brightdesk-dev.vbs')
    : null;
  if (launcherPath) requiredFiles.push(launcherPath);
  if (windowsVbsPath) requiredFiles.push(windowsVbsPath);
  for (const file of requiredFiles) {
    const metadata = await stat(file);
    if (!metadata.isFile()) throw new Error('Bundle file is missing: ' + file);
    if (process.platform !== 'win32' && platform !== 'win32' && (metadata.mode & 0o111) === 0
        && (file === nodePath || file === appPath || file === launcherPath)) {
      throw new Error('Bundle executable does not have execute permission: ' + file);
    }
  }

  if (platform === 'darwin') {
    const plist = await readFile(path.join(bundlePath, 'Contents', 'Info.plist'), 'utf8');
    if (!plist.includes('<key>CFBundlePackageType</key>')
        || !plist.includes('<string>APPL</string>')
        || !plist.includes('<string>BrightdeskDeveloperTools</string>')) {
      throw new Error('macOS app bundle Info.plist is incomplete.');
    }
    const pkgInfo = await readFile(path.join(bundlePath, 'Contents', 'PkgInfo'), 'utf8');
    if (pkgInfo !== 'APPL????') {
      throw new Error('macOS app bundle PkgInfo is incomplete.');
    }
  } else {
    const launcher = await readFile(launcherPath, 'utf8');
    for (const variable of ['BRIGHTDESK_DEV_NODE', 'BRIGHTDESK_DEV_ENTRY', 'BRIGHTDESK_DEV_ROOT']) {
      if (!launcher.includes(variable)) {
        throw new Error('Bundle launcher does not set ' + variable + '.');
      }
    }
    if (platform === 'win32') {
      const hiddenLauncher = await readFile(windowsVbsPath, 'utf8');
      for (const variable of ['BRIGHTDESK_DEV_NODE', 'BRIGHTDESK_DEV_ENTRY', 'BRIGHTDESK_DEV_ROOT']) {
        if (!hiddenLauncher.includes(variable)) {
          throw new Error('Hidden Windows launcher does not set ' + variable + '.');
        }
      }
      if (!hiddenLauncher.includes('shell.Run command, 0, False')) {
        throw new Error('Hidden Windows launcher does not start the app without a console window.');
      }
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
  let sameRoot = typeof report.root === 'string'
    && path.resolve(report.root) === path.resolve(root);
  if (!sameRoot && typeof report.root === 'string') {
    try {
      const [reportedRootStats, expectedRootStats] = await Promise.all([
        stat(report.root),
        stat(root)
      ]);
      sameRoot = reportedRootStats.dev === expectedRootStats.dev
        && reportedRootStats.ino !== 0
        && reportedRootStats.ino === expectedRootStats.ino;
    } catch {
      sameRoot = false;
    }
  }
  if (report.tool !== 'brightdesk-dev' || report.ok !== true || !sameRoot) {
    const failedChecks = (report.checks ?? [])
      .filter(check => check.status === 'fail')
      .map(check => ({ id: check.id, message: check.message }));
    throw new Error(
      'Bundled CLI doctor did not verify the staged runtime root: '
      + JSON.stringify({
        tool: report.tool,
        ok: report.ok,
        reportedRoot: report.root,
        expectedRoot: root,
        sameRoot,
        failedChecks
      })
    );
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
    bundlePath,
    cliRoot: report.root,
    appExecutable: appPath
  };
}


function runTar(args, { cwd } = {}) {
  const result = spawnSync('tar', args, {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 8 * 1024 * 1024
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error('tar ' + args[0] + ' failed: ' + (result.stderr || result.stdout || 'unknown error'));
  }
  return result.stdout ?? '';
}

export async function packageEguiBundleArchive(
  bundleDir,
  archivePath,
  { platform = process.platform } = {}
) {
  assertPlatform(platform);
  if (platform !== process.platform) {
    throw new Error('The archive must be created on a runner matching its target platform.');
  }
  if (typeof bundleDir !== 'string' || bundleDir.trim() === '') {
    throw new TypeError('bundleDir must be a non-empty path.');
  }
  if (typeof archivePath !== 'string' || archivePath.trim() === '') {
    throw new TypeError('archivePath must be a non-empty path.');
  }

  const bundlePath = path.resolve(bundleDir);
  const archive = path.resolve(archivePath);
  const layout = resolveBundleLayout(bundlePath, platform);
  if (!isWithin(path.dirname(bundlePath), bundlePath) || isWithin(bundlePath, archive)) {
    throw new Error('The archive must be outside the bundle directory.');
  }
  const existingArchive = await stat(archive).catch(error => {
    if (error?.code === 'ENOENT') return null;
    throw error;
  });
  if (existingArchive) {
    throw new Error('Archive output already exists: ' + archive);
  }

  await verifyEguiBundle(bundlePath, { platform });
  const archiveDirectory = path.dirname(archive);
  await mkdir(archiveDirectory, { recursive: true });
  const relativeBundleParent = path.relative(archiveDirectory, path.dirname(bundlePath));
  if (path.isAbsolute(relativeBundleParent)) {
    throw new Error('The bundle and archive must be on the same filesystem volume.');
  }
  const tarBundleParent = relativeBundleParent
    ? relativeBundleParent.split(path.sep).join('/')
    : '.';
  const archiveFileName = path.basename(archive);

  // Use paths relative to tar's working directory. Absolute drive-letter paths
  // are parsed as remote-host syntax by Git Bash tar on Windows.
  runTar([
    '-czf',
    archiveFileName,
    '-C',
    tarBundleParent,
    path.basename(bundlePath)
  ], { cwd: archiveDirectory });

  const listing = runTar(['-tzf', archiveFileName], { cwd: archiveDirectory });
  const entries = listing
    .split(/\r?\n/)
    .map(entry => entry.replace(/\\/g, '/'))
    .filter(Boolean);
  const rootName = path.basename(bundlePath);
  const rootRelative = path.relative(bundlePath, layout.root)
    .split(path.sep)
    .join('/');
  const rootPrefix = rootRelative
    ? path.posix.join(rootName, rootRelative)
    : rootName;
  for (const entry of entries) {
    if (entry.startsWith('/') || entry.split('/').includes('..')) {
      throw new Error('Archive contains an unsafe path: ' + entry);
    }
  }
  const archiveAppRelativeFile = platform === 'darwin'
    ? path.posix.join('Contents', 'MacOS', layout.appFile)
    : layout.appRelativeFile;
  const requiredEntries = [
    path.posix.join(rootPrefix, 'bundle-manifest.json'),
    path.posix.join(rootPrefix, 'DISTRIBUTION_STATUS.txt'),
    path.posix.join(rootPrefix, 'bin', 'brightdesk-dev.mjs'),
    path.posix.join(rootPrefix, 'runtime', layout.nodeFile),
    path.posix.join(rootName, archiveAppRelativeFile)
  ];
  for (const requiredEntry of requiredEntries) {
    if (!entries.includes(requiredEntry)) {
      throw new Error('Archive is missing a required bundle entry: ' + requiredEntry);
    }
  }

  const temporaryExtraction = await mkdtemp(
    path.join(archiveDirectory, '.brightdesk-egui-archive-')
  );
  const extractionRelative = path.relative(archiveDirectory, temporaryExtraction)
    .split(path.sep)
    .join('/');
  let smokeTest;
  try {
    runTar(['-xzf', archiveFileName, '-C', extractionRelative], {
      cwd: archiveDirectory
    });
    const extractedBundle = path.join(temporaryExtraction, rootName);
    smokeTest = await verifyEguiBundle(extractedBundle, { platform });
  } finally {
    await rm(temporaryExtraction, { recursive: true, force: true });
  }

  const archiveMetadata = await stat(archive);
  return {
    ok: true,
    platform,
    architecture: process.arch,
    archivePath: archive,
    sizeBytes: archiveMetadata.size,
    sha256: await sha256(archive),
    entryCount: entries.length,
    smokeTest
  };
}
