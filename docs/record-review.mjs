// Exercise only the local demo with synthetic applicants. Capture just the application viewport.
// Run with Node 24 and Playwright Chromium. The two invocations use independent mock namespaces.
// node docs/record-review.mjs
// node docs/record-review.mjs --en
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, expect } from '@playwright/test';

const en = process.argv.includes('--en');
const lang = en ? 'en' : 'zh';
const text = (zh, english) => en ? english : zh;
const port = process.env.H5_PORT || '8080';
assert.match(port, /^\d{1,5}$/);
const baseURL = 'http://127.0.0.1:' + port;
const path = (en ? '/en/' : '/') + '?source_channel=poster_metro_01';
const entry = await fetch(baseURL + path, { redirect: 'error', signal: AbortSignal.timeout(10000) });
const config = (await entry.text()).match(/<script type="application\/json" id="config">([^<]+)<\/script>/);
assert(config && JSON.parse(config[1]).demo === true, '请仅使用本地演示服务 / Local demo only');
const out = join('reports', 'walkthrough', lang);
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const viewport = { width: 390, height: 844 };
const context = await browser.newContext({
  baseURL, viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
  locale: en ? 'en-US' : 'zh-CN', timezoneId: 'Asia/Shanghai', serviceWorkers: 'allow',
  recordVideo: { dir: out, size: viewport },
  extraHTTPHeaders: { 'X-Mock-Namespace': randomUUID() },
});
const page = await context.newPage();
page.setDefaultTimeout(10000);
const videoPath = await page.video().path();
const started = Date.now();
const steps = [];
const messages = [];
const errors = [];
const calls = [];
page.on('pageerror', (err) => errors.push(err.name));
page.on('request', (req) => {
  const url = new URL(req.url());
  if (url.origin === baseURL && url.pathname.startsWith('/api/')) {
    calls.push(url.pathname);
    if (['/api/v1/consents', '/api/v1/agent/sessions'].includes(url.pathname)) messages.push(req.postDataJSON());
  }
});
const button = (name) => page.getByRole('button', { name, exact: true });
const tap = (zh, english) => button(text(zh, english)).tap();
const wait = (ms) => page.waitForTimeout(ms);
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('rider-apply') || 'null'));
const storage = () => page.evaluate(async () => ({
  localKeys: localStorage.length, sessionKeys: sessionStorage.length,
  hasCookies: Boolean(document.cookie), caches: (await caches.keys()).length,
  workers: (await navigator.serviceWorker.getRegistrations()).length,
}));
const empty = { localKeys: 0, sessionKeys: 0, hasCookies: false, caches: 0, workers: 0 };
const progress = (n) => expect(page.locator('.route').getByText(n + '/7', { exact: true })).toBeVisible({ timeout: 18000 });
async function check(step, detail, dwell = 1450) {
  const bar = page.locator('.ai-bar');
  await expect(bar).toHaveText(text('本服务由 AI 提供 · 可随时转人工', 'AI assistant · Talk to a person'));
  assert(await bar.evaluate(el => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && Math.abs(r.top) <= 0.5 &&
      [0.1, 0.5, 0.9].every(x => el.contains(document.elementFromPoint(r.left + r.width * x, r.top + r.height / 2)));
  }));
  const elapsedMs = Date.now() - started;
  steps.push({ elapsedMs, step, ...detail });
  console.log(lang, elapsedMs, step);
  await wait(dwell);
}
const input = page.getByLabel(text('输入回答或问题', 'Type an answer or question'));
async function say(answer) {
  await input.fill(answer);
  await wait(650);
  await tap('发送', 'Send');
}
let success = false;
try {
  await page.goto(path);
  await check(text('渠道入口', 'Poster entry'), {}, 1850);
  await button(text('开始报名', 'Start application')).tap({ force: true });
  await expect(page.getByRole('alert')).toContainText(text('先勾选', 'Check the consent box'));
  assert.deepEqual(calls, []);
  assert.deepEqual(await storage(), empty);
  await check(text('未勾选时禁止进入', 'Start blocked without consent'), { apiRequests: calls.length, storage: empty }, 1850);
  await tap('不同意，打电话咨询', 'Decline and call us');
  await expect(page.getByRole('link', { name: text(/打电话咨询/, /Call a recruiter/) })).toHaveAttribute('href', 'tel:00000001807');
  assert.deepEqual(calls, []);
  assert.deepEqual(await storage(), empty);
  await check(text('拒绝后可电话咨询', 'Call option after declining'), { apiRequests: calls.length, storage: empty }, 1850);
  await tap('回去再看一遍', 'Read the notice again');
  await wait(900);
  await page.locator('label.agree').tap();
  await expect(page.getByRole('checkbox')).toBeChecked();
  await check(text('勾选同意', 'Agreement checked'), {});
  const version = text('1.0.0', '1.0.0-en');
  await expect(page.getByText(text('说明版本 ', 'Notice ') + version)).toBeVisible();
  const receipt = page.waitForResponse(r => r.url() === baseURL + '/api/v1/consents' && r.request().method() === 'POST' && r.ok());
  const before = Date.now();
  await tap('开始报名', 'Start application');
  await expect(page.getByText(text('怎么称呼你？', 'What should I call you?'))).toBeVisible();
  const original = await saved();
  const [consent, session] = messages;
  assert.deepEqual(calls.slice(0, 2), ['/api/v1/consents', '/api/v1/agent/sessions']);
  assert(session.consent_id);
  assert.equal(session.consent_id, (await (await receipt).json()).consent_id);
  assert.match(consent.consent_at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  assert.equal(consent.consent_version, version);
  assert.equal(consent.source_channel, 'poster_metro_01');
  const at = Date.parse(consent.consent_at);
  assert(at >= before - 1000 && at <= Date.now());
  async function read(resource, status = 200) {
    const r = await context.request.get('/api/v1' + resource, {
      headers: { Authorization: 'Bearer ' + original.session.token, 'Accept-Language': en ? 'en' : 'zh-CN' },
      maxRedirects: 0,
    });
    assert.equal(r.status(), status);
    return r.json();
  }
  const record = (await read('/candidates/me')).candidate;
  for (const field of ['consent_at', 'consent_version', 'source_channel']) {
    assert.equal(session[field], consent[field]);
    if (field === 'consent_at') assert.equal(Date.parse(record[field]), at);
    else assert.equal(record[field], consent[field]);
  }
  await check(text('同意记录与会话及服务端一致', 'Consent matches session and server record'), {
    version, consentAt: consent.consent_at, channel: consent.source_channel, linkedByConsentId: true,
  });
  const name = text('王小明', 'Alex');
  await say(name);
  await progress(1);
  await wait(1050);
  await page.getByLabel(text('出生年份', 'Birth year')).selectOption('1991');
  await wait(400);
  await page.getByLabel(text('出生月份', 'Birth month')).selectOption('5');
  await wait(700);
  await tap('确定', 'Confirm');
  await progress(2);
  const history = (await saved()).messages.map(m => m.text);
  await check(text('已填两项', 'Two fields saved'), { done: 2 });
  const area = text('东湖街道', 'East Lake');
  const stored = async () => (await read('/candidates/me/export')).messages.filter(m => m.text === area).length;
  await context.setOffline(true);
  const cut = Date.now();
  await page.getByText(text(/网络断了/, /Offline. Progress saved/)).waitFor();
  await check(text('断网', 'Offline'), { done: 2 }, 900);
  await say(area);
  await page.getByText(text('还没发出，连上网自动发', 'Will send when online')).waitFor();
  await progress(2);
  await check(text('离线回答等待补发', 'Answer queued offline'), { done: 2 }, 2400);
  await page.reload();
  await progress(2);
  await page.getByText(text('还没发出，连上网自动发', 'Will send when online')).waitFor();
  await check(text('离线刷新仍保留进度', 'Offline reload retains progress'), { done: 2 }, 0);
  await wait(Math.max(0, 10100 - (Date.now() - cut)));
  assert.equal(await stored(), 0);
  const offlineMs = Date.now() - cut;
  assert(offlineMs >= 10000);
  await context.setOffline(false);
  await progress(3);
  const resumed = await saved();
  assert.equal(resumed.session.id, original.session.id);
  assert.deepEqual(resumed.messages.slice(0, history.length).map(m => m.text), history);
  assert.equal(await stored(), 1);
  await check(text('原会话恢复，服务端只收到一次', 'Same session restored, answer saved once'), {
    offlineMs, sameSession: true, sameHistory: true, serverCopiesBefore: 0, serverCopiesAfter: 1, done: 3,
  }, 1900);
  await tap('全职', 'Full-time');
  await progress(4);
  await wait(1100);
  for (const [zh, english, done] of [['有', 'Yes', 5], ['马上可以', 'Now', 6], ['1 到 3 年', '1 to 3 years', 7]]) {
    await tap(zh, english);
    await progress(done);
    await wait(1100);
  }
  await check(text('七项填完', 'All seven fields saved'), { done: 7 }, 900);
  await tap('要交押金吗', 'Is there a deposit?');
  const policy = page.locator('.policy').last();
  await expect(policy).toContainText(text('不收押金', 'no deposit'));
  await expect(policy).toContainText('v2.0');
  await expect(policy).toContainText(text('仅供参考', 'signed agreement'));
  await progress(7);
  await check(text('有出处和免责声明的政策回答', 'Cited policy and disclaimer'), { done: 7, policyVersion: 'v2.0' }, 2350);
  await tap('选站点约面试', 'Choose a station');
  const first = page.locator('.station').first();
  await expect(first).toContainText(text('东湖一站', 'East Lake Station'));
  await check(text('站点推荐', 'Recommended stations'), {}, 1800);
  await first.getByRole('button').first().tap();
  await expect(button(text(/^约 明天/, /^Book /))).toBeVisible();
  await check(text('确认时段', 'Confirm interview time'), {}, 1350);
  await tap(/^约 明天/, /^Book /);
  await expect(page.getByRole('heading', { name: text('面试约好了', 'Interview booked') })).toBeVisible();
  const booked = await read('/candidates/me');
  assert.equal(booked.candidate.status, 'booked');
  assert.equal(booked.candidate.source_channel, 'poster_metro_01');
  const details = page.locator('main');
  await expect(details).toContainText(booked.booking.address);
  await expect(details).toContainText(booked.booking.slot_start.slice(11, 16));
  await check(text('面试预约成功', 'Interview booked'), { status: 'booked', matchedAddressAndTime: true }, 2400);
  await tap('返回', 'Back');
  await wait(950);
  await tap('我的信息', 'My info');
  await expect(page.locator('.rows')).toContainText(text('王**', 'A**'));
  await expect(page.getByText(text('同意了告知内容（版本 ', 'to notice version ') + version)).toBeVisible();
  await check(text('查看掩码资料和同意版本', 'View masked details and consent version'), {}, 1900);
  await tap('更正岗位意向', 'Edit Job type');
  await wait(1350);
  await tap('兼职', 'Part-time');
  await expect(page.locator('.rows')).toContainText(text('兼职', 'Part-time'));
  assert.equal((await read('/candidates/me')).candidate.job_type, 'parttime');
  await check(text('更正岗位意向', 'Correct job preference'), { jobType: 'parttime' }, 1300);
  await tap('下载信息副本', 'Get a copy of my data');
  await expect(page.locator('pre')).toContainText(name);
  await wait(1600);
  const file = page.waitForEvent('download');
  await tap('下载文件', 'Download file');
  const download = await file;
  const content = await readFile(await download.path(), 'utf8');
  assert(content.includes(name) && content.includes(version) && content.includes(text('兼职', 'Part-time')));
  await check(text('下载并核对副本', 'Download and verify the copy'), { filename: download.suggestedFilename() }, 1550);
  await tap('返回', 'Back');
  await wait(1150);
  await tap('撤回同意并删除', 'Withdraw and delete');
  const priorStorage = await storage();
  assert(priorStorage.localKeys > 0 && priorStorage.caches > 0 && priorStorage.workers > 0);
  await check(text('撤回前二次确认', 'Confirm withdrawal'), { storage: priorStorage }, 1900);
  await tap('确定删除，不能恢复', 'Delete permanently');
  await expect(page.getByRole('heading', { name: text('已撤回，信息已删除', 'Your data was deleted') })).toBeVisible();
  await expect.poll(storage).toEqual(empty);
  for (const uri of ['/candidates/me', '/candidates/me/export', '/bookings/' + booked.booking.id]) {
    assert.equal((await read(uri, 401)).code, 'session_revoked');
  }
  await expect(page.locator('main')).toContainText('DEL-');
  await check(text('回执、清空本地数据并验证旧令牌失效', 'Receipt, cleared storage and revoked access'), {
    storage: empty, profile: 401, export: 401, booking: 401, error: 'session_revoked',
  }, 2150);
  await page.reload();
  await expect(page.getByRole('heading', { name: text('填 7 项，约面试', 'Apply in 7 steps') })).toBeVisible();
  assert.deepEqual(await storage(), empty);
  await check(text('刷新后回到告知页', 'Reload returns to a fresh notice'), { storage: empty }, 1550);
  assert.deepEqual(errors, []);
  assert.equal(steps.length, 21);
  success = true;
} finally {
  await context.close();
  await browser.close();
}
if (success) {
  await rename(videoPath, join(out, 'journey.webm'));
  await writeFile(join(out, 'checks.json'), JSON.stringify({ lang, viewport, engine: 'Chromium', source: 'local mock', steps }, null, 2) + '\n');
}
