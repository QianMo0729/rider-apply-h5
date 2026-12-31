import { createHash } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { expect, H5, test } from './h5.ts';
import { layoutProblems } from './layout-check.ts';

const SCREENS = [
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
];

/**
 * The three ways text gets enlarged on phones, simulated. The last two rewrite the page's own style sheet before it is parsed,
 * so the app sees them from the first frame, as it would on a phone.
 */
const rem = (percent: number) => (css: string) => `${css}html{font-size:${percent}%}`;
const TEXT = {
  '100%': null,
  // Page zoom in Safari and Chrome: the page is laid out for a narrower screen and then drawn larger.
  '150%页面缩放': 'zoom' as const,
  // The iPhone's text size, which src/boot.js follows, and the browser's font size setting: everything sized in rem grows.
  '150%系统字号': rem(150),
  // WeChat and Android WebView: only the letters grow, boxes and spacing keep their size.
  '150%微信字号': (css: string) =>
    css
      .replace(/font-size:([\d.]*\.?\d+)rem/g, (_, n) => `font-size:${Number(n) * 1.5}rem`)
      .replace(/font:400 ([\d.]+)rem/, (_, n) => `font:400 ${Number(n) * 1.5}rem`),
};

const sha = (text: string) => createHash('sha256').update(text).digest('base64');

async function enlarge(page: Page, { width, height }: { width: number; height: number }, change: (typeof TEXT)[keyof typeof TEXT]) {
  await page.setViewportSize({ width, height });
  if (!change) return;
  if (change === 'zoom') {
    // Measured in iOS 27 Safari at 150%: a 390px screen reports a 260px page and a scale of 1.5.
    await page.setViewportSize({ width: Math.round(width / 1.5), height: Math.round(height / 1.5) });
    await page.addInitScript(() => Object.defineProperty(VisualViewport.prototype, 'scale', { get: () => 1.5 }));
    return;
  }
  await page.route(
    (url) => url.pathname === '/' || url.pathname === '/en/',
    async (route) => {
      const response = await route.fetch();
      const html = await response.text();
      const css = html.match(/<style>([\s\S]*?)<\/style>/)![1]!;
      const bigger = change(css);
      const body = html.replace(css, () => bigger).replace(sha(css), sha(bigger));
      expect(body, '样式和安全策略都换成放大后的版本').toContain(sha(bigger));
      await route.fulfill({ response, body });
    },
  );
}

const folder = (width: number, text: string) => `${width}-${text.replace('%', '')}`;

/** A disappearing scroll cue must never move a destructive action under an applicant's finger. */
async function scrollToLastAction(button: Locator) {
  const before = await button.evaluate((el) => {
    const box = el.closest('.page')!;
    const hasCue = !!box.nextElementSibling?.matches('.below');
    if (!hasCue || box.scrollHeight <= box.clientHeight) return null;
    box.scrollTop = box.scrollHeight;
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  });
  if (!before) return;
  await expect(button.page().locator('.below').filter({ hasText: /下面还有|Scroll for more/ })).toHaveCount(0);
  await expect(button).toBeInViewport({ ratio: 0.99 });
  const after = await button.evaluate((el, point) => {
    const rect = el.getBoundingClientRect();
    const center = rect.top + rect.height / 2;
    return { drift: Math.abs(center - point.y), sameTarget: el.contains(document.elementFromPoint(point.x, point.y)) };
  }, before);
  expect(after.drift, 'Footer action moved after scrolling').toBeLessThanOrEqual(1);
  expect(after.sameTarget, 'The original tap point still belongs to the intended action').toBe(true);
}

/** Goes through every screen and state once, checking and photographing each. */
async function tour(h5: H5, look: (name: string) => Promise<void>, en = false) {
  const { page } = h5;
  const l = (zh: string, english: string) => en ? english : zh;
  h5.english = en;
  const agreement = page.getByText(l('同意以上内容', 'I’ve read and agree'));
  const checkbox = page.getByRole('checkbox');
  async function readToEnd() {
    // Both visits start at the top. Finish scrolling before a single tap on the label.
    await expect(agreement).toBeVisible();
    await page.locator('.page').evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await expect(page.getByText(l('下面还有，往下滑', 'Scroll for more'))).toHaveCount(0);
    await expect(agreement).toBeInViewport({ ratio: 0.99 });
    await expect(checkbox).not.toBeChecked();
  }
  await h5.open();
  await look(l('01-告知同意', '01-consent'));
  await readToEnd();
  await h5.button(l('开始报名', 'Start application')).tap({ force: true });
  await expect(page.getByText(l('先勾选上面的「同意」，才能开始。', 'Check the consent box to start.'))).toBeVisible();
  await look(l('02-没勾选同意', '02-consent-error'));
  await h5.button(l('不同意，打电话咨询', 'Decline and call us')).tap();
  await look(l('03-不同意', '03-declined'));
  await h5.button(l('回去再看一遍', 'Read the notice again')).tap();
  await readToEnd();
  await agreement.tap();
  await expect(checkbox).toBeChecked();
  await h5.button(l('开始报名', 'Start application')).tap();
  await expect(page.getByText(l('怎么称呼你？', 'What should I call you?'))).toBeVisible();
  await h5.settled();
  await look(l('04-开始对话', '04-welcome'));
  await h5.say(l('王小明', 'Alex'));
  await look(l('05-出生年月', '05-birth-month'));
  await h5.pickBirth('1991', '5');
  await look(l('06-快捷回答', '06-quick-replies'));
  await h5.button(l('问政策', 'Policies')).tap();
  await look(l('07-常见问题', '07-questions'));
  await h5.tap(l('没有车行吗', 'Can I rent a bike?'));
  await look(l('08-政策回答', '08-policy-answer'));
  for (const answer of [l('东湖街道', 'East Lake'), l('还没想好', 'Undecided'), l('还不确定', 'Not sure'), l('一个月内', 'Within a month')]) await h5.tap(answer);
  await look(l('09-配送经验', '09-experience'));
  await h5.tap(l('不到 1 年', 'Under 1 year'));
  await look(l('10-填完7项', '10-complete'));
  await h5.say(l('你们老板是谁？', 'Who owns this company?'));
  await look(l('11-转人工提示', '11-handoff'));
  await h5.openStations();
  await look(l('12-站点卡片', '12-stations'));
  await h5.button(en ? /^View all/ : /^看全部/).tap();
  await look(l('13-全部站点', '13-all-stations'));
  await page.locator('.station').first().getByRole('button', { name: l('更多时间', 'More times') }).tap();
  await look(l('14-选时间', '14-pick-time'));
  await page.locator('.day').first().getByRole('button').first().tap();
  await look(l('15-已选时间', '15-confirm-time'));
  await h5.button(en ? /^Book / : /^约 /).tap();
  await expect(h5.heading(l('面试约好了', 'Interview booked'))).toBeVisible();
  await look(l('16-预约成功', '16-booked'));
  await h5.button(l('取消面试', 'Cancel interview')).tap();
  await look(l('17-确认取消', '17-cancel-prompt'));
  const calls = h5.watch();
  const keep = h5.button(l('不取消', 'Keep interview'));
  await scrollToLastAction(keep);
  await keep.tap();
  await expect(h5.button(l('取消面试', 'Cancel interview'))).toBeVisible();
  expect((await h5.server('/candidates/me')).body.booking?.status).toBe('booked');
  expect(calls.filter(({ path }) => path.endsWith('/cancel'))).toHaveLength(0);
  await h5.go('/human');
  await page.getByLabel(en ? /Mobile number/ : /手机号/).fill('138');
  await h5.button(l('让专员打给我', 'Request a callback')).tap();
  await expect(page.getByRole('alert')).toBeVisible();
  await look(l('18-找人工', '18-call'));
  await h5.go('/me');
  await expect(page.getByText(en ? /Retained until/ : /信息保存到/)).toBeVisible();
  await look(l('19-我的信息', '19-my-info'));
  await h5.go('/me/edit/birth_ym');
  await look(l('20-更正出生年月', '20-edit-birth'));
  await h5.go('/me/edit/start_text');
  await look(l('21-更正到岗时间', '21-edit-start'));
  await h5.go('/me/edit/name_token');
  await look(l('22-更正称呼', '22-edit-name'));
  await h5.go('/me/copy');
  await expect(page.locator('pre')).toBeVisible();
  await look(l('23-信息副本', '23-copy'));
  await h5.go('/me/delete');
  await look(l('24-确认删除', '24-withdraw'));
  const keepData = h5.button(l('先不删', 'Keep my data'));
  await scrollToLastAction(keepData);
  await keepData.tap();
  await expect(page.getByRole('heading', { name: l('我的信息', 'My info'), exact: true })).toBeVisible();
  expect((await h5.server('/candidates/me')).status).toBe(200);
  expect(calls.filter(({ path }) => path.endsWith('/withdraw'))).toHaveLength(0);
  await h5.go('/booking');
  await h5.button(l('取消面试', 'Cancel interview')).tap();
  await h5.button(l('确定取消', 'Yes, cancel')).tap();
  await expect(h5.heading(l('面试已取消', 'Interview cancelled'))).toBeVisible();
  await look(l('25-已取消', '25-cancelled'));
  await h5.go('/chat');
  await page.context().setOffline(true);
  await h5.type(l('面试要带什么', 'What should I bring?'));
  await expect(page.getByText(l('还没发出，连上网自动发', 'Will send when online'))).toBeVisible();
  await expect(page.getByText(l('网络断了，已填的都在。连上后自动继续。', 'Offline. Progress saved. Reconnecting…'))).toBeVisible();
  await look(l('26-断网', '26-offline'));
  await page.context().setOffline(false);
  await expect(page.locator('.policy').last()).toContainText(l('带身份证原件', 'Bring your original ID'));
  await h5.go('/me/delete');
  await h5.button(l('确定删除，不能恢复', 'Delete permanently')).tap();
  await expect(h5.heading(l('已撤回，信息已删除', 'Your data was deleted'))).toBeVisible();
  await look(l('27-已删除', '27-deleted'));
}

const TOURS = [
  ...SCREENS.flatMap((screen) => Object.entries(TEXT).map(([text, change]) => ({ ...screen, text, change }))),
  // The iPhone's setting has steps in between: 19, 21 and 23 points instead of 17. The narrowest screen is the hardest.
  ...[112, 124, 135].map((percent) => ({ ...SCREENS[0]!, text: `${percent}%系统字号`, change: rem(percent) })),
];
for (const { width, height, text, change, en } of TOURS.flatMap((tour) =>
  [false, true].map((en) => ({ ...tour, en })))) {
  const sizeName = text.replace('页面缩放', ' zoom').replace('微信字号', ' WeChat text').replace('系统字号', ' system text');
  const screen = en ? `en/${width}-${sizeName.replace('%', '').replaceAll(' ', '-')}` : folder(width, text);
  test(en ? `English ${width}px ${sizeName}, 27 screens with AI notice and no clipping` : `${width}px 宽、${text}：27 个画面无溢出、重叠、裁切，AI 标识始终可见`, async ({ page, h5 }, info) => {
    await enlarge(page, { width, height }, change);
    const found: string[] = [];
    let screens = 0;
    await tour(h5, async (name) => {
      screens++;
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      for (const problem of await page.evaluate(layoutProblems)) found.push(`${name}：${problem}`);
      if (en) {
        const text = await page.locator('#root').evaluate((root) => [
          (root as HTMLElement).innerText,
          ...Array.from(root.querySelectorAll('[aria-label], [placeholder], [title]'), (el) =>
            ['aria-label', 'placeholder', 'title'].map((attr) => el.getAttribute(attr) ?? '').join(' ')),
        ].join('\n'));
        const untranslated = text.match(/.{0,12}[\u4e00-\u9fff，。：、；《》].{0,12}/);
        if (untranslated) found.push(`${name} untranslated: ${untranslated[0]}`);
      }
      h5.picturing = true;
      const path = `reports/screenshots/${info.project.name}/${screen}/${name}.png`;
      await page.screenshot({ path, caret: 'initial' });
      h5.picturing = false;
    }, en);
    expect(found).toEqual([]);
    expect(screens).toBe(27);
    // Compared with the width of the screen, which is what counts as large.
    const size = await page.locator('.ai-bar').evaluate((el) => parseFloat(getComputedStyle(el).fontSize) / innerWidth);
    expect(size * width, '文字确实放大了').toBeCloseTo((16 * parseInt(text)) / 100, 0);
  });
}

// Both seen in real Mobile Safari at 150%. The page stayed taller than the screen, so the agree box could not be
// reached at all. And the list ended exactly at the edge of the screen, with nothing to say that there was more.
for (const [text, change] of Object.entries(TEXT).slice(1)) {
  test(`${text}：按钮在屏幕外时提示往下滑，滑得到，能同意并开始`, async ({ page, h5 }) => {
    const hint = page.getByText('下面还有，往下滑');
    await page.setViewportSize({ width: 375, height: 553 }); // iPhone SE, less Safari's own bars
    await h5.open();
    await expect(h5.button('开始报名')).toBeInViewport({ ratio: 1 });
    await expect(hint).toHaveCount(0);

    await enlarge(page, { width: 375, height: 553 }, change);
    await page.reload();
    await expect(hint).toBeInViewport({ ratio: 1 });
    await expect(h5.button('开始报名')).not.toBeInViewport();
    await expect(async () => {
      await hint.tap({ timeout: 500 });
      await expect(hint).toHaveCount(0, { timeout: 700 });
    }).toPass();
    await expect(page.getByText('同意以上内容')).toBeInViewport({ ratio: 1 });
    const box = page.locator('.page');
    await page.getByText('回到顶部').tap();
    await expect.poll(() => box.evaluate((el) => el.scrollTop)).toBe(0);
    await expect(hint).toBeInViewport({ ratio: 1 });
    await box.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await expect(hint).toHaveCount(0);
    await expect(page.getByRole('checkbox')).not.toBeChecked();
    await page.getByText('同意以上内容').tap();
    await h5.button('开始报名').tap();
    await expect(page.getByText('怎么称呼你？')).toBeVisible();
  });
}

// The same in the conversation, seen with the iPhone's own text size: half of the quick answers were below the edge.
test('对话里放不下时也提示往下滑；自己往回翻看时不会被拉回来', async ({ page, h5 }) => {
  const hint = page.getByText('下面还有，往下滑');
  await enlarge(page, { width: 390, height: 560 }, TEXT['150%系统字号']);
  await h5.begin();
  await h5.say('我叫王小明，1991年5月');
  await expect(hint).toBeInViewport({ ratio: 1 });
  await expect(h5.button('南市街道')).not.toBeInViewport({ ratio: 1 });
  await hint.tap();
  await expect(hint).toHaveCount(0);
  await expect(h5.button('南市街道')).toBeInViewport({ ratio: 1 });

  const log = page.locator('.log');
  await log.evaluate((el) => (el.scrollTop = 0));
  await expect(hint).toBeVisible(); // this makes the conversation a little shorter, which must not move it
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await log.evaluate((el) => el.scrollTop)).toBe(0);
  await h5.tap('南市街道');
  await h5.progress(3);
});

// Also seen in real Mobile Safari: the page kept its normal layout, and the label ran into the button below it.
test('放大已经打开的页面，也会换成大字版面', async ({ page, h5 }) => {
  await page.addInitScript(() => window.addEventListener('resize', (e) => e.stopImmediatePropagation(), true));
  await page.setViewportSize({ width: 390, height: 699 });
  await h5.open();
  await expect(h5.button('开始报名')).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 260, height: 466 });
  await expect(page.getByText('下面还有，往下滑')).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(layoutProblems)).toEqual([]);

  const agree = page.locator('.agree');
  await agree.evaluate((el) => (el.style.height = '44px'));
  expect((await page.evaluate(layoutProblems)).join()).toContain('上下顶出');
  await agree.evaluate((el) => {
    el.style.height = '';
    for (const holder of [el, el.closest<HTMLElement>('.foot')!]) holder.style.position = 'static';
  });
  expect((await page.evaluate(layoutProblems)).join()).toContain('勾选框和文字分开了');
});

test('两指放大页面时版面不动，缩回来照常', async ({ page, h5 }) => {
  await page.addInitScript(() => {
    let part = 1; // how much of the page is visible
    const view = Object.defineProperties(new EventTarget(), {
      width: { get: () => innerWidth * part },
      height: { get: () => innerHeight * part },
      offsetTop: { get: () => (part < 1 ? 80 : 0) },
      scale: { get: () => 1 / part },
    });
    Object.defineProperty(window, 'visualViewport', { value: view });
    Object.assign(window, { pinch: (p: number) => ((part = p), view.dispatchEvent(new Event('resize'))) });
  });
  await page.setViewportSize({ width: 390, height: 664 });
  await h5.open();
  for (const part of [0.5, 1]) {
    await page.evaluate((p) => (window as unknown as { pinch: (p: number) => void }).pinch(p), part);
    expect(await page.locator('#frame').boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 664 });
  }
});

test('检查程序本身有效：故意弄坏的版面都能查出来', async ({ page, h5 }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await h5.open();
  await h5.button('不同意，打电话咨询').tap();
  await expect(h5.heading('不同意也没关系')).toBeVisible();
  expect(await page.evaluate(layoutProblems)).toEqual([]);
  const breakages: [string, Record<string, string>, RegExp][] = [
    ['.foot .btn', { width: '400px' }, /内容超出|占到边距/],
    ['.foot .btn', { width: 'calc(100% + 12px)' }, /占到边距/],
    ['.foot .btn.plain', { marginTop: '-40px' }, /重叠|被挡住/],
    ['.foot .btn.plain', { minHeight: '30px', height: '30px', padding: '0' }, /点击区域太小/],
    ['.foot .btn.plain', { height: '8px', minHeight: '0', padding: '0' }, /文字跑出/],
    ['.body p', { whiteSpace: 'nowrap', fontSize: '40px' }, /超出/],
    ['.body p', { height: '10px', overflow: 'hidden' }, /内容被裁掉/],
    ['.body p', { color: '#6b756f' }, /文字看不清/],
    ['.foot', { transform: 'translateY(-310px)' }, /文字被挡住/],
    ['.ai-bar', { transform: 'translateY(-20px)' }, /AI 标识不在屏幕顶部/],
    ['.head', { position: 'fixed', top: '0', background: '#fff' }, /AI 标识被挡住/],
  ];
  for (const [selector, style, expected] of breakages) {
    const element = page.locator(selector).first();
    await element.evaluate((el, s) => Object.assign((el as HTMLElement).style, s), style);
    expect((await page.evaluate(layoutProblems)).join('\n'), `${selector} ${JSON.stringify(style)}`).toMatch(expected);
    await element.evaluate((el) => el.removeAttribute('style'));
  }
  expect(await page.evaluate(layoutProblems)).toEqual([]);
});

test.describe('转屏和键盘', () => {
  const check = async (page: Page) => expect(await page.evaluate(layoutProblems)).toEqual([]);

  for (const [width, height] of [
    [667, 375],
    [844, 390],
    [896, 414],
  ] as const) {
    test(`横屏 ${width}×${height}：主要画面可用，转屏不丢内容`, async ({ page, h5 }) => {
      const turn = (landscape: boolean) =>
        page.setViewportSize(landscape ? { width, height } : { width: height, height: width });
      await turn(true);
      await h5.open();
      await check(page);
      await turn(false);
      await page.getByText('同意以上内容').tap();
      await turn(true);
      await expect(page.getByRole('checkbox')).toBeChecked();
      await h5.button('开始报名').tap();
      await expect(page.getByText('怎么称呼你？')).toBeVisible();
      await h5.settled();
      await h5.input.fill('王小');
      await turn(false);
      await expect(h5.input).toHaveValue('王小');
      await turn(true);
      await h5.say('我叫王小明，1991年5月，想做全职');
      await check(page);
      for (const answer of ['东湖街道', '有', '马上可以', '1 到 3 年']) await h5.tap(answer);
      await check(page);
      await h5.book();
      await check(page);
      await h5.shot(`70-横屏-${width}`);
      for (const path of ['/me', '/me/edit/birth_ym', '/me/delete', '/human', '/stations', '/book/st-donghu']) {
        await h5.go(path);
        await expect(page.locator('.waiting')).toHaveCount(0);
        await check(page);
      }
      await h5.go('/chat');
      await turn(false);
      await h5.progress(7);
      await check(page);
    });
  }

  test('安卓弹出键盘：AI 标识、问题和输入框都看得到', async ({ page, h5 }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await h5.begin();
    await h5.say('王小明');
    await h5.input.tap();
    await page.setViewportSize({ width: 390, height: 480 }); // the page itself gets shorter
    await expect(page.locator('html')).toHaveClass(/keyboard/);
    await expect(h5.input).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.ai.now')).toBeInViewport({ ratio: 1 });
    await check(page);
    await h5.shot('71-键盘弹出');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('html')).not.toHaveClass(/keyboard/);
  });

  /** iOS keeps the page height and moves the visible area instead. Reproduce what visualViewport reports then. */
  const iosKeyboard = async (page: Page) => {
    await page.addInitScript(() => {
      let open: { height: number; offsetTop: number } | null = null;
      const view = Object.defineProperties(new EventTarget(), {
        width: { get: () => innerWidth },
        height: { get: () => open?.height ?? innerHeight },
        offsetTop: { get: () => open?.offsetTop ?? 0 },
        scale: { value: 1 },
      });
      Object.defineProperty(window, 'visualViewport', { value: view });
      Object.assign(window, {
        keyboard: (height: number, offsetTop: number) => {
          open = { height, offsetTop };
          view.dispatchEvent(new Event('resize'));
        },
      });
    });
    await page.setViewportSize({ width: 390, height: 664 });
    return () => page.evaluate(() => (window as unknown as { keyboard: (h: number, t: number) => void }).keyboard(330, 260));
  };

  test('iOS 弹出键盘：页面被顶起时，内容跟着可见区域走', async ({ page, h5 }) => {
    const raiseKeyboard = await iosKeyboard(page);
    await h5.begin();
    await h5.input.tap();
    await raiseKeyboard();
    const area = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      return { notice: box('.ai-bar').top, input: box('.type input').bottom, question: box('.ai.now').top, foot: box('.foot').top };
    });
    expect(area.notice).toBe(260);
    expect(area.input).toBeLessThanOrEqual(260 + 330);
    expect(area.question).toBeGreaterThan(260);
    expect(area.question).toBeLessThan(area.foot);
  });

  // Both were real bugs. iOS Safari dropped the click when the page scrolled as the field lost focus; in Chromium the
  // button had already moved away, because the layout changed as the focus arrived on it.
  for (const [kind, prepare] of [
    ['页面被顶起（iOS）', iosKeyboard],
    ['页面变矮（安卓）', async (page: Page) => () => page.setViewportSize({ width: 390, height: 400 })],
  ] as const) {
    test(`键盘开着点按钮，按下到生效之间页面不动，一次就成功：${kind}`, async ({ page, h5 }) => {
      await page.setViewportSize({ width: 390, height: 664 });
      const raiseKeyboard = await prepare(page);
      /** A finger, not a mouse: phones send press, focus change and click in one go. */
      const tapOnce = async (name: string) => {
        await expect(page.locator('html')).toHaveClass(/keyboard/);
        const button = h5.button(name);
        await button.evaluate((el) => {
          const seen: string[] = [];
          const scroll = window.scrollTo.bind(window) as (x: number, y: number) => void;
          let pressed = NaN;
          window.scrollTo = ((x: number, y: number) => {
            if (!Number.isNaN(pressed)) seen.push('页面滚动');
            scroll(x, y);
          }) as typeof window.scrollTo;
          el.addEventListener('mousedown', () => (pressed = el.getBoundingClientRect().top));
          document.addEventListener('click', (e) => {
            const moved = el.getBoundingClientRect().top !== pressed;
            seen.push(!el.contains(e.target as Node) ? '没点到按钮' : moved ? '按钮移位后才点击' : '点击');
          }, { capture: true, once: true });
          Object.assign(window, { seen });
        });
        await button.tap();
        await expect.poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen[0])).toBe('点击');
      };
      await h5.begin();
      await h5.input.fill('王小明');
      await raiseKeyboard();
      await tapOnce('发送');
      await h5.progress(1);
      await expect(h5.input).not.toBeFocused(); // the keyboard closes and makes room for the next choices

      await page.setViewportSize({ width: 390, height: 664 });
      await h5.go('/me/edit/name_token');
      await page.getByLabel('新的称呼').fill('李小红');
      await raiseKeyboard();
      await tapOnce('保存');
      await expect(page.locator('.rows dd').first()).toHaveText('李**');
    });
  }

  test('在电脑上打开：居中成手机宽度，不拉伸', async ({ page, h5 }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await h5.open();
    await check(page);
    const frame = await page.locator('#frame').boundingBox();
    expect(frame!.width).toBe(480);
    expect(frame!.x).toBe(400);
  });
});
