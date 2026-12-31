import { AI_NOTICE, expect, test } from './h5.ts';

const WECHAT = ' MicroMessenger/8.0.62(0x18003e33) NetType/4G Language/zh_CN';

test.use({ serviceWorkers: 'allow' });

for (const [client, suffix] of [
  ['系统浏览器', ''],
  ['微信 UA', WECHAT],
] as const) {
  test.describe(client, () => {
    test.use({ userAgent: async ({ userAgent }, use) => use(`${userAgent}${suffix}`) });

    test('完整流程：渠道入口 → 同意 → 7 项 → 政策问答 → 选站点 → 预约 → 结果页', async ({ page, h5 }) => {
      const hosts = new Set<string>();
      page.on('request', (r) => r.url().startsWith('http') && hosts.add(new URL(r.url()).host));
      const shot = (name: string) => (suffix ? null : h5.shot(name));

      await test.step('渠道入口和告知同意', async () => {
        await h5.open('?source_channel=poster_metro_01');
        await expect(page.getByText(AI_NOTICE)).toBeVisible();
        await shot('01-告知同意');
        await page.getByText('同意以上内容').tap();
        await h5.button('开始报名').tap();
        await expect(page.getByText('你好，我是 AI 招聘助手，不是真人。')).toBeVisible();
        await h5.settled();
        await h5.progress(0);
        await shot('02-开始对话');
      });

      await test.step('7 项信息逐项收集，进度同步', async () => {
        await h5.say('王小明');
        await h5.progress(1);
        await shot('03-出生年月');
        await h5.pickBirth('1991', '5');
        await h5.progress(2);
        await h5.tap('东湖街道');
        await h5.progress(3);
        await h5.tap('全职');
        await h5.progress(4);
      });

      await test.step('中途问政策：答案带出处和提示，回来接着填', async () => {
        await h5.button('问政策').tap();
        await shot('04-常见问题');
        await h5.tap('要交押金吗');
        const card = page.locator('.policy').last();
        await expect(card).toContainText('不收押金');
        await expect(card).toContainText('出处：装备与押金说明（示例） v2.0');
        await expect(card).toContainText('仅供参考');
        await expect(page.locator('.ai.now')).toHaveText('接着填：你有电动车吗？');
        await h5.progress(4);
        await shot('05-政策回答');
      });

      await test.step('填完 7 项', async () => {
        await h5.tap('有');
        await h5.tap('马上可以');
        await h5.tap('1 到 3 年');
        await h5.progress(7);
        await expect(
          h5.button('已填 7/7：称呼、出生年月、意向区域、岗位意向、电动车、到岗时间、配送经验。点开查看或更正'),
        ).toBeVisible();
        await shot('06-填完7项');
      });

      await test.step('站点卡片有距离、在招人数、可约时间', async () => {
        await h5.openStations();
        const { stations } = (await h5.server('/stations/recommendations')).body;
        const card = page.locator('.station').first();
        await expect(card.getByRole('heading')).toHaveText(stations[0].name);
        await expect(card).toContainText(/\d+(\.\d)? 公里，在招 8 人/);
        await expect(card.getByRole('button')).toHaveText([/^明天 \d\d:00$/, /^明天 \d\d:00$/, '更多时间']);
        await shot('07-站点卡片');
        await card.getByRole('button').first().tap();
        await expect(h5.heading('选时间')).toBeVisible();
        await expect(page.getByRole('button', { name: '已满' }).first()).toBeDisabled();
        await shot('08-选时间');
      });

      await test.step('预约成功页：时间地点、导航、到站须知、站长虚拟号、改时间和取消', async () => {
        await h5.button(/^约 明天/).tap();
        await expect(h5.heading('面试约好了')).toBeVisible();
        const { booking, candidate } = (await h5.server('/candidates/me')).body;
        expect(candidate.status).toBe('booked');
        const sign = page.getByLabel('面试时间和地点');
        await expect(sign).toContainText('东湖一站');
        await expect(sign).toContainText(booking.address);
        await expect(sign).toContainText(booking.slot_start.slice(11, 16));
        const href = (await page.getByRole('link', { name: '导航去站点' }).getAttribute('href'))!;
        const target = new URL(href);
        expect(target.origin).toBe('https://uri.amap.com');
        expect(target.searchParams.get('to')).toBe(`${booking.station.lng},${booking.station.lat},东湖一站`);
        await expect(page.getByRole('link', { name: /打给站长/ })).toHaveAttribute(
          'href',
          `tel:${booking.manager_virtual_phone.replaceAll('-', '')}`,
        );
        await expect(page.locator('.steps li')).toHaveText(booking.arrival_notes);
        await expect(h5.button('改时间')).toBeVisible();
        await expect(h5.button('取消面试')).toBeVisible();
        await shot('09-预约成功');
      });

      await test.step('关掉再打开，直接回到自己的进度', async () => {
        await page.goto('/?source_channel=poster_metro_01');
        await h5.progress(7);
        await h5.button('看面试安排').last().tap();
        await expect(h5.heading('面试约好了')).toBeVisible();
      });

      expect([...hosts], '全程只访问自己的域名').toEqual([new URL(page.url()).host]);
    });
  });
}

test('6 个常见问题都有出处，不承诺收入', async ({ page, h5 }) => {
  await h5.begin();
  await h5.button('问政策').tap();
  const questions = await page.getByRole('group', { name: '常见问题' }).getByRole('button').allTextContents();
  expect(questions).toHaveLength(6);
  await h5.button('收起').tap();
  for (const [i, question] of questions.entries()) {
    await h5.button('问政策').tap();
    await h5.tap(question);
    await expect(page.locator('.policy')).toHaveCount(i + 1);
    await expect(page.locator('.policy .source').last()).toHaveText(/^出处：.+ v\d+\.\d+$/);
  }
  await expect(page.locator('.policy').first()).toContainText('不能承诺收入金额');
  await h5.progress(0);
});

test('一句话说多项、口语数字也能识别', async ({ h5 }) => {
  await h5.begin();
  await h5.say('我叫王小明，九一年十二月的，想做兼职');
  await h5.progress(3);
  const { candidate } = (await h5.server('/candidates/me')).body;
  expect(candidate).toMatchObject({ birth_ym: '1991-12', job_type: 'parttime' });
});

test('查不到依据的问题转人工，不编答案', async ({ page, h5 }) => {
  await h5.begin();
  await h5.say('你们老板是谁？');
  await expect(page.getByText('这个问题我没查到依据，不能乱说')).toBeVisible();
  await expect(page.locator('.policy')).toHaveCount(0);
  await h5.button('打电话，或留号码等回电').tap();
  await expect(h5.heading('找人工')).toBeVisible();
});

test('任何页面都能转人工，并留回电号码', async ({ page, h5 }) => {
  await h5.begin();
  await page.getByText(AI_NOTICE).tap();
  await expect(h5.heading('找人工')).toBeVisible();
  await expect(page.getByRole('link', { name: /打电话/ })).toHaveAttribute('href', 'tel:00000001807');
  await h5.button('通知专员跟进').tap();
  await expect(page.getByText('已通知专员。想接到回电')).toBeVisible();
  expect((await h5.server('/candidates/me')).body.candidate.status).toBe('handoff');

  await page.getByLabel(/手机号/).fill('1380013800');
  await h5.button('让专员打给我').tap();
  await expect(page.getByRole('alert')).toHaveText('手机号要 11 位数字，请检查');
  await page.getByLabel(/手机号/).fill('13800138000');
  await h5.button('让专员打给我').tap();
  await expect(page.getByText('已通知专员，会打给 138****8000。')).toBeVisible();
  const { candidate, masked } = (await h5.server('/candidates/me')).body;
  expect(masked.phone).toBe('138****8000');
  expect(candidate.phone_token).toMatch(/^tok_/);
  expect(JSON.stringify(await h5.saved())).not.toContain('13800138000');
});

test('未满 18 周岁礼貌终止，不再收集，可以立即删除', async ({ page, h5 }) => {
  await h5.begin();
  await h5.say(`我叫小李，${new Date().getFullYear() - 16}年5月`);
  await expect(h5.heading('要满 18 周岁才能报名')).toBeVisible();
  await h5.shot('20-未满18岁');
  await page.reload();
  for (const path of ['/chat', '/stations', '/me']) {
    await h5.go(path);
    await expect(h5.heading('要满 18 周岁才能报名')).toBeVisible();
  }
  await h5.button('现在就删除我的信息').tap();
  await h5.button('确定删除，不能恢复').tap();
  await expect(h5.heading('已撤回，信息已删除')).toBeVisible();
});
