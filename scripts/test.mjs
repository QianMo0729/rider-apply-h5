// Runs everything and writes reports/, including reports/TEST_REPORT.md.
//   npm test                         starts the H5 and the mock by itself on free ports
//   docker compose run --rm tests    the same suite inside containers, against the nginx image
//   H5_TEST_WORKERS=3 npm test       limit parallel browser processes on busy machines
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { python } from './python.mjs';
import { STEP_EN } from './report.en.mjs';
import { writeReport } from './report.mjs';

if (process.argv.includes('--en')) process.env.REPORT_LANG = 'en';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const reports = join(root, 'reports');
const services = [];
const steps = [];
const workers = process.env.H5_TEST_WORKERS;
if (workers && (!/^[1-9]\d*$/.test(workers) || !Number.isSafeInteger(Number(workers)))) {
  throw new Error(process.env.REPORT_LANG === 'en' ? 'Set H5_TEST_WORKERS to a positive integer.' : 'H5_TEST_WORKERS 必须为正整数。');
}
const parallelism = workers ? [`--workers=${workers}`] : [];

const freePort = () =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });

const shown = (command, args) => [command === process.execPath ? 'node' : command, ...args].join(' ').replaceAll(`${root}/`, '');

function launch(id, command, args, env) {
  const log = createWriteStream(join(reports, 'logs', `${id}.log`));
  log.write(`$ ${shown(command, args)}\n\n`);
  const child = spawn(command, args, { cwd: root, env: { ...process.env, FORCE_COLOR: '0', ...env } });
  child.stdout.pipe(log, { end: false });
  child.stderr.pipe(log, { end: false });
  return child;
}

async function step(id, title, command, args, env = {}) {
  const started = Date.now();
  const child = launch(id, command, args, env);
  const [code] = await once(child, 'close');
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  steps.push({ id, title, command: shown(command, args), ok: code === 0, seconds });
  console.log(`${code === 0 ? '✓' : '✗'} ${process.env.REPORT_LANG === 'en' ? STEP_EN[id] : title}  ${seconds}s`);
  if (code !== 0) console.log((await readFile(join(reports, 'logs', `${id}.log`), 'utf8')).split('\n').slice(-60).join('\n'));
  return code === 0;
}

async function healthy(url) {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`${url} 没有启动，请看 reports/logs / Service did not start. See reports/logs.`);
}

async function startServices() {
  if (process.env.H5_ORIGIN && process.env.API_ORIGIN) return process.env;
  const [h5, api, bin] = await Promise.all([freePort(), freePort(), python()]);
  const origins = { H5_ORIGIN: `http://localhost:${h5}`, API_ORIGIN: `http://127.0.0.1:${api}` };
  services.push(
    launch('mock', bin, ['-m', 'uvicorn', 'app.main:app', '--app-dir', 'mock', '--port', String(api), '--log-level', 'warning'], {
      MOCK_LATENCY_MS: process.env.MOCK_LATENCY_MS ?? '60',
    }),
    launch('h5', process.execPath, ['scripts/dev.mjs', '--dist'], { PORT: String(h5), API_ORIGIN: origins.API_ORIGIN }),
  );
  await Promise.all([healthy(`${origins.API_ORIGIN}/healthz`), healthy(origins.H5_ORIGIN)]);
  return origins;
}

const node = process.execPath;
const nodeTest = (id) => [
  '--test',
  '--test-reporter=spec',
  '--test-reporter-destination=stdout',
  '--test-reporter=./scripts/reporter.mjs',
  `--test-reporter-destination=reports/${id}.jsonl`,
  `tests/${id}/*.test.ts`,
];
const playwright = join(root, 'node_modules/@playwright/test/cli.js');
const tsc = join(root, 'node_modules/typescript/bin/tsc');

await rm(reports, { recursive: true, force: true }).catch(() => {}); // in Docker the folder is a mount and stays
await mkdir(join(reports, 'logs'), { recursive: true });
const started = Date.now();
try {
  await Promise.all([
    step('types', '类型检查（页面代码）', node, [tsc, '--noEmit']),
    step('types-tests', '类型检查（测试代码）', node, [tsc, '--noEmit', '-p', 'tests']),
    step('unit', '单元测试', node, nodeTest('unit')),
    step('licenses', '依赖许可证检查', node, ['scripts/licenses.mjs']),
    process.env.H5_ORIGIN ? null : step('build', '构建和体积预算', node, ['scripts/build.mjs']),
  ]);
  const origins = await startServices();
  await Promise.all([
    step('contract', '接口契约测试', node, nodeTest('contract'), origins),
    step('e2e', '浏览器测试（Chromium 模拟安卓，WebKit 模拟 iPhone）', node, [playwright, 'test', '--project=android', '--project=iphone', ...parallelism], {
      ...origins,
      E2E_JSON: 'reports/e2e.json',
    }),
  ]);
  // Measured alone: other tests running at the same time would distort the timing.
  await step('perf', '首屏性能（4G 模拟）', node, [playwright, 'test', '--project=perf', '--output=reports/perf-artifacts'], { ...origins, E2E_JSON: 'reports/perf.json' });
  const summary = await writeReport({ steps, seconds: Math.round((Date.now() - started) / 1000), origins });
  const links = process.env.REPORT_LANG === 'en'
    ? 'English report: reports/TEST_REPORT.en.md · Chinese report: reports/TEST_REPORT.md'
    : '报告：reports/TEST_REPORT.md · English report: reports/TEST_REPORT.en.md';
  console.log(`\n${summary}\n${links}`);
  process.exitCode = steps.every((s) => s.ok) ? 0 : 1;
} finally {
  for (const child of services) child.kill();
}
