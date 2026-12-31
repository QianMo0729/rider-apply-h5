import { AI_NOTICE, EMPTY_STORAGE, expect, test } from './h5.ts';
import { layoutProblems } from './layout-check.ts';

test.describe('告知同意', () => {
  test('没勾选同意不能开始，直接打开内页也会回到告知页', async ({ page, h5 }) => {
    const calls = h5.watch();
    await h5.open();
    await h5.button('开始报名').tap({ force: true });
    await expect(page.getByRole('alert')).toHaveText('先勾选上面的「同意」，才能开始。');
    for (const path of ['/chat', '/me', '/me/copy', '/stations', '/book/st-donghu', '/booking', '/nowhere']) {
      await h5.go(path);
      await expect(h5.heading('填 7 项，约面试')).toBeVisible();
      await expect(page).toHaveURL(/#\/$|\?source_channel=poster_metro_01$/);
    }
    expect(calls).toEqual([]);
    expect(await h5.storage()).toEqual(EMPTY_STORAGE);
  });

  test('勾选后又取消，仍然不能开始', async ({ page, h5 }) => {
    const calls = h5.watch();
    await h5.open();
    const box = page.getByRole('checkbox');
    await page.getByText('同意以上内容').tap();
    await expect(box).toBeChecked();
    await page.getByText('同意以上内容').tap();
    await expect(box).not.toBeChecked();
    await h5.button('开始报名').tap({ force: true });
    await expect(page.getByRole('alert')).toBeVisible();
    expect(calls).toEqual([]);
  });

  test('一屏讲清收集什么、不收集什么、用途、保存期限、权利', async ({ page, h5 }) => {
    await h5.open();
    await expect(page.locator('.terms dt')).toHaveText(['收集', '不收集', '用途', '保存', '权利']);
    for (const text of ['身份证号', '90 天', '30 天', '撤回']) await expect(page.locator('.terms')).toContainText(text);
    // The last two are what the browser's bars leave of an iPhone SE and of an older 360px Android phone.
    for (const [width, height] of [[414, 719], [390, 664], [375, 667], [375, 553], [360, 592]] as const) {
      await page.setViewportSize({ width, height });
      const overflow = await page.locator('main').evaluate((el) => el.scrollHeight - el.clientHeight);
      expect(overflow, `${width}×${height}`).toBeLessThanOrEqual(0);
      await expect(h5.button('开始报名')).toBeInViewport({ ratio: 1 });
      await expect(h5.button('不同意，打电话咨询')).toBeInViewport({ ratio: 1 });
      await expect(page.getByText('同意以上内容')).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(layoutProblems)).toEqual([]);
    }
    await h5.shot('01b-告知同意-小屏');
  });

  test('同意版本、时间、渠道按契约提交，与服务端记录和页面显示一致', async ({ page, h5 }) => {
    const calls = h5.watch();
    await h5.open('?source_channel=poster_canteen_02');
    const shownVersion = (await page.getByText(/说明版本/).textContent())!.match(/说明版本 (\S+)/)![1];
    await page.getByText('同意以上内容').tap();
    const before = Date.now();
    await h5.button('开始报名').tap();
    await expect(page.getByText('怎么称呼你？')).toBeVisible();

    const [consent, session] = calls;
    expect(consent).toMatchObject({ method: 'POST', path: '/consents' });
    expect(consent!.body).toEqual({
      consent_version: shownVersion,
      consent_at: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/),
      source_channel: 'poster_canteen_02',
    });
    const at = Date.parse(consent!.body.consent_at);
    expect(at).toBeGreaterThanOrEqual(before - 1000);
    expect(at).toBeLessThanOrEqual(Date.now());
    expect(session).toMatchObject({ method: 'POST', path: '/agent/sessions' });
    expect(session!.body).toEqual({ consent_id: expect.any(String), ...consent!.body });

    const { candidate } = (await h5.server('/candidates/me')).body;
    expect(candidate.consent_version).toBe(shownVersion);
    expect(Date.parse(candidate.consent_at)).toBe(at);
    expect(candidate.source_channel).toBe('poster_canteen_02');
    await h5.go('/me');
    await expect(page.getByText(`同意了告知内容（版本 ${shownVersion}）`)).toBeVisible();
  });

  test('不同意有出口：可以打电话，什么都不收集，也能回来', async ({ page, h5 }) => {
    const calls = h5.watch();
    await h5.open();
    await h5.button('不同意，打电话咨询').tap();
    await expect(h5.heading('不同意也没关系')).toBeVisible();
    await expect(page.getByRole('link', { name: /打电话咨询/ })).toHaveAttribute('href', 'tel:00000001807');
    expect(calls).toEqual([]);
    expect(await h5.storage()).toEqual(EMPTY_STORAGE);
    await h5.button('回去再看一遍').tap();
    await expect(h5.heading('填 7 项，约面试')).toBeVisible();
  });

  test('渠道参数缺失或被改坏时按 direct 记录，不影响报名', async ({ h5 }) => {
    const calls = h5.watch();
    await h5.begin('?source_channel=%3Cscript%3Ealert(1)%3C/script%3E');
    expect(calls[0]!.body.source_channel).toBe('direct');
  });

  test('告知内容已更新时不能用旧版本开始', async ({ page, h5 }) => {
    await page.route('**/api/v1/consents', (r) =>
      r.fulfill({ status: 409, json: { code: 'consent_version_outdated', message: '告知内容有更新，请刷新后重新阅读' } }),
    );
    await h5.open();
    await page.getByText('同意以上内容').tap();
    await h5.button('开始报名').tap();
    await expect(page.getByRole('alert')).toHaveText('告知内容有更新，请刷新后重新阅读');
    expect((await h5.storage()).local).toEqual([]);
  });

  test('开始时没网：提示后可以重试，同意时间仍是第一次点击的时间', async ({ page, h5 }) => {
    const calls = h5.watch();
    await page.route('**/api/v1/consents', (r) => r.abort());
    await h5.open();
    await page.getByText('同意以上内容').tap();
    await h5.button('开始报名').tap();
    await expect(page.getByRole('alert')).toHaveText('网络没连上，请再试一次');
    await page.unroute('**/api/v1/consents');
    await h5.button('开始报名').tap();
    await expect(page.getByText('怎么称呼你？')).toBeVisible();
    const consents = calls.filter((c) => c.path === '/consents');
    expect(consents.length).toBeGreaterThan(1);
    expect(new Set(consents.map((c) => c.body.consent_at)).size).toBe(1);
    expect(new Set(consents.map((c) => c.key)).size).toBe(1);
  });
});

test.describe('脚本没加载出来时', () => {
  test.use({ javaScriptEnabled: false });
  test('仍能看到 AI 标识、告知内容和电话', async ({ page, h5 }) => {
    await h5.open();
    await expect(page.getByText(AI_NOTICE)).toBeVisible();
    await expect(page.locator('.terms dt')).toHaveCount(5);
    await expect(page.getByText(/请在浏览器设置里打开 JavaScript，或拨打 000-0000-1807/)).toBeVisible();
  });
});
