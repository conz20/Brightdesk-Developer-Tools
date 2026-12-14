import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPOSITORY_ROOT = fileURLToPath(new URL('../', import.meta.url));
const RUST_TOOLCHAIN = '1.100.1';

export function buildEguiLaunchOptions({
  release = false,
  platform = process.platform,
  nodeExecutable = process.execPath,
  env = process.env,
  rootDir = REPOSITORY_ROOT
} = {}) {
  if (typeof release !== 'boolean') throw new TypeError('release must be a boolean.');
  if (typeof nodeExecutable !== 'string' || nodeExecutable.trim() === '') {
    throw new TypeError('nodeExecutable must be a non-empty executable path.');
  }

  const root = resolve(rootDir);
  const entryPoint = resolve(root, 'bin', 'brightdesk-dev.mjs');
  const manifestPath = resolve(root, 'experiments', 'egui', 'Cargo.toml');
  const args = ['+' + RUST_TOOLCHAIN, 'run', '--manifest-path', manifestPath];
  if (release) args.push('--release');

  return {
    command: platform === 'win32' ? 'cargo.exe' : 'cargo',
    args,
    options: {
      cwd: root,
      env: {
        ...env,
        BRIGHTDESK_DEV_NODE: nodeExecutable,
        BRIGHTDESK_DEV_ENTRY: entryPoint,
        BRIGHTDESK_DEV_ROOT: root
      },
      stdio: 'inherit',
      windowsHide: false
    }
  };
}

export function launchEguiDeveloperTools(options = {}) {
  const { spawnProcess = spawn, ...launchOptions } = options ?? {};
  if (typeof spawnProcess !== 'function') {
    throw new TypeError('spawnProcess must be a function.');
  }

  const launch = buildEguiLaunchOptions(launchOptions);
  return new Promise((resolveExit, reject) => {
    let settled = false;
    let child;

    try {
      child = spawnProcess(launch.command, launch.args, launch.options);
    } catch (error) {
      reject(error);
      return;
    }

    child.once('error', error => {
      if (settled) return;
      settled = true;
      reject(error);
    });
    child.once('exit', (code, signal) => {
      if (settled) return;
      settled = true;
      resolveExit(Number.isInteger(code) ? code : signal ? 1 : 0);
    });
  });
}
