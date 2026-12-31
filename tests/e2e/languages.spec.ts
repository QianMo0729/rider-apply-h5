import { readFile } from 'node:fs/promises';
import { EMPTY_STORAGE, expect, test, type H5 } from './h5.ts';
import { layoutProblems } from './layout-check.ts';

async function startEnglish(h5: H5) {
  h5.english = true;
  await h5.open();
  await h5.page.getByText('I’ve read and agree').tap();
  await h5.button('Start application').tap();
  await expect(h5.page.getByText('What should I call you?')).toBeVisible();
  await h5.settled();
}

test('Chinese is the default. Both languages keep the channel, consent version, session and answers', async ({ page, h5 }) => {
  const shortcut = await page.request.get('/en?source_channel=switch_01', { maxRedirects: 0 });
  if (shortcut.status() === 302) {
    // nginx must not turn a published port or an HTTPS origin into its own internal host.
    expect(shortcut.headers().location).toBe('/en/?source_channel=switch_01');
  } else {
    // The local development server serves the short URL directly.
    expect(shortcut.status()).toBe(200);
    expect(await shortcut.text()).toContain('<html lang="en">');
  }
  const calls = h5.watch();
  await h5.open('?source_channel=switch_01');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await page.getByRole('link', { name: 'English' }).tap();
  await expect(page).toHaveURL(/\/en\/\?source_channel=switch_01/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByText(/Notice 1.0.0-en/)).toBeVisible();
  expect(await h5.storage()).toEqual(EMPTY_STORAGE);
  await page.getByText('I’ve read and agree').tap();
  await h5.button('Start application').tap();
  h5.english = true;
  await expect(page.getByText('What should I call you?')).toBeVisible();
  await h5.say('My name is Jamie, May 1991, full-time');
  await expect(h5.button(/^3\/7 complete/)).toBeVisible();
  const id = (await h5.saved()).session.id;
  await page.getByRole('link', { name: '中文' }).tap();
  await expect(page).toHaveURL(/\/\?source_channel=switch_01#\/chat/);
  h5.english = false;
  await h5.progress(3);
  await expect(page.getByText('My name is Jamie, May 1991, full-time')).toBeVisible();
  await h5.tap('东湖街道');
  await h5.progress(4);
  await page.getByRole('link', { name: 'English' }).tap();
  await expect(h5.button('Not sure')).toBeVisible();
  await h5.tap('Not sure');
  await expect(h5.button(/^5\/7 complete/)).toBeVisible();
  expect((await h5.saved()).session.id).toBe(id);
  const { candidate } = (await h5.server('/candidates/me')).body;
  expect(candidate).toMatchObject({ source_channel: 'switch_01', consent_version: '1.0.0-en', birth_ym: '1991-05', area_text: '东湖街道', job_type: 'fulltime' });
  expect(calls.filter((c) => c.path === '/consents')).toHaveLength(1);
  expect(calls.filter((c) => c.path === '/agent/sessions')).toHaveLength(1);
});

test('Switching languages warns about unsent data in both languages without saving a draft', async ({ page, h5 }) => {
  await startEnglish(h5);
  for (const [link, warning] of [['中文', 'discard unsent changes'], ['English', '尚未提交的内容']] as const) {
    await h5.input.fill('Private draft');
    const handle = (accept: boolean) => {
      const observed: string[] = [];
      page.once('dialog', async (dialog) => {
        observed.push(dialog.message());
        await (accept ? dialog.accept() : dialog.dismiss());
      });
      return observed;
    };
    const cancelled = handle(false);
    await page.getByRole('link', { name: link }).tap();
    await expect(h5.input).toHaveValue('Private draft');
    expect(cancelled[0]).toContain(warning);
    expect(JSON.stringify(await h5.saved())).not.toContain('Private draft');
    const accepted = handle(true);
    await page.getByRole('link', { name: link }).tap();
    h5.english = !h5.english;
    await expect(h5.input).toHaveValue('');
    expect(accepted[0]).toContain(warning);
    expect(page.url()).not.toContain('Private');
  }
});

test('English consent fits one screen and requires explicit agreement', async ({ page, h5 }) => {
  h5.english = true;
  await h5.open();
  for (const [width, height] of [[414, 719], [390, 664], [375, 667], [375, 553], [360, 592]] as const) {
    await page.setViewportSize({ width, height });
    const overflow = await page.locator('main').evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(overflow, `${width}×${height}`).toBeLessThanOrEqual(0);
    await expect(h5.button('Start application')).toBeInViewport({ ratio: 1 });
    await expect(h5.button('Decline and call us')).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(layoutProblems)).toEqual([]);
  }
  await h5.button('Start application').tap({ force: true });
  await expect(page.getByRole('alert')).toContainText('consent box');
  expect(await h5.storage()).toEqual(EMPTY_STORAGE);
});

test('English chat, cited policies, booking, correction, export and erasure', async ({ page, h5 }) => {
  await startEnglish(h5);
  await h5.say('Alex');
  await h5.say('May 1991');
  await h5.tap('East Lake');
  await h5.tap('Full-time');
  await h5.tap('Yes');
  await h5.tap('Now');
  await h5.tap('1 to 3 years');
  await expect(h5.button(/^7\/7 complete/)).toBeVisible();
  for (const [question, expected] of [
    ['How is pay calculated?', 'completed deliveries'], ['Is there a deposit?', 'no deposit'],
    ['Am I insured?', 'accident insurance'], ['What are the hours?', 'schedules full-time riders'],
    ['Can I rent a bike?', 'without an e-bike'], ['What should I bring?', 'original ID'],
  ] as const) {
    await h5.say(question);
    const card = page.locator('.policy').last();
    await expect(card).toContainText(expected);
    await expect(card.locator('.source')).toContainText(/Source .*demo.*v\d/);
    await expect(card).toContainText('signed agreement');
  }
  await h5.openStations();
  const station = page.locator('.station').first();
  await expect(station).toContainText('East Lake Station');
  await station.getByRole('button').first().tap();
  await h5.button(/^Book /).tap();
  await expect(h5.heading('Interview booked')).toBeVisible();
  const bookingId = (await h5.saved()).booking.id;
  await page.getByRole('link', { name: '中文' }).tap();
  await expect(h5.heading('面试约好了')).toBeVisible();
  await expect(page.getByText(/东湖一站/).first()).toBeVisible();
  await page.getByRole('link', { name: 'English' }).tap();
  await expect(h5.heading('Interview booked')).toBeVisible();
  await expect(page.getByText(/East Lake Station/).first()).toBeVisible();
  expect((await h5.saved()).booking.id).toBe(bookingId);
  await h5.button('Reschedule').tap();
  await page.locator('.day').nth(1).getByRole('button').nth(1).tap();
  await h5.button(/^Move to /).tap();
  await expect(page.locator('.sign-time')).toHaveText('14:00');
  await h5.go('/me');
  await h5.button('Edit Job type').tap();
  await h5.button('Part-time').tap();
  await expect(page.locator('.rows')).toContainText('Part-time');
  await h5.button('Get a copy of my data').tap();
  const file = page.waitForEvent('download');
  await h5.button('Download file').tap();
  const download = await file;
  expect(download.suggestedFilename()).toBe('rider-application.txt');
  const text = await readFile(await download.path(), 'utf8');
  for (const value of ['My rider application', 'Alex', 'May 1991', 'East Lake Station', 'Part-time', '1.0.0-en', '[Chat]', 'AI:']) expect(text).toContain(value);
  expect(text).not.toMatch(/[\u4e00-\u9fff]/);
  const token = (await h5.saved()).session.token;
  await h5.go('/me/delete');
  await h5.button('Delete permanently').tap();
  await expect(h5.heading('Your data was deleted')).toBeVisible();
  await expect(page.getByText(/Deletion receipt/)).toBeVisible();
  expect(await h5.storage()).toEqual(EMPTY_STORAGE);
  expect((await h5.server('/candidates/me', token)).status).toBe(401);
});

test('English application stops on the age check and offers immediate erasure', async ({ page, h5 }) => {
  await startEnglish(h5);
  await h5.say('Alex');
  await h5.say(`${new Date().getFullYear() - 16}-05`);
  await expect(h5.heading('Applicants must be 18+')).toBeVisible();
  await expect(page.getByText(/within 24 hours/)).toBeVisible();
  await h5.button('Delete my data now').tap();
  await h5.button('Delete permanently').tap();
  await expect(h5.heading('Your data was deleted')).toBeVisible();
});

test.describe('Offline in English', () => {
  test.use({ serviceWorkers: 'allow' });
  test('English shell reloads offline and retries a pending answer only once', async ({ page, h5, context }) => {
    await startEnglish(h5);
    await h5.say('Sam');
    await h5.say('1991-05');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    const before = (await h5.saved()).session.id;
    await context.setOffline(true);
    const start = Date.now();
    await h5.type('North Gate');
    await expect(page.getByText('Will send when online')).toBeVisible();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(h5.button(/^2\/7 complete/)).toBeVisible();
    await expect(page.getByText('Will send when online')).toBeVisible();
    await page.waitForTimeout(Math.max(0, 10_100 - (Date.now() - start)));
    await context.setOffline(false);
    await expect(h5.button(/^3\/7 complete/)).toBeVisible({ timeout: 18_000 });
    expect((await h5.saved()).session.id).toBe(before);
    const { messages } = (await h5.server('/candidates/me/export')).body;
    expect(messages.filter((m: { text: string }) => m.text === 'North Gate')).toHaveLength(1);
  });
});
