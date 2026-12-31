import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { IS_MOCK, ORIGIN, applicant } from './client.ts';

const mockOnly = { skip: !IS_MOCK && 'The demo exposes its own OpenAPI files, QR pages and rule-based replies.' };

test('English and Chinese API references have identical paths, operations and schemas', mockOnly, async () => {
  const english = await (await fetch(ORIGIN + '/en/openapi.json')).json();
  const chinese = await (await fetch(ORIGIN + '/openapi.json')).json();
  const file = JSON.parse(await readFile(new URL('../../docs/openapi.en.json', import.meta.url), 'utf8'));
  assert.deepEqual(english, file);
  assert.doesNotMatch(JSON.stringify(english), /[\u4e00-\u9fff]/u);
  const shape = (doc: unknown) => JSON.parse(JSON.stringify(doc, (key, value) =>
    ['summary', 'description', 'title', 'tags', 'examples', 'x-owner'].includes(key) ? undefined : value));
  assert.deepEqual(shape(english), shape(chinese));
  for (const path of ['/en/docs', '/en/redoc']) {
    const response = await fetch(ORIGIN + path);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /\/en\/openapi.json/);
  }
});

test('Channel QR pages preserve all three channel IDs in both languages', mockOnly, async () => {
  for (const prefix of ['/', '/en/']) {
    const response = await fetch(ORIGIN + prefix);
    assert.equal(response.status, 200);
    const text = await response.text();
    assert.equal((text.match(/<svg/g) || []).length, 3);
    for (const id of ['poster_metro_01', 'poster_canteen_02', 'link_wechat_group']) {
      assert.ok(text.includes(prefix + '?source_channel=' + id));
    }
    assert.match(text, prefix === '/' ? /渠道二维码/ : /Demo channel QR codes/);
  }
});

test('Concurrent English and Chinese requests keep independent prompts, errors and transcripts', mockOnly, async () => {
  const p = await applicant();
  const request = async (language: string, path: string, body: string | Uint8Array, method = 'POST') => {
    const res = await fetch(ORIGIN + '/api/v1/' + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + p.token,
        'Accept-Language': language,
        'Content-Type': typeof body === 'string' ? 'application/json' : 'audio/webm',
      },
      body: typeof body === 'string' ? body : new Uint8Array(body),
    });
    assert.equal(res.headers.get('content-language'), language.startsWith('en') ? 'en' : 'zh-CN');
    return { status: res.status, ...await res.json() };
  };
  await Promise.all(Array.from({ length: 8 }, async (_, i) => {
    const en = i % 2 === 0;
    const lang = en ? 'en-GB,en;q=0.8' : 'zh-CN';
    const err = await request(lang, 'agent/sessions', '{}');
    assert.equal(err.status, 403);
    assert.equal(err.message, en ? 'Read and accept the notice before starting.' : '要先同意告知内容才能开始');
    const speech = await request(lang, 'speech/transcriptions', new Uint8Array(1000));
    assert.equal(speech.simulated, true);
    assert.equal(speech.text, en ? 'My name is Alex' : '我叫王小明');
  }));
  const prefix = 'agent/sessions/' + p.sessionId + '/messages';
  for (const [language, ask, expected] of [['en', 'Start application', 'What should I call you?'], ['zh-CN', '开始报名', '怎么称呼你？']] as const) {
    const result = await request(language, prefix, JSON.stringify({ text: ask }));
    assert.equal(result.reply, expected);
    assert.equal(result.progress.done, 0);
  }

  const correction = await request('en', 'candidates/me', JSON.stringify({
    birth_ym: `${new Date().getFullYear() - 16}-01`,
  }), 'PATCH');
  assert.equal(correction.status, 409);
  assert.equal(correction.code, 'minor_not_eligible');
  assert.match(correction.message, /at least 18.*24 hours/);
  assert.doesNotMatch(correction.message, /[\u4e00-\u9fff]/u);
});
