import type { Page } from '@playwright/test';
import { expect, test } from './h5.ts';

/** Generate audio without a physical input or output. Keep the app's recorder and uploader intact. */
async function fakeMicrophone(page: Page) {
  const canRecord = await page.evaluate(() => 'MediaRecorder' in window);
  test.skip(!canRecord, 'Playwright 的 Linux 版 WebKit 没有录音功能；macOS 版 WebKit 和 Chromium 会跑这一项');
  if (page.context().browser()?.browserType().name() === 'webkit') {
    // Bundled Playwright WebKit uses mock capture devices. Reject custom browsers and non-mock tracks.
    const { baseURL, launchOptions, connectOptions } = test.info().project.use;
    if (!baseURL || launchOptions?.executablePath || connectOptions) throw new Error('Use bundled Playwright WebKit.');
    await page.context().grantPermissions(['microphone'], { origin: new URL(baseURL).origin });
    await page.addInitScript(() => {
      const capture = MediaDevices.prototype.getUserMedia;
      MediaDevices.prototype.getUserMedia = async function () {
        const stream = await capture.call(this, { audio: true });
        const tracks = stream.getAudioTracks();
        if (tracks.length === 1 && /mock/i.test(tracks[0]!.label)) return stream;
        stream.getTracks().forEach((track) => track.stop());
        throw new Error('Expected a Playwright mock microphone.');
      };
    });
    return;
  }
  await page.addInitScript(() => {
    MediaDevices.prototype.getUserMedia = async () => {
      // Chromium's silent sink keeps the oscillator running even without a live speaker.
      const audio = new AudioContext({ sinkId: { type: 'none' } } as AudioContextOptions);
      const tone = audio.createOscillator();
      const out = audio.createMediaStreamDestination();
      tone.connect(out);
      tone.start();
      return out.stream;
    };
  });
}

/** The recorder is never reached here, so where it is missing it only has to exist. */
const refuse = (page: Page, name: string) =>
  page.addInitScript((n) => {
    const w = window as unknown as Record<string, unknown>;
    w.MediaRecorder ??= class {};
    const getUserMedia = async () => {
      throw new DOMException('', n);
    };
    // On the prototype: WebKit may recreate navigator.mediaDevices and lose anything attached to it.
    if (navigator.mediaDevices) MediaDevices.prototype.getUserMedia = getUserMedia;
    else Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia } });
  }, name);

test('English voice input labels the mock transcript before the applicant sends it', async ({ page, h5 }) => {
  await fakeMicrophone(page);
  h5.english = true;
  await h5.open();
  await page.getByText('I’ve read and agree').tap();
  await h5.button('Start application').tap();
  await expect(page.getByText('What should I call you?')).toBeVisible();
  const upload = page.waitForRequest('**/speech/transcriptions');
  await h5.button('Speak').tap();
  await expect(page.getByText('Listening (2s)')).toBeVisible();
  await h5.button('Done speaking').tap();
  await expect(h5.input).toHaveValue('My name is Alex');
  expect(Number(await (await upload).headerValue('content-length'))).toBeGreaterThanOrEqual(800);
  await expect(page.getByText(/Speech recognition is simulated/)).toBeVisible();
  await expect(h5.button(/^0\/7 complete/)).toBeVisible();
  await h5.button('Send').tap();
  await expect(h5.button(/^1\/7 complete/)).toBeVisible();
});

test('说话：录音、转文字、核对后再发送', async ({ page, h5 }) => {
  await fakeMicrophone(page);
  await h5.begin();
  const upload = page.waitForRequest('**/speech/transcriptions');
  await h5.button('说话').tap();
  await expect(page.getByText(/^在听，请说/)).toBeVisible();
  await h5.shot('50-语音输入');
  await expect(page.getByText('在听，请说（2 秒）')).toBeVisible();
  await h5.button('说完了').tap();
  await expect(h5.input).toHaveValue('我叫王小明');
  await expect(page.getByText('演示环境，这是模拟的识别结果。核对后再发。')).toBeVisible();
  await h5.shot('51-语音结果待核对');
  expect(Number(await (await upload).headerValue('content-length'))).toBeGreaterThanOrEqual(800);
  expect((await upload).headers()['content-type']).toMatch(/^audio\/(webm|mp4|ogg)$/);
  await h5.progress(0); // nothing is sent until the applicant presses send
  await h5.say('我叫王小明');
  await h5.progress(1);
});

for (const [name, hint] of [
  ['NotAllowedError', '没有麦克风权限，请打字。'],
  ['NotFoundError', '录音没成功，请打字。'],
] as const) {
  test(`麦克风打不开（${name}）：说明原因，回到打字`, async ({ page, h5 }) => {
    await refuse(page, name);
    await h5.begin();
    await h5.button('说话').tap();
    await expect(page.getByText(hint)).toBeVisible();
    await expect(h5.input).toBeFocused();
    await h5.say('王小明');
    await h5.progress(1);
  });
}

test('麦克风权限慢慢看、慢慢点也来得及；一直没有回应才放弃', async ({ page, h5 }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.MediaRecorder ??= class {};
    const getUserMedia = () => new Promise(() => {});
    if (navigator.mediaDevices) MediaDevices.prototype.getUserMedia = getUserMedia as never;
    else Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia } });
  });
  await h5.begin();
  await h5.button('说话').tap();
  await expect(page.getByText('手机问能不能用麦克风时，点「允许」。')).toBeVisible();
  await page.clock.fastForward(45_000);
  await expect(page.getByText('正在打开麦克风…')).toBeVisible();
  await h5.button('不说了，打字').tap();
  await expect(h5.input).toBeVisible();

  await h5.button('说话').tap();
  await expect(page.getByText('正在打开麦克风…')).toBeVisible();
  await page.clock.fastForward(61_000);
  await expect(page.getByText('录音没成功，请打字。')).toBeVisible();
  await expect(h5.input).toBeFocused();
});

test('浏览器不支持录音：说明原因，回到打字', async ({ page, h5 }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'MediaRecorder', { value: undefined }));
  await h5.begin();
  await h5.button('说话').tap();
  await expect(page.getByText('这个浏览器不支持语音，请打字。')).toBeVisible();
  await expect(h5.input).toBeFocused();
});

for (const [title, status, hint] of [
  ['识别失败', 422, '没听清，请打字，或者再说一次。'],
  ['语音服务出错', 500, '没听清，请打字，或者再说一次。'],
  ['断网', 0, '网络没连上，语音先用不了，请打字。'],
] as const) {
  test(`${title}：回到打字，不丢进度`, async ({ page, h5 }) => {
    await fakeMicrophone(page);
    await page.route('**/speech/transcriptions', (r) =>
      status ? r.fulfill({ status, json: { code: 'x', message: 'x' } }) : r.abort(),
    );
    await h5.begin();
    await h5.button('说话').tap();
    await expect(page.getByText(/^在听，请说/)).toBeVisible();
    await h5.button('说完了').tap();
    await expect(page.getByText(hint)).toBeVisible();
    await expect(h5.input).toHaveValue('');
    await h5.say('王小明');
    await h5.progress(1);
  });
}

test('录到一半不想说了，直接回到打字，不上传', async ({ page, h5 }) => {
  await fakeMicrophone(page);
  await h5.begin();
  const calls = h5.watch();
  await h5.button('说话').tap();
  await expect(page.getByText(/^在听，请说/)).toBeVisible();
  await h5.button('不说了，打字').tap();
  await expect(h5.input).toBeVisible();
  expect(calls.filter((c) => c.path.startsWith('/speech'))).toEqual([]);
});
