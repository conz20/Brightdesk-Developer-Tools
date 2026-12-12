import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createEguiBundle,
  packageEguiBundleArchive,
  verifyEguiBundle
} from '../src/egui-bundle.mjs';

const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));
const outputDir = process.argv[2];

if (!outputDir) {
  throw new Error('Usage: node scripts/build-egui-bundle.mjs <temporary-output-directory>');
}

const executableName = process.platform === 'win32'
  ? 'brightdesk-egui-experiment.exe'
  : 'brightdesk-egui-experiment';
const appExecutable = path.join(
  repositoryRoot,
  'experiments',
  'egui',
  'target',
  'release',
  executableName
);

const requestedOutput = path.resolve(outputDir);
const bundleOutput = process.platform === 'darwin'
  ? path.join(requestedOutput, 'Brightdesk Developer Tools.app')
  : requestedOutput;
const created = await createEguiBundle({
  repositoryRoot,
  outputDir: bundleOutput,
  appExecutable,
  nodeExecutable: process.execPath,
  platform: process.platform
});
const verified = await verifyEguiBundle(created.outputDir, {
  platform: process.platform
});

const archivePath = path.join(
  path.dirname(requestedOutput),
  `brightdesk-developer-tools-${process.platform}-${process.arch}.tar.gz`
);
const archive = await packageEguiBundleArchive(created.outputDir, archivePath, {
  platform: process.platform
});

process.stdout.write(JSON.stringify({
  ...verified,
  bundleLayout: 'verified',
  archive,
  distribution: 'blocked',
  reason: 'CI-only bundle archive and extraction smoke test; not for distribution'
}, null, 2) + '\n');
