import { registered } from '../contract/client.ts';
import { expect, test, type H5 } from './h5.ts';

const booking = async (h5: H5) => (await h5.server('/candidates/me')).body.booking;
const quota = async (h5: H5, id: string) =>
  (await h5.server('/stations/recommendations')).body.stations.find((s: { id: string }) => s.id === id).open_quota;

test('改时间：旧时段释放，新时段占用，结果页更新', async ({ page, h5 }) => {
  await h5.register();
  await h5.book();
  const old = await booking(h5);
  await h5.button('改时间').tap();
  await expect(h5.heading('改时间')).toBeVisible();
  await expect(page.getByText('现在约的是 东湖一站')).toBeVisible();
  await page.locator('.day').nth(1).getByRole('button').nth(1).tap();
  await h5.button(/^改到 后天 .* 14:00$/).tap();
  await expect(h5.heading('面试约好了')).toBeVisible();
  await expect(page.locator('.sign-time')).toHaveText('14:00');
  await h5.shot('10-改时间后');

  const now = await booking(h5);
  expect(now.id).toBe(old.id);
  expect(now.slot_start).not.toBe(old.slot_start);
  expect(await quota(h5, 'st-donghu')).toBe(7); // 8 places, one taken: the old slot was given back
  await h5.button('返回').tap();
  await expect(page.getByText(/^面试已改到：东湖一站 后天/)).toBeVisible();
});

test('改约可以换到另一个站点', async ({ page, h5 }) => {
  await h5.register();
  await h5.book();
  await h5.button('改时间').tap();
  await h5.button('换个站点').tap();
  await page.locator('.station', { hasText: '北门站' }).getByRole('button', { name: '更多时间' }).tap();
  await page.locator('.day').nth(2).getByRole('button').first().tap();
  await h5.button(/^改到 /).tap();
  await expect(page.getByLabel('面试时间和地点')).toContainText('北门站');
  expect(await quota(h5, 'st-donghu')).toBe(8);
  expect(await quota(h5, 'st-beimen')).toBe(4);
});

test('取消要再确认一次；取消后名额释放，可以重新约', async ({ page, h5 }) => {
  await h5.register();
  await h5.book();
  await h5.button('取消面试').tap();
  await expect(page.getByText(/^取消 明天 .* 的面试？$/)).toBeVisible();
  await h5.shot('11-确认取消');
  await h5.button('不取消').tap();
  expect((await booking(h5)).status).toBe('booked');

  await h5.button('取消面试').tap();
  await h5.button('确定取消').tap();
  await expect(h5.heading('面试已取消')).toBeVisible();
  await h5.shot('12-已取消');
  expect(await booking(h5)).toBeNull();
  expect(await quota(h5, 'st-donghu')).toBe(8);

  await h5.button('重新约一个').tap();
  await page.locator('.station').first().getByRole('button').first().tap();
  await h5.button(/^约 /).tap();
  await expect(h5.heading('面试约好了')).toBeVisible();
  expect((await booking(h5)).status).toBe('booked');
});

test('连点两下只约一次', async ({ page, h5 }) => {
  await h5.register();
  await h5.openStations();
  await page.locator('.station').first().getByRole('button').first().tap();
  const calls = h5.watch();
  await h5.button(/^约 /).dblclick();
  await expect(h5.heading('面试约好了')).toBeVisible();
  expect(calls.filter((c) => c.path === '/bookings')).toHaveLength(1);
  expect(await quota(h5, 'st-donghu')).toBe(7);
});

test('预约成功但回复丢了：自动重试拿到同一个预约，不会约两次', async ({ page, h5 }) => {
  await h5.register();
  await h5.openStations();
  let lost = 0;
  await page.route('**/api/v1/bookings', async (route) => {
    if (lost++) return route.continue();
    await route.fetch(); // the server books
    await route.abort(); // the phone never hears about it
  });
  const calls = h5.watch();
  await page.locator('.station').first().getByRole('button').first().tap();
  await h5.button(/^约 /).tap();
  await expect(h5.heading('面试约好了')).toBeVisible();
  const posts = calls.filter((c) => c.path === '/bookings');
  expect(posts.length).toBe(2);
  expect(new Set(posts.map((c) => c.key)).size).toBe(1);
  expect(await quota(h5, 'st-donghu')).toBe(7);
});

test('选中的时间被别人约满：说明原因、刷新时段、可以改选', async ({ page, h5, ns }) => {
  await h5.register();
  await h5.openStations();
  const { stations } = (await h5.server('/stations/recommendations')).body;
  const slot = stations[0].slots.find((s: { remaining: number }) => s.remaining > 0).slot_start;
  await page.locator('.station').first().getByRole('button').first().tap();
  const others = await Promise.all([1, 2, 3].map(() => registered(ns)));
  for (const o of others) await o.api('POST', '/bookings', { station_id: stations[0].id, slot_start: slot });

  await h5.button(/^约 /).tap();
  await expect(page.getByRole('alert')).toHaveText('这个时间刚被约满，换一个吧');
  await expect(h5.button('先选一个时间')).toBeVisible();
  await expect(page.locator('.day').first().getByRole('button').first()).toHaveText(/已满/);
  await h5.shot('13-时段被约满');
  await page.locator('.day').nth(1).getByRole('button').first().tap();
  await h5.button(/^约 后天/).tap();
  await expect(h5.heading('面试约好了')).toBeVisible();
});

test('没选时间就点提交，会提示先选', async ({ page, h5 }) => {
  await h5.register();
  await h5.openStations();
  await page.locator('.station').first().getByRole('button', { name: '更多时间' }).tap();
  const calls = h5.watch();
  await h5.button('先选一个时间').tap({ force: true });
  await expect(page.getByRole('alert')).toHaveText('先选一个时间。');
  expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
});

test('7 项没填完时，直接打开预约页也约不了', async ({ page, h5 }) => {
  await h5.begin();
  await h5.go('/book/st-donghu');
  await page.locator('.day').nth(1).getByRole('button').first().tap();
  await h5.button(/^约 /).tap();
  await expect(page.getByRole('alert')).toHaveText('先把 7 项信息填完再约面试');
});

test('站点加载失败可以重试；附近没站点时可以问人工，或换个区域重新找', async ({ page, h5 }) => {
  await h5.register();
  let mode: 'error' | 'empty' | 'ok' = 'error';
  await page.route('**/stations/recommendations', (route) => {
    if (mode === 'error') return route.fulfill({ status: 500, json: { code: 'internal_error', message: '服务出错了' } });
    if (mode === 'empty') return route.fulfill({ json: { origin_text: '东湖街道', stations: [] } });
    return route.continue();
  });
  await h5.tap('选站点约面试');
  await expect(page.getByText('站点没加载出来。')).toBeVisible();
  await h5.shot('14-站点加载失败');
  mode = 'empty';
  await h5.button('重新加载').tap();
  await expect(page.getByText('「东湖街道」附近暂时没有招人的站点。')).toBeVisible();
  await h5.shot('15-附近没有站点');
  await h5.button('问问人工').tap();
  await expect(h5.heading('找人工')).toBeVisible();
  await h5.button('返回').tap();
  await h5.button('换个区域').tap();
  await expect(h5.heading('更正意向区域')).toBeVisible();
  mode = 'ok';
  await page.getByLabel('新的意向区域').fill('北门街道');
  await h5.button('保存').tap();
  await expect(page.locator('.station h2').first()).toHaveText('北门站');
});
