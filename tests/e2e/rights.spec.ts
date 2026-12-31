import { readFile } from 'node:fs/promises';
import { EMPTY_STORAGE, expect, test } from './h5.ts';

test.use({ serviceWorkers: 'allow' });

test('查看：7 项、预约、同意记录和保存期限都看得到，姓名已打码', async ({ page, h5 }) => {
  await h5.register();
  await h5.book();
  await h5.go('/me');
  await expect(page.locator('.rows dt')).toHaveText([
    '称呼', '出生年月', '意向区域', '岗位意向', '电动车', '到岗时间', '配送经验', '回电号码', '面试',
  ]);
  await expect(page.locator('.rows dd')).toHaveText([
    '王**', '1991 年 5 月', '东湖街道', '全职', '有', '马上可以', '1 到 3 年', '没留（选填）', /东湖一站，明天/,
  ]);
  await expect(page.getByText(/信息保存到 \d{4}年\d+月\d+日/)).toBeVisible();
  await h5.shot('30-我的信息');
});

test('更正：7 项逐个改，服务端和页面都更新', async ({ page, h5 }) => {
  await h5.register();
  await h5.go('/me');
  const row = (label: string) => page.locator('.rows > div', { hasText: label }).locator('dd');
  const edit = (label: string) => h5.button(`更正${label}`).tap();

  await edit('称呼');
  await page.getByLabel('新的称呼').fill('李雷');
  await h5.button('保存').tap();
  await expect(row('称呼')).toHaveText('李**');

  await edit('出生年月');
  await h5.shot('31-更正出生年月');
  await page.getByLabel('出生年份').selectOption('1990');
  await page.getByLabel('出生月份').selectOption('12');
  await h5.button('保存').tap();
  await expect(row('出生年月')).toHaveText('1990 年 12 月');

  await edit('意向区域');
  await page.getByLabel('新的意向区域').fill('北门街道 8 号');
  await h5.button('保存').tap();
  await expect(row('意向区域')).toHaveText('北门街道');

  await edit('岗位意向');
  await h5.button('兼职').tap();
  await expect(row('岗位意向')).toHaveText('兼职');

  await edit('电动车');
  await h5.button('还不确定').tap();
  await expect(row('电动车')).toHaveText('还不确定');

  await edit('到岗时间');
  await page.getByLabel('或者自己写').fill('下周一');
  await h5.button('保存').tap();
  await expect(row('到岗时间')).toHaveText('下周一');

  await edit('配送经验');
  await h5.button('没做过').tap();
  await expect(row('配送经验')).toHaveText('没做过');

  const { candidate, progress } = (await h5.server('/candidates/me')).body;
  expect(candidate).toMatchObject({
    birth_ym: '1990-12', area_text: '北门街道', job_type: 'parttime', has_ebike: null, start_text: '下周一', experience_text: '没做过',
  });
  expect(progress.done).toBe(7);
});

test('更正时填错会说明原因，原内容不变', async ({ page, h5 }) => {
  await h5.register();
  await h5.go('/me/edit/name_token');
  await h5.button('保存').tap({ force: true });
  await expect(page.getByRole('alert')).toHaveText('还没写内容。');
  await page.getByLabel('新的称呼').fill('123');
  await h5.button('保存').tap();
  await expect(page.getByRole('alert')).toHaveText('称呼只能是汉字或字母，最多 20 个字');
  await h5.go('/me/edit/area_text');
  await page.getByLabel('新的意向区域').fill('8 号');
  await h5.button('保存').tap();
  await expect(page.getByRole('alert')).toHaveText('写街道或片区的名字就行');
  expect((await h5.server('/candidates/me')).body.candidate.area_text).toBe('东湖街道');
});

test('下载副本：文件内容完整，编码手机能认', async ({ page, h5 }) => {
  await h5.register();
  await h5.book();
  await h5.go('/me/copy');
  await expect(page.locator('pre')).toContainText('我的报名信息副本');
  await h5.shot('32-信息副本');
  const [download] = await Promise.all([page.waitForEvent('download'), h5.button('下载文件').tap()]);
  expect(download.suggestedFilename()).toBe('我的报名信息.txt');
  const bytes = await readFile((await download.path())!);
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const text = bytes.toString('utf8');
  for (const part of [
    '王小明', '1991年5月', '东湖街道', '全职', '马上可以', '1 到 3 年', 'poster_metro_01', '1.0.0', '东湖一站', 'AI：', '我：我叫王小明',
  ]) {
    expect(text).toContain(part);
  }
  await expect(page.getByText('手机问要不要下载，就点「下载」。')).toBeVisible();
});

test.describe('微信里', () => {
  test.use({ userAgent: async ({ userAgent }, use) => use(`${userAgent} MicroMessenger/8.0.62`) });
  test('不能存文件，改为复制全文并说明怎么下载', async ({ page, h5, context, browserName }) => {
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await h5.begin();
    await h5.say('王小明');
    await h5.go('/me/copy');
    await expect(page.getByText('微信里存不了文件')).toBeVisible();
    await expect(h5.button('下载文件')).toHaveCount(0);
    await h5.button('复制全部文字').tap();
    await expect(page.getByText('已复制，可以粘贴到聊天或备忘录里。')).toBeVisible();
    if (browserName === 'chromium') {
      expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('称呼：王小明');
    }
  });
});

test('撤回同意：服务端全部删除、令牌失效，手机上的缓存和会话清空，另一个标签页也清掉', async ({ page, h5, context }) => {
  await h5.register();
  await h5.book();
  const { session } = await h5.saved();
  const { booking } = (await h5.server('/candidates/me')).body;
  const other = await context.newPage();
  await other.goto('/');
  await expect(other.getByRole('button', { name: /^已填 7\/7/ })).toBeVisible();

  await h5.go('/me');
  await h5.button('撤回同意并删除').tap();
  await expect(page.getByText(/东湖一站 明天 .* 的面试也会取消/)).toBeVisible();
  await h5.shot('33-确认删除');
  await h5.button('先不删').tap();
  await expect(h5.heading('我的信息')).toBeVisible();
  await h5.button('撤回同意并删除').tap();
  await h5.button('确定删除，不能恢复').tap();
  await expect(h5.heading('已撤回，信息已删除')).toBeVisible();
  await expect(page.getByText(/删除回执：DEL-[0-9A-F]{8}/)).toBeVisible();
  await h5.shot('34-已删除');

  await expect.poll(() => h5.storage()).toEqual(EMPTY_STORAGE);
  for (const path of ['/candidates/me', '/candidates/me/export', `/bookings/${booking.id}`]) {
    const gone = await h5.server(path, session.token);
    expect([gone.status, gone.body.code]).toEqual([401, 'session_revoked']);
  }
  await expect(other.getByRole('heading', { name: '登记已失效' })).toBeVisible();
  await expect(other.locator('body')).not.toContainText('王小明');

  await page.goBack();
  await expect(page.locator('body')).not.toContainText('王小明');
  await page.reload();
  await expect(h5.heading('填 7 项，约面试')).toBeVisible();
  expect((await h5.storage()).local).toEqual([]);
});

test('撤回后可以重新报名，得到新的会话', async ({ page, h5 }) => {
  await h5.begin();
  await h5.say('王小明');
  const first = (await h5.saved()).session.id;
  await h5.go('/me/delete');
  await h5.button('确定删除，不能恢复').tap();
  await h5.button('重新报名').tap();
  await page.getByText('同意以上内容').tap();
  await h5.button('开始报名').tap();
  await expect(page.getByText('怎么称呼你？')).toBeVisible();
  await h5.progress(0);
  expect((await h5.saved()).session.id).not.toBe(first);
  await expect(page.locator('body')).not.toContainText('王小明');
});

test.describe('删除请求失败', () => {
  test.use({ serviceWorkers: 'block' });
  test('不谎报：说明还没删、数据还在、可以重试或打电话', async ({ page, h5 }) => {
    await h5.begin();
    await h5.say('王小明');
    await page.route('**/consents/withdraw', (r) => r.abort());
    await h5.go('/me/delete');
    await h5.button('确定删除，不能恢复').tap();
    await expect(page.getByRole('alert')).toHaveText('网络没连上，请再试一次。信息还没有删除。');
    await expect(page.getByRole('link', { name: /删不掉？打电话/ })).toBeVisible();
    expect((await h5.saved()).session).toBeTruthy();
    await page.unroute('**/consents/withdraw');
    await h5.button('确定删除，不能恢复').tap();
    await expect(h5.heading('已撤回，信息已删除')).toBeVisible();
  });
});
