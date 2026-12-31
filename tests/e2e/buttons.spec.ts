import { expect, test, type H5 } from './h5.ts';

// The other specs often jump to a page by its address. Here every button that leads somewhere is really pressed.

const press = async (h5: H5, button: string | RegExp, arrivesAt: string) => {
  await h5.button(button).tap();
  await expect(h5.heading(arrivesAt)).toBeVisible();
};

test('对话页的按钮都通到该去的页面，返回后对话还在', async ({ page, h5 }) => {
  await h5.begin();
  await h5.say('我叫王小明，1991年5月');
  for (const [button, title] of [[/^已填 2\/7/, '我的信息'], ['我的信息', '我的信息'], ['转人工', '找人工']] as const) {
    await press(h5, button, title);
    await h5.button('返回').tap();
    await h5.progress(2);
    await expect(page.locator('.me').first()).toHaveText('我叫王小明，1991年5月');
  }
  await press(h5, '转人工', '找人工');
  await h5.button('回去接着填').tap();
  await h5.progress(2);
});

test('我的信息页：没填的都能去填，其他按钮都通到该去的页面', async ({ h5 }) => {
  await h5.begin();
  for (const field of ['称呼', '出生年月', '意向区域', '岗位意向', '电动车', '到岗时间', '配送经验']) {
    await press(h5, '我的信息', '我的信息');
    await h5.button(`去填${field}`).tap();
    await expect(h5.input).toBeVisible();
  }
  await press(h5, '我的信息', '我的信息');
  await h5.button('去约面试').tap();
  await expect(h5.input).toBeVisible();

  await press(h5, '我的信息', '我的信息');
  for (const [button, title] of [['填写或更正回电号码', '找人工'], ['下载信息副本', '我的信息副本'], ['联系人工', '找人工']] as const) {
    await press(h5, button, title);
    await press(h5, '返回', '我的信息');
  }
  await press(h5, '撤回同意并删除', '撤回同意并删除');
  await press(h5, '想留底？先下载信息副本', '我的信息副本');
  await press(h5, '返回', '撤回同意并删除');
  await press(h5, '先不删', '我的信息');
});

test('预约后的按钮：导航、打给站长、复制地址、查看安排都有效', async ({ page, h5, context, browserName }) => {
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await h5.register();
  await h5.openStations();
  await h5.button('更多时间').first().tap();
  await expect(h5.button(/已满$/).first()).toBeDisabled();
  await page.locator('.day').first().getByRole('button', { name: /剩/ }).first().tap();
  await press(h5, /^约 /, '面试约好了');

  await expect(page.getByRole('link', { name: '导航去站点' })).toHaveAttribute('href', /^https:\/\/uri\.amap\.com\/navigation\?to=1\d\d\.\d+,\d\d\.\d+/);
  await expect(page.getByRole('link', { name: /^打给站长/ })).toHaveAttribute('href', /^tel:\d{11}$/);
  await h5.button('地图打不开？复制地址').tap();
  await expect(page.getByText('地址已复制')).toBeVisible();
  if (browserName === 'chromium') expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('东湖一站 东湖街道示例路 1 号');

  await h5.button('返回').tap();
  await press(h5, '我的信息', '我的信息');
  await press(h5, '查看面试安排', '面试约好了');
});
