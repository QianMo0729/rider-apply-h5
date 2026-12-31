// Turns raw results in reports/ into reports/TEST_REPORT.md. Every figure is read from this run's output files.
import { englishReport } from './report.en.mjs';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { cpus, platform, release } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(join(root, path), 'utf8').catch(() => '');
const json = async (path) => JSON.parse((await read(path)) || 'null');

/** Linux on ARM does not name its processor. */
const chip = () => cpus()[0]?.model.replace('unknown', '').trim() || process.arch;

const MARK = { passed: '✓', failed: '✗', skipped: '跳过' };
const ENGINES = { android: 'Chromium（模拟安卓 Chrome）', iphone: 'WebKit（模拟 iPhone Safari）', perf: 'Chromium（限速）' };

async function nodeResults(id) {
  const lines = (await read(`reports/${id}.jsonl`)).split('\n').filter(Boolean);
  return lines.map((l) => JSON.parse(l)).map((t) => ({ ...t, status: t.skipped ? 'skipped' : t.ok ? 'passed' : 'failed' }));
}

function flatten(report) {
  const out = [];
  const visit = (suite, trail) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests) {
        const status = t.status === 'skipped' ? 'skipped' : t.status === 'expected' ? 'passed' : 'failed';
        const ms = t.results.reduce((sum, r) => sum + r.duration, 0);
        out.push({ file: spec.file, title: [...trail, spec.title].join(' › '), engine: t.projectName, status, ms, notes: t.annotations });
      }
    }
    for (const child of suite.suites ?? []) visit(child, child.title === child.file ? trail : [...trail, child.title]);
  };
  for (const suite of report?.suites ?? []) visit(suite, []);
  return out;
}

const count = (list) => ({
  passed: list.filter((t) => t.status === 'passed').length,
  failed: list.filter((t) => t.status === 'failed').length,
  skipped: list.filter((t) => t.status === 'skipped').length,
});

function commit() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

const testName = (t) => `${t.file.replace('.spec.ts', '')}：${t.title}`;

/**
 * docs/ACCEPTANCE.md names its proof as `file：title`. Each of those must exist and pass in this very run.
 * A title with * stands for several tests and is followed by how many: `layout：*px 宽`（12 条）.
 */
async function checkAcceptance({ unit, contract, e2e, perf }) {
  const results = new Map();
  const add = (name, status) => results.set(name, [...(results.get(name) ?? []), status]);
  for (const t of unit) add(`单元：${t.title}`, t.status);
  for (const t of contract) add(`契约：${t.title}`, t.status);
  for (const t of [...e2e, ...perf]) add(testName(t), t.status);
  const kinds = [...new Set([...results.keys()].map((name) => name.split('：')[0]))].join('|');
  const text = await read('docs/ACCEPTANCE.md');
  const cited = new Set();
  const unproven = new Set();
  for (const [, name, count] of text.matchAll(new RegExp(`\`((?:${kinds})：[^\`]+)\`(?:（(\\d+) 条）)?`, 'g'))) {
    const pattern = new RegExp(`^${name.split('*').map((part) => part.replace(/[\\^$.+?()[\]{}|]/g, '\\$&')).join('.*')}$`);
    const matches = name.includes('*') ? [...results.keys()].filter((key) => pattern.test(key)) : [name];
    if (name.includes('*') && matches.length !== Number(count)) unproven.add(`${name}（应有 ${count} 条，实际 ${matches.length} 条）`);
    for (const key of matches) {
      cited.add(key);
      // A test skipped on one engine still has to pass on the other.
      if (!results.get(key)?.includes('passed') || results.get(key).includes('failed')) unproven.add(key);
    }
  }
  return { cited: cited.size, unproven: [...unproven] };
}

export async function writeReport({ steps, seconds, origins }) {
  const [unit, contract, e2eRaw, perfRaw, performance, browsers] = await Promise.all([
    nodeResults('unit'),
    nodeResults('contract'),
    json('reports/e2e.json'),
    json('reports/perf.json'),
    json('reports/performance.json'),
    json('node_modules/playwright-core/browsers.json'),
  ]);
  const e2e = flatten(e2eRaw);
  const perf = flatten(perfRaw);
  const groups = { unit, contract, e2e, perf };
  const acceptance = await checkAcceptance(groups);
  const proven = acceptance.cited > 0 && acceptance.unproven.length === 0;
  steps.push({
    id: 'acceptance',
    title: `验收表核对：引用的 ${acceptance.cited} 条用例${proven ? '都在本次通过' : `，${acceptance.unproven.length} 处对不上`}`,
    command: 'scripts/report.mjs',
    ok: proven,
    seconds: 0,
  });
  const all = count([...unit, ...contract, ...e2e, ...perf]);
  const green = steps.every((s) => s.ok) && all.failed === 0;
  const version = (name) => browsers?.browsers.find((b) => b.name === name)?.browserVersion ?? '';
  const docker = process.env.TEST_ENVIRONMENT === 'docker';
  const command = docker ? 'docker compose run --rm tests' : process.argv.includes('--en') ? 'npm run test:en' : 'npm test';
  const revision = process.env.GIT_COMMIT || commit();
  const now = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
  const verdict = `${green ? '全部通过' : '有失败'}：${all.passed} 项通过，${all.failed} 项失败，${all.skipped} 项跳过，用时 ${seconds} 秒`;
  const skipReason = (t) => t.notes?.find((n) => n.type === 'skip')?.description ?? '未注明原因';
  const reasons = [...unit, ...contract, ...e2e, ...perf].filter((t) => t.status === 'skipped').map(skipReason);

  const out = [];
  const line = (...text) => out.push(...text);
  line(
    '# 测试报告', '', '[English](TEST_REPORT.en.md)',
    '',
    '本文件由测试命令自动生成，数字全部来自当次运行，没有手工修改。',
    '',
    `**${verdict}**`,
    '',
    ...[...new Set(reasons)].map((r) => `- 跳过 ${reasons.filter((x) => x === r).length} 项：${r}`),
    ...acceptance.unproven.map((name) => `- 验收表引用的用例这次没有通过或不存在：${name}`),
    '',
    '## 环境',
    '',
    '| 项目 | 内容 |',
    '|---|---|',
    `| 时间 | ${now}（北京时间） |`,
    `| 运行方式 | \`${command}\`，${docker ? '被测页面是 nginx 镜像' : '被测页面由本地服务提供'} |`,
    `| 系统 | ${platform()} ${release()}，${chip()}，${cpus().length} 核 |`,
    `| Node | ${process.version} |`,
    `| 浏览器 | Chromium ${version('chromium')}，WebKit ${version('webkit')}（Playwright 自带） |`,
    ...(revision ? [`| 代码版本 | ${revision} |`] : []),
    `| 被测地址 | H5 ${origins.H5_ORIGIN}，mock ${origins.API_ORIGIN} |`,
    '',
    '**都是模拟环境。** 浏览器是电脑上的 Chromium 和 WebKit，按手机屏幕、触摸和 UA 运行，不是真手机，也不是真微信。',
    '',
    '## 各步骤',
    '',
    '| 步骤 | 命令 | 结果 | 用时 |',
    '|---|---|---|---|',
  );
  for (const s of steps) {
    const c = groups[s.id] && count(groups[s.id]);
    const detail = c ? `，${c.passed} 通过${c.failed ? `，${c.failed} 失败` : ''}${c.skipped ? `，${c.skipped} 跳过` : ''}` : '';
    line(`| ${s.title} | \`${s.command.replaceAll('|', '\\|')}\` | ${s.ok ? '✓' : '✗'}${detail} | ${s.seconds} 秒 |`);
  }

  if (performance) {
    line(
      '',
      '## 首屏性能',
      '',
      `${performance.kind}。${performance.browser}，${performance.machine}，每种语言和网络组合冷启动 ${performance.runs} 次。两种网络的最大内容出现时间以及快速 4G 的可操作时间均要求不超过 ${performance.limitMs} 毫秒。`,
      '',
      '| 网络（Chrome 开发者工具的预设） | 首次出现内容 | 最大内容出现 | 可以操作 | 下载量 |',
      '|---|---|---|---|---|',
    );
    const ms = (m) => `中位 ${m.median} / 最慢 ${m.max} 毫秒`;
    for (const [name, n] of Object.entries(performance.networks)) {
      line(`| ${name.startsWith('EN ') ? '英文 ' + name.slice(3) : '中文 ' + name} | ${ms(n.firstPaint)} | ${ms(n.largestPaint)} | ${ms(n.usable)} | ${n.transferKB} KB |`);
    }
    line('', '本机直连未计入公网域名解析和 HTTPS 握手。上线后请再用真机和移动网络测量。');
  }

  const outages = e2e.flatMap((t) => t.notes.filter((n) => n.type === '断网时长').map((n) => `${ENGINES[t.engine]} ${n.description}`));
  if (outages.length) line('', '## 断网恢复实测时长', '', ...outages.map((o) => `- ${o}`));

  line('', '## 浏览器用例', '', `| 用例 | ${ENGINES.android} | ${ENGINES.iphone} |`, '|---|---|---|');
  const rows = new Map();
  for (const t of e2e) {
    const id = testName(t);
    rows.set(id, { ...rows.get(id), [t.engine]: t });
  }
  const cell = (t) => (t ? `${MARK[t.status]}${t.status === 'skipped' ? '' : ` ${(t.ms / 1000).toFixed(1)} 秒`}` : '');
  for (const [id, r] of rows) line(`| ${id.replaceAll('|', '\\|')} | ${cell(r.android)} | ${cell(r.iphone)} |`);

  for (const [title, list] of [
    ['契约用例', contract],
    ['单元用例', unit],
  ]) {
    line('', `## ${title}`, '');
    for (const t of list) line(`- ${MARK[t.status]} ${t.title}${t.error ? `：${t.error.split('\n')[0]}` : ''}`);
  }
  await writeFile(join(root, 'reports/TEST_REPORT.md'), `${out.join('\n')}\n`);
  const en = englishReport({
    steps, groups, all, green, seconds, revision, command, version, origins, now, acceptance, performance,
    host: `${platform()} ${release()}, ${chip()}, ${cpus().length} cores`,
  });
  await writeFile(join(root, 'reports/TEST_REPORT.en.md'), en);
  return process.env.REPORT_LANG === 'en' ? en.split('**')[1] : verdict;
}
