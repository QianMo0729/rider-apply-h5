import { randomUUID } from 'node:crypto';
import { expect, test as base, type Locator, type Page } from '@playwright/test';

export { expect };

export const AI_NOTICE = '本服务由 AI 提供 · 可随时转人工';
const DEFAULT_QUERY = '?source_channel=poster_metro_01';

/** Drives the app the way an applicant does: by visible text, labels and taps. */
export class H5 {
  readonly page: Page;
  english = false;
  get input(): Locator {
    return this.page.getByLabel(this.english ? 'Type an answer or question' : '输入回答或问题');
  }
  /** True while Playwright takes a picture. In WebKit it adds a style tag of its own, which our CSP reports. */
  picturing = false;

  constructor(page: Page) {
    this.page = page;
  }

  open(query = DEFAULT_QUERY) {
    return this.page.goto(`${this.english ? '/en/' : '/'}${query}`);
  }

  button(name: string | RegExp) {
    return this.page.getByRole('button', { name, exact: true });
  }

  heading(name: string | RegExp) {
    return this.page.getByRole('heading', { name, exact: true });
  }

  /** Moves inside the app without loading it again. */
  async go(path: string) {
    await this.page.evaluate((p) => void (location.hash = p), path);
  }

  async begin(query = DEFAULT_QUERY) {
    await this.open(query);
    await this.page.getByText('同意以上内容').tap();
    await this.button('开始报名').tap();
    await expect(this.page.getByText('怎么称呼你？')).toBeVisible();
    await this.settled();
  }

  async type(text: string) {
    await this.input.fill(text);
    await this.button(this.english ? 'Send' : '发送').tap();
  }

  settled() {
    return expect(this.page.locator('.log > .waiting')).toHaveCount(0);
  }

  private async answered(act: () => Promise<void>) {
    const reply = this.page.waitForResponse((r) => r.url().endsWith('/messages'));
    await act();
    await reply;
    await this.settled();
  }

  say(text: string) {
    return this.answered(() => this.type(text));
  }

  tap(name: string) {
    return this.answered(() => this.button(name).tap());
  }

  async pickBirth(year: string, month: string) {
    await this.page.getByLabel(this.english ? 'Birth year' : '出生年份').selectOption(year);
    await this.page.getByLabel(this.english ? 'Birth month' : '出生月份').selectOption(month);
    await this.tap(this.english ? 'Confirm' : '确定');
  }

  progress(done: number) {
    return expect(this.button(new RegExp(`^已填 ${done}/7`))).toBeVisible();
  }

  /** Fast route to 7/7 for tests about what comes after. */
  async register() {
    await this.begin();
    await this.say('我叫王小明，1991年5月，想做全职');
    for (const answer of ['东湖街道', '有', '马上可以', '1 到 3 年']) await this.tap(answer);
    await this.progress(7);
  }

  async openStations() {
    await this.tap(this.english ? 'Choose a station' : '选站点约面试');
    await expect(this.page.locator('.station').first()).toBeVisible();
  }

  /** Books the first free time at the nearest station and returns the text on the confirm button. */
  async book() {
    await this.openStations();
    await this.page.locator('.station').first().getByRole('button').first().tap();
    const confirm = this.button(/^约 /);
    const text = (await confirm.textContent())!;
    await confirm.tap();
    await expect(this.heading('面试约好了')).toBeVisible();
    return text.replace(/^约 /, '');
  }

  saved() {
    return this.page.evaluate(() => JSON.parse(localStorage.getItem('rider-apply') ?? 'null'));
  }

  /** Asks the server directly, to check what it really holds. */
  async server(path: string, token?: string) {
    const auth = token ?? (await this.saved()).session.token;
    const r = await this.page.request.get(`/api/v1${path}`, { headers: { Authorization: `Bearer ${auth}` } });
    return { status: r.status(), body: await r.json() };
  }

  /** Everything the browser keeps for this site. */
  storage() {
    return this.page.evaluate(async () => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
      cookies: document.cookie,
      caches: 'caches' in window ? await caches.keys() : [],
      workers: (await navigator.serviceWorker?.getRegistrations())?.length ?? 0,
    }));
  }

  /** Records API calls from now on. */
  watch() {
    const calls: { method: string; path: string; key: string; body: any }[] = [];
    this.page.on('request', (r) => {
      const { pathname } = new URL(r.url());
      if (!pathname.startsWith('/api/')) return;
      const isJson = r.headers()['content-type'] === 'application/json';
      calls.push({
        method: r.method(),
        path: pathname.replace('/api/v1', ''),
        key: r.headers()['idempotency-key'] ?? '',
        body: isJson ? r.postDataJSON() : null,
      });
    });
    return calls;
  }

  async shot(name: string) {
    this.picturing = true;
    await this.page.screenshot({ path: `reports/screenshots/${base.info().project.name}/${name}.png`, caret: 'initial' });
    this.picturing = false;
  }
}

export const EMPTY_STORAGE = { local: [], session: [], cookies: '', caches: [], workers: 0 };

export const test = base.extend<{ h5: H5; ns: string; noSurprises: void }>({
  /** Station places are counted per namespace, so tests running side by side never take each other's slots. */
  ns: async ({}, use) => use(randomUUID()),
  extraHTTPHeaders: async ({ ns }, use) => use({ 'X-Mock-Namespace': ns }),
  h5: async ({ page }, use) => use(new H5(page)),

  /** Every test also fails on script errors, React warnings, blocked content, or a missing AI notice. */
  noSurprises: [
    async ({ page, h5 }, use) => {
      const problems: string[] = [];
      page.on('pageerror', (e) => problems.push(`exception: ${e.message}`));
      page.on('console', (m) => {
        const expected = [
          /Failed to load resource|network connection was lost/, // many tests cut the connection on purpose
          /Service Worker registration blocked by Playwright/, // Playwright's own notice
          /Viewport argument key "interactive-widget" not recognized/, // a Chrome-only hint that WebKit skips
        ];
        if (h5.picturing && /Refused to apply a stylesheet/.test(m.text())) return;
        if (['error', 'warning'].includes(m.type()) && !expected.some((e) => e.test(m.text()))) problems.push(`${m.type()}: ${m.text()}`);
      });
      await use();
      if (base.info().errors.length) return; // already failed; more noise would hide the reason
      if (!page.isClosed() && page.url().startsWith('http')) {
        await expect(page.locator('.ai-bar')).toBeInViewport();
        const expected = new URL(page.url()).pathname.startsWith('/en/') ? 'AI assistant · Talk to a person' : AI_NOTICE;
        await expect(page.locator('.ai-bar')).toHaveText(expected);
      }
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});
