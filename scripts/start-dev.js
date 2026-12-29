#!/usr/bin/env node

const path = require('path');
const { spawn } = require('child_process');

const projectRoot = path.resolve(__dirname, '..');
const expoCli = path.join(projectRoot, 'node_modules', 'expo', 'bin', 'cli');

const proxy = spawn(process.execPath, [path.join(__dirname, 'api-proxy.js')], {
  cwd: projectRoot,
  stdio: 'inherit',
});

const expo = spawn(process.execPath, [expoCli, 'start', ...process.argv.slice(2)], {
  cwd: projectRoot,
  stdio: 'inherit',
});

let exiting = false;
function stop(code = 0) {
  if (exiting) return;
  exiting = true;
  proxy.kill();
  expo.kill();
  process.exit(code);
}

proxy.on('exit', (code) => {
  if (code) {
    console.warn(`API proxy exited with code ${code}; Expo will keep running.`);
  }
});

expo.on('exit', (code) => stop(code ?? 0));
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
