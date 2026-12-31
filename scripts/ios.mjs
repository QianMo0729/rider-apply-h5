// Runs tests/ios in the real Mobile Safari of a throwaway iOS Simulator. Needs a Mac with Xcode.
//   npm run test:ios                    all tests, on a simulator that is deleted afterwards
//   IOS_UDID=… npm run test:ios         the same on a simulator that is already running
//   npm run test:ios OfflineTests       one class
// Not part of `npm test`: it cannot run in Docker or on other systems.
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { connect, createServer as tcp } from 'node:net';
import { createServer as http, request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { layoutProblems } from '../tests/e2e/layout-check.ts';
import { python } from './python.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'reports/ios');
const build = join(tmpdir(), `rider-h5-ios-${process.pid}`);
const [MOCK, H5, CUTTABLE, CONTROL, INSPECTED, WECHAT_TEXT] = [18200, 18201, 18202, 18203, 18204, 18205];
const DEVICE = process.env.IOS_DEVICE ?? 'iPhone 17e';
const PURPOSE = {
  testEnglishApplication: '从中文切换英文，完成 7 项报名、政策问答、预约、查看和删除',
  testRegisterAskBook: '渠道入口 → 同意 → 7 项 → 政策问答 → 选站点 → 预约 → 结果页，含键盘、系统年份菜单、横屏',
  testTenSecondsWithoutNetwork: '断网超过 10 秒，中途关掉 Safari 再打开；恢复后会话和进度都在，没发出的话自动补发',
  testViewCorrectDownloadDelete: '查看、更正、下载副本、撤回删除，重新打开是全新的',
  testNormalText: '100% 字号走完整个流程，逐屏由程序检查溢出、重叠、裁切，最后转横屏',
  testPageZoom150: '用 Safari 的「页面缩放」调到 150%，同样逐屏检查',
  testWeChatText150: '像 iPhone 微信那样只把文字放大到 150%（同一个系统设置项，不是真微信），同样逐屏检查',
  testSystemText150: '页面开着，去 iPhone「设置」把文字调大再回来：页面跟着放大到 150%，同样逐屏检查',
  testRefused: '不给麦克风权限：说明原因，回到打字',
};
const PURPOSE_EN = {
  testEnglishApplication: 'Switch to English, complete all seven fields, ask about policy, book an interview, view data and delete it',
  testRegisterAskBook: 'Poster, consent, seven fields, cited policy, station, booking and confirmation, including the keyboard, year menu and rotation',
  testTenSecondsWithoutNetwork: 'Close and reopen Safari during an outage of at least ten seconds, restore progress and deliver the pending answer',
  testViewCorrectDownloadDelete: 'View, correct, download and erase an application, then reopen to a clean start',
  testNormalText: 'Check for clipping, overlap and overflow throughout the journey at normal size, then rotate',
  testPageZoom150: 'Repeat layout checks using Safari page zoom at 150%',
  testWeChatText150: 'Repeat at 150% text-only scaling to simulate WeChat. The WeChat app was not used.',
  testSystemText150: 'Change text size in iOS Settings while Safari is open, return and check the new 150% layout',
  testRefused: 'Deny microphone access, read the explanation and return to typing',
};
const simctl = (...args) => execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8' }).trim();
const run = (command, args, env = {}) => spawn(command, args, { cwd: root, env: { ...process.env, ...env }, stdio: 'ignore' });

/** Sits between Safari and the H5 so that one test can take its network away. */
let down = false;
const open = new Set();
const gate = tcp((phone) => {
  if (down) return phone.destroy();
  const server = connect(H5, '127.0.0.1');
  for (const socket of [phone, server]) {
    open.add(socket);
    socket.on('error', () => {}).on('close', () => open.delete(socket));
  }
  phone.pipe(server).pipe(phone);
}).listen(CUTTABLE);

/**
 * The same H5 for the layout tests. On request it runs the layout check of the browser tests inside Safari and reports
 * what is broken. `css` can add the setting that WeChat for iPhone applies to a page when its text size is turned up.
 */
let page = null; // Safari's open question: anything to check?
let test = null; // the test's open question: what is broken?
const LISTEN = `(async (check) => {
  for (;;) {
    try {
      if ((await fetch('/__check')).ok) await fetch('/__broken', { method: 'POST', body: check().join('\\n') });
    } catch {
      await new Promise((done) => setTimeout(done, 300));
    }
  }
})(${layoutProblems})`;
const sha = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const inspected = (css) => (req, res) => {
  if (req.url === '/__check') {
    page = res;
    res.on('close', () => page === res && (page = null));
    if (test) res.end();
    return;
  }
  if (req.url === '/__broken') {
    const asked = test;
    test = null;
    if (asked) req.pipe(asked);
    return res.end();
  }
  const headers = { ...req.headers, 'accept-encoding': 'identity' };
  const upstream = request({ host: '127.0.0.1', port: H5, method: req.method, path: req.url, headers }, async (r) => {
    if (!r.headers['content-type']?.startsWith('text/html')) {
      res.writeHead(r.statusCode, r.headers);
      return r.pipe(res);
    }
    let html = '';
    for await (const part of r.setEncoding('utf8')) html += part;
    const style = html.match(/<style>([\s\S]*?)<\/style>/)[1];
    const { 'content-length': _, ...rest } = r.headers;
    res.writeHead(r.statusCode, rest);
    res.end(
      html
        .replace(style, () => style + css)
        .replace(sha(style), sha(style + css))
        .replace("script-src 'self'", `script-src 'self' ${sha(LISTEN)}`)
        .replace('</body>', () => `<script>${LISTEN}</script></body>`),
    );
  });
  upstream.on('error', () => res.destroy());
  req.pipe(upstream);
};

const servers = [
  gate,
  http(inspected('')).listen(INSPECTED),
  http(inspected('body{-webkit-text-size-adjust:150%}')).listen(WECHAT_TEXT),
  http((req, res) => {
    if (req.url === '/check') {
      test = res;
      return page?.end();
    }
    if (req.url.startsWith('/text-size/')) simctl('ui', udid, 'content_size', req.url.split('/')[2]);
    down = req.url === '/down';
    if (down) for (const socket of open) socket.destroy();
    res.end();
  }).listen(CONTROL),
];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root });
const services = [
  run(await python(), ['-m', 'uvicorn', 'app.main:app', '--app-dir', 'mock', '--port', String(MOCK)]),
  run(process.execPath, ['scripts/dev.mjs', '--dist'], { PORT: String(H5), API_ORIGIN: `http://127.0.0.1:${MOCK}` }),
];
const reused = process.env.IOS_UDID;
const runtime = JSON.parse(simctl('list', 'runtimes', '--json')).runtimes.filter((r) => r.isAvailable && r.platform === 'iOS').pop();
const type = JSON.parse(simctl('list', 'devicetypes', '--json')).devicetypes.find((d) => d.name === DEVICE);
const udid = reused ?? simctl('create', 'rider-h5-test', type.identifier, runtime.identifier);
try {
  simctl('bootstatus', udid, '-b');
  const result = join(build, 'result.xcresult');
  await rm(result, { recursive: true, force: true });
  const args = ['test', '-project', 'tests/ios/Safari.xcodeproj', '-scheme', 'SafariTests', '-destination', `id=${udid}`];
  args.push('-derivedDataPath', build, '-resultBundlePath', result, ...process.argv.slice(2).map((t) => `-only-testing:SafariTests/${t}`));
  const child = spawn('xcodebuild', args, {
    cwd: root,
    env: {
      ...process.env,
      TEST_RUNNER_H5_ORIGIN: `http://localhost:${H5}`,
      TEST_RUNNER_CUTTABLE_ORIGIN: `http://localhost:${CUTTABLE}`,
      TEST_RUNNER_CONTROL: `http://localhost:${CONTROL}`,
      TEST_RUNNER_INSPECTED_ORIGIN: `http://localhost:${INSPECTED}`,
      TEST_RUNNER_WECHAT_TEXT_ORIGIN: `http://localhost:${WECHAT_TEXT}`,
    },
  });
  let log = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => (log += d));
  const [code] = await once(child, 'close');
  await writeFile(join(out, 'xcodebuild.log'), log);
  execFileSync('xcrun', ['xcresulttool', 'export', 'attachments', '--path', result, '--output-path', join(out, 'raw')]);
  const manifest = JSON.parse(await readFile(join(out, 'raw/manifest.json'), 'utf8'));
  for (const { attachments } of manifest) {
    for (const a of attachments) {
      const name = a.suggestedHumanReadableName.replace(/_\d+_[0-9A-F-]{36}/, '');
      if (/^\d\d-/.test(name)) await rename(join(out, 'raw', a.exportedFileName), join(out, name));
    }
  }
  if (code === 0) await rm(join(out, 'raw'), { recursive: true, force: true }); // otherwise keep Xcode's own evidence
  const cases = [...log.matchAll(/^Test Case '-\[SafariTests\.(\w+) (\w+)\]' (passed|failed) \(([\d.]+) seconds\)/gm)];
  const time = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false });
  const summary = [
    '# iOS 模拟器里的真实 Safari',
    '',
    '[English](RESULT.en.md)',
    '',
    '由 `npm run test:ios` 自动生成。模拟器运行的是 iOS 自带的 Safari，点击、键盘和系统菜单都是真的，但它不是真手机。',
    '',
    `${DEVICE} 模拟器，iOS ${runtime.version}，${time}（北京时间）`,
    '',
    '| 用例 | 检查什么 | 结果 | 用时 |',
    '|---|---|---|---|',
    ...cases.map(([, suite, name, result, s]) => `| ${suite} | ${PURPOSE[name] ?? name} | ${result === 'passed' ? '✓' : '✗'} | ${Math.round(s)} 秒 |`),
    '',
    ...(log.match(/^断网时长 .*$/gm) ?? []).map((l) => `实测${l}。`),
    ...new Set(log.match(/^.*error: .*$/gm) ?? []),
  ].join('\n');
  await writeFile(join(out, 'RESULT.md'), `${summary.trim()}\n`);
  const englishSummary = [
    '# Safari in the iOS Simulator',
    '',
    '[中文版](RESULT.md)',
    '',
    'Generated by `npm run test:ios` using the system Safari, keyboard, menus and touch controls in a simulator. No physical phone was used.',
    '',
    `${DEVICE} simulator, iOS ${runtime.version}, ${time} (UTC+8)`,
    '',
    '| Suite | Check | Result | Duration |',
    '|---|---|---|---|',
    ...cases.map(([, suite, name, result, seconds]) =>
      `| ${suite} | ${PURPOSE_EN[name] ?? name} | ${result === 'passed' ? 'Pass' : 'Fail'} | ${Math.round(seconds)} s |`),
    '',
    ...[...log.matchAll(/^断网时长 (\d+) 秒/gm)].map(([, s]) => `Measured outage of ${s} seconds.`),
    ...(code ? ['See the local xcodebuild.log for diagnostic details.'] : []),
  ].join('\n');
  await writeFile(join(out, 'RESULT.en.md'), `${englishSummary.trim()}\n`);
  console.log(process.env.REPORT_LANG === 'en' ? englishSummary : summary);
  process.exitCode = code;
} finally {
  for (const child of services) child.kill();
  for (const server of servers) server.close();
  for (const socket of open) socket.destroy();
  if (!reused) simctl('delete', udid);
}
