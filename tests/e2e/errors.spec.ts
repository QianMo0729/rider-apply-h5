import { networkInterfaces } from 'node:os';
import { EMPTY_STORAGE, expect, test } from './h5.ts';

test('服务出错：自动重试后仍失败，保留原话并可点击重发', async ({ page, h5 }) => {
  await h5.begin();
  let broken = true;
  const keys = new Set<string>();
  await page.route('**/messages', (route) => {
    keys.add(route.request().headers()['idempotency-key']!);
    return broken ? route.fulfill({ status: 500, json: { code: 'internal_error', message: '服务出错了' } }) : route.continue();
  });
  await h5.type('王小明');
  const resend = h5.button('没发出去，点这里重发');
  await expect(resend).toBeVisible({ timeout: 10_000 });
  await h5.shot('60-发送失败');
  broken = false;
  await resend.tap();
  await h5.progress(1);
  expect(keys.size, '每次重发都用同一个幂等键').toBe(1);
});

test('登录失效：清掉本机记录，说明原因，可以重新报名', async ({ page, h5 }) => {
  await h5.begin();
  await page.route('**/messages', (r) => r.fulfill({ status: 401, json: { code: 'unauthorized', message: '登记已失效' } }));
  await h5.type('王小明');
  await expect(h5.heading('登记已失效')).toBeVisible();
  expect((await h5.storage()).local).toEqual([]);
  await h5.shot('61-登记失效');
  await h5.button('重新报名').tap();
  await expect(h5.heading('填 7 项，约面试')).toBeVisible();
});

test('身份证号、银行卡号、手机号在手机上就隐去，不发出、不保存', async ({ page, h5 }) => {
  await h5.begin();
  const calls = h5.watch();
  await h5.say('我叫王小明，身份证110101199003070011，电话138 0013 8000');
  await expect(page.locator('.me').last()).toHaveText('我叫王小明，身份证〔身份证号已隐去〕，电话〔手机号已隐去〕');
  await expect(page.getByText('身份证号已隐去。报名不需要证件号，请不要发。')).toBeVisible();
  await h5.shot('62-敏感信息隐去');
  await h5.type('6222000000000000000');
  await expect(page.getByText('银行卡号已隐去。报名不需要银行卡，请不要发。')).toBeVisible();
  const everything = JSON.stringify(calls) + JSON.stringify(await h5.saved());
  expect(everything).not.toMatch(/110101199003070011|138 ?0013 ?8000|6222000000000000000/);
  await h5.progress(1);
});

test('看不懂的回答会再问一次；怪异输入原样显示，不会被执行', async ({ page, h5 }) => {
  await h5.begin();
  const nasty = '<img src=x onerror=alert(1)>😀';
  await h5.say(nasty);
  await expect(page.locator('.me').last()).toHaveText(nasty);
  await expect(page.locator('.log img')).toHaveCount(0);
  await h5.progress(0);
  await h5.say('王小明');
  await h5.say('1991年13月');
  await expect(page.locator('.ai.now')).toHaveText('没看懂出生年月。可以这样写：1991年5月。');
  await h5.progress(1);
  await h5.button('发送').tap({ force: true });
  await expect(page.locator('.me')).toHaveCount(3); // an empty message is not sent
  await h5.say('长'.repeat(300));
  await expect(page.locator('.me').last()).toHaveText('长'.repeat(300));
});

test('连点快捷回答只发一次', async ({ page, h5 }) => {
  await h5.begin();
  await h5.say('王小明');
  await h5.pickBirth('1991', '5');
  await h5.button('东湖街道').dblclick();
  await h5.settled();
  await h5.progress(3);
  await expect(page.locator('.me', { hasText: '东湖街道' })).toHaveCount(1);
});

test('连点开始报名只建一个会话', async ({ page, h5 }) => {
  const calls = h5.watch();
  await h5.open();
  await page.getByText('同意以上内容').tap();
  await h5.button('开始报名').dblclick();
  await expect(page.getByText('怎么称呼你？')).toBeVisible();
  expect(calls.filter((c) => c.path === '/agent/sessions')).toHaveLength(1);
});

test('本机记录损坏时重新开始，不会卡死在错误页', async ({ page, h5 }) => {
  for (const damaged of ['not json', '{"session":{"token":"x"},"savedAt":9999999999999}', '[]', 'null']) {
    await h5.open();
    await page.evaluate((v) => localStorage.setItem('rider-apply', v), damaged);
    await page.reload();
    await expect(h5.heading('填 7 项，约面试')).toBeVisible();
    expect((await h5.storage()).local).toEqual([]);
  }
});

test('浏览器禁止保存数据时仍能报名，并提醒别关页面', async ({ page, h5 }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    }),
  );
  await h5.open();
  await page.getByText('同意以上内容').tap();
  await h5.button('开始报名').tap();
  await expect(page.getByText('这个浏览器存不了进度，中途请别关页面。')).toBeVisible();
  await h5.say('王小明');
  await h5.progress(1);
});

test.describe('手机连电脑的局域网地址（http，浏览器视为不安全）', () => {
  const address = Object.values(networkInterfaces())
    .flat()
    .find((n) => n?.family === 'IPv4' && !n.internal)?.address;
  const { port } = new URL(process.env.H5_ORIGIN ?? 'http://localhost:8080');
  test.use({ baseURL: `http://${address}:${port || 80}` });
  test.skip(!address, '这台机器没有局域网地址');

  test('报名、预约、删除都能走完，语音提示改用打字', async ({ page, h5 }) => {
    await h5.register();
    expect(await page.evaluate(() => [isSecureContext, typeof crypto.randomUUID])).toEqual([false, 'undefined']);
    await h5.button('说话').tap();
    await expect(page.getByText('这个浏览器不支持语音，请打字。')).toBeVisible();
    await h5.book();
    await h5.go('/me/delete');
    await h5.button('确定删除，不能恢复').tap();
    await expect(h5.heading('已撤回，信息已删除')).toBeVisible();
    expect(await h5.storage()).toEqual(EMPTY_STORAGE);
  });
});

test('页面返回安全响应头，接口数据不缓存', async ({ page, h5 }) => {
  const res = (await h5.open())!;
  const headers = res.headers();
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['cache-control']).toBe('no-cache');
  const script = await page.locator('script[type=module]').getAttribute('src');
  const asset = await page.request.get(script!);
  expect(asset.headers()['cache-control']).toContain('immutable');
  expect(asset.headers()['content-encoding']).toBe('gzip');
  expect((await page.request.get('/assets/app-old.js')).status()).toBe(404);
  const missing = await page.request.get('/api/v1/nowhere');
  expect([missing.status(), (await missing.json()).code]).toEqual([404, 'not_found']);
});
