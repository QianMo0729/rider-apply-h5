import type { Page } from '@playwright/test';
import { EMPTY_STORAGE, expect, test, type H5 } from './h5.ts';

const texts = async (h5: H5) => (await h5.saved()).messages.map((m: { text: string }) => m.text) as string[];
const received = async (h5: H5, text: string) =>
  (await h5.server('/candidates/me/export')).body.messages.filter((m: { text: string }) => m.text === text).length;

test.describe('断网 10 秒', () => {
  test.use({ serviceWorkers: 'allow' });

  test('恢复后会话、进度、聊天记录都在；断网时写的话自动补发，只发一次', async ({ page, h5, context }) => {
    await h5.begin();
    await h5.say('王小明');
    await h5.pickBirth('1991', '5');
    await h5.progress(2);
    const before = { session: (await h5.saved()).session.id, texts: await texts(h5) };

    await context.setOffline(true);
    const cut = Date.now();
    await expect(page.getByText('网络断了，已填的都在。连上后自动继续。')).toBeVisible();
    await h5.type('东湖街道');
    await expect(page.getByText('还没发出，连上网自动发')).toBeVisible();
    await h5.progress(2);
    await h5.shot('40-断网中');
    await page.waitForTimeout(10_000 - (Date.now() - cut));
    expect(await received(h5, '东湖街道')).toBe(0);
    const seconds = (Date.now() - cut) / 1000;
    await context.setOffline(false);

    await expect(page.getByText('想做全职还是兼职？')).toBeVisible();
    await h5.progress(3);
    await h5.shot('41-恢复后');
    expect(seconds).toBeGreaterThanOrEqual(10);
    test.info().annotations.push({ type: '断网时长', description: `${seconds.toFixed(1)} 秒` });
    const after = await h5.saved();
    expect(after.session.id).toBe(before.session);
    expect((await texts(h5)).slice(0, before.texts.length)).toEqual(before.texts);
    expect(after.messages.some((m: { state: string }) => m.state === 'queued')).toBe(false);
    expect(await received(h5, '东湖街道')).toBe(1);
    await expect(page.getByText('网络断了')).toHaveCount(0);

    await h5.tap('全职'); // and the conversation simply goes on
    await h5.progress(4);
  });

  test('断网时刷新或重新打开，页面照样能用，恢复后接着填', async ({ page, h5, context }) => {
    await h5.begin();
    await h5.say('王小明');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await context.setOffline(true);
    const cut = Date.now();
    await page.reload();
    await h5.progress(1);
    await expect(page.locator('.me')).toHaveText('王小明');
    await h5.type('1991年5月');
    await page.waitForTimeout(10_000 - (Date.now() - cut));
    await context.setOffline(false);
    await h5.progress(2);
    expect(await received(h5, '1991年5月')).toBe(1);
  });

  const saved = (page: Page) => expect.poll(() => page.evaluate(async () => !!(await caches.match('/')))).toBe(true);

  test('同意之前不存离线页面；撤回时清掉，重新报名又会存好', async ({ page, h5, context }) => {
    await h5.open();
    await page.waitForLoadState('networkidle');
    expect(await h5.storage()).toEqual(EMPTY_STORAGE);
    await h5.begin();
    await saved(page);
    await h5.go('/me/delete');
    await h5.button('确定删除，不能恢复').tap();
    await expect(h5.heading('已撤回，信息已删除')).toBeVisible();
    await expect.poll(() => h5.storage()).toEqual(EMPTY_STORAGE);

    await h5.button('重新报名').tap();
    await page.getByText('同意以上内容').tap();
    await h5.button('开始报名').tap();
    await h5.say('李小红');
    await saved(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.me')).toHaveText('李小红');
  });

  // Found in real Mobile Safari (tests/ios): the worker was alive but its cache was gone, and it never refilled.
  test('离线页面丢了会自动补存', async ({ page, h5, context }) => {
    await h5.begin();
    await saved(page);
    await page.evaluate(async () => {
      for (const key of await caches.keys()) await caches.delete(key);
    });
    await page.reload();
    await saved(page);
    await context.setOffline(true);
    await page.reload();
    await h5.progress(0);
  });
});

test('消息已送达、回复在断网中丢失：恢复后补回回复，服务端只记一次', async ({ page, h5 }) => {
  await h5.begin();
  let down = true;
  let delivered = 0;
  await page.route('**/api/v1/**', async (route) => {
    if (!down) return route.continue();
    if (!delivered++) await route.fetch();
    await route.abort();
  });
  await h5.type('王小明');
  await expect(page.getByText('网络断了，已填的都在')).toBeVisible(); // no offline event here: the app noticed by itself
  await page.waitForTimeout(10_000);
  expect(await received(h5, '王小明')).toBe(1);
  await h5.progress(0);
  down = false;
  await h5.progress(1);
  await expect(page.getByText('王小明，你好。你是哪年哪月出生的？')).toBeVisible();
  expect(await received(h5, '王小明')).toBe(1);
  await expect(page.locator('.me')).toHaveCount(1);
});

test('断网时连写几句，恢复后按顺序补发', async ({ page, h5, context }) => {
  await h5.begin();
  await context.setOffline(true);
  for (const text of ['王小明', '1991年5月', '东湖街道']) await h5.type(text);
  await expect(page.getByText('还没发出，连上网自动发')).toHaveCount(3);
  await context.setOffline(false);
  await h5.progress(3);
  const { messages } = (await h5.server('/candidates/me/export')).body;
  const mine = messages.filter((m: { role: string }) => m.role === 'user').map((m: { text: string }) => m.text);
  expect(mine).toEqual(['开始报名', '王小明', '1991年5月', '东湖街道']);
});

test('连着公共 Wi-Fi 但没登录（返回登录页）也算断网，不丢内容', async ({ page, h5 }) => {
  await h5.begin();
  await page.route('**/api/v1/**', (r) => r.fulfill({ contentType: 'text/html', body: '<html>请登录 Wi-Fi</html>' }));
  await h5.type('王小明');
  await expect(page.getByText('网络断了，已填的都在')).toBeVisible();
  await page.unroute('**/api/v1/**');
  await h5.progress(1);
});

test('回复很慢时先安抚再等，不会当成失败', async ({ page, h5 }) => {
  await h5.begin();
  await page.route('**/messages', async (route) => {
    await new Promise((r) => setTimeout(r, 7000));
    await route.continue();
  });
  await h5.type('王小明');
  await expect(page.getByText('正在回复…')).toBeVisible();
  await expect(page.getByText('网络有点慢，还在等回复…')).toBeVisible();
  await expect(page.getByRole('button', { name: /^已填 1\/7/ })).toBeVisible({ timeout: 10_000 });
});

test('断网时预约、更正、删除都会说明没成功，恢复后能重试', async ({ page, h5, context }) => {
  await h5.register();
  await h5.openStations();
  await page.locator('.station').first().getByRole('button').first().tap();
  await context.setOffline(true);
  await h5.button(/^约 /).tap();
  await expect(page.getByRole('alert')).toHaveText('网络没连上，请再试一次');
  await h5.go('/me/edit/job_type');
  await h5.button('兼职').tap();
  await expect(page.getByRole('alert')).toHaveText('网络没连上，请再试一次');
  await h5.go('/me/delete');
  await h5.button('确定删除，不能恢复').tap();
  await expect(page.getByRole('alert')).toContainText('信息还没有删除');
  await context.setOffline(false);
  const { candidate, booking } = (await h5.server('/candidates/me')).body;
  expect([candidate.job_type, booking]).toEqual(['fulltime', null]);
  await h5.go('/me/edit/job_type');
  await h5.button('兼职').tap();
  await expect.poll(async () => (await h5.server('/candidates/me')).body.candidate.job_type).toBe('parttime');
});
