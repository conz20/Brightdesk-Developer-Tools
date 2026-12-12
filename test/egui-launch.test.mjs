import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import test from 'node:test';
import {
  buildEguiLaunchOptions,
  launchEguiDeveloperTools
} from '../src/egui-launch.mjs';

test('GUI launcher uses the pinned Rust toolchain and repository manifest', () => {
  const launch = buildEguiLaunchOptions({
    platform: 'linux',
    nodeExecutable: '/tools/node',
    env: { PATH: '/tools', GH_TOKEN: 'inherited-for-local-cli' },
    rootDir: '/workspace/brightdesk'
  });

  assert.equal(launch.command, 'cargo');
  assert.deepEqual(launch.args, [
    '+1.100.1',
    'run',
    '--manifest-path',
    path.join('/workspace/brightdesk', 'experiments', 'egui', 'Cargo.toml')
  ]);
  assert.equal(launch.options.cwd, '/workspace/brightdesk');
  assert.equal(launch.options.stdio, 'inherit');
  assert.equal(launch.options.env.BRIGHTDESK_DEV_NODE, '/tools/node');
  assert.equal(
    launch.options.env.BRIGHTDESK_DEV_ENTRY,
    path.join('/workspace/brightdesk', 'bin', 'brightdesk-dev.mjs')
  );
  assert.equal(launch.options.env.BRIGHTDESK_DEV_ROOT, '/workspace/brightdesk');
  assert.equal(launch.options.env.GH_TOKEN, 'inherited-for-local-cli');
});

test('GUI launcher selects the Windows Cargo executable and optional release build', () => {
  const launch = buildEguiLaunchOptions({
    platform: 'win32',
    release: true,
    rootDir: '/workspace/brightdesk'
  });

  assert.equal(launch.command, 'cargo.exe');
  assert.equal(launch.args[0], '+1.100.1');
  assert.equal(launch.args.at(-1), '--release');
});

test('GUI launcher returns the Cargo process exit code', async () => {
  const child = new EventEmitter();
  let invocation;

  const exitCode = await launchEguiDeveloperTools({
    platform: 'linux',
    rootDir: '/workspace/brightdesk',
    nodeExecutable: '/tools/node',
    env: {},
    spawnProcess(command, args, options) {
      invocation = { command, args, options };
      queueMicrotask(() => child.emit('exit', 7, null));
      return child;
    }
  });

  assert.equal(exitCode, 7);
  assert.equal(invocation.command, 'cargo');
  assert.equal(invocation.options.cwd, '/workspace/brightdesk');
});

test('GUI launcher rejects when Cargo cannot be started', async () => {
  const child = new EventEmitter();

  const running = launchEguiDeveloperTools({
    platform: 'linux',
    rootDir: '/workspace/brightdesk',
    nodeExecutable: '/tools/node',
    env: {},
    spawnProcess() {
      queueMicrotask(() => child.emit('error', new Error('Cargo not found')));
      return child;
    }
  });

  await assert.rejects(running, /Cargo not found/);
});

test('GUI launch options reject invalid release values', () => {
  assert.throws(
    () => buildEguiLaunchOptions({ release: 'yes' }),
    /release must be a boolean/
  );
});
