// Standalone example for the local Docker demo. Requires Node 24, with no npm packages.
// node docs/check-demo.mjs          Chinese (default)
// node docs/check-demo.mjs --en     English
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const en = process.argv.includes('--en');
const t = (zh, english) => en ? english : zh;
const port = process.env.H5_PORT ?? '8080';
assert.match(port, /^\d{1,5}$/);
const origin = 'http://127.0.0.1:' + port;
const page = await fetch(origin + t('/', '/en/'), { redirect: 'error', signal: AbortSignal.timeout(10000) });
const html = await page.text();
const config = html.match(/<script type="application\/json" id="config">([^<]+)<\/script>/);
assert.ok(config && JSON.parse(config[1]).demo === true, t('只用于本机演示环境', 'Use only the local demo.'));
const headers = {
  'X-Mock-Namespace': randomUUID(),
  'Accept-Language': t('zh-CN', 'en'),
  'Content-Type': 'application/json',
};
async function request(path, data, status = 200) {
  const response = await fetch(origin + '/api/v1' + path, {
    method: data === undefined ? 'GET' : 'POST',
    headers: data === undefined ? headers : { ...headers, 'Idempotency-Key': randomUUID() },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  });
  assert.equal(response.status, status);
  assert.equal(response.headers.get('content-language'), headers['Accept-Language']);
  return response.json();
}

const blocked = await request('/agent/sessions', {}, 403);
assert.equal(blocked.code, 'consent_required');
console.log('403', blocked.message);
const notice = {
  source_channel: 'poster_metro_01',
  consent_version: t('1.0.0', '1.0.0-en'),
  consent_at: new Date().toISOString(),
};
const { consent_id } = await request('/consents', notice, 201);
const session = await request('/agent/sessions', { consent_id, ...notice }, 201);
headers.Authorization = 'Bearer ' + session.session_token;
const say = async (text, done) => {
  const answer = await request('/agent/sessions/' + session.session_id + '/messages', { text });
  assert.equal(answer.progress.done, done);
  console.log(done + '/7', text, '→', answer.reply.split('\n')[0]);
  return answer;
};

try {
  await say(t('我叫王小明，1991年5月，想做全职', 'My name is Alex, May 1991, full-time'), 3);
  const policy = await say(t('要交押金吗', 'Is there a deposit?'), 3);
  assert.ok(policy.reply.includes(t('出处：', 'Source: ')) && policy.reply.includes('v2.0'));
  const unknown = await say(t('你们老板是谁', 'Who owns the company?'), 3);
  assert.ok(unknown.actions.includes('handoff'));
  await say(t('东湖街道', 'East Lake'), 4);
  await say(t('有', 'Yes'), 5);
  await say(t('马上可以', 'Now'), 6);
  await say(t('1 到 3 年', '1 to 3 years'), 7);

  const record = await request('/candidates/me');
  assert.equal(record.candidate.consent_version, notice.consent_version);
  assert.equal(record.candidate.source_channel, notice.source_channel);
  assert.equal(Date.parse(record.candidate.consent_at), Date.parse(notice.consent_at));
  assert.equal(record.masked.name, t('王**', 'A**'));
  const denied = await request('/vault/detokenize', { token: record.candidate.name_token, reason: 'demo' }, 403);
  assert.equal(denied.code, 'forbidden');
  console.log(record.masked.name, '403', denied.message);

  const { stations } = await request('/stations/recommendations');
  const nearest = stations[0];
  const slot = nearest.slots.find((s) => s.remaining > 0);
  const booking = await request('/bookings', { station_id: nearest.id, slot_start: slot.slot_start }, 201);
  assert.equal(booking.status, 'booked');
  assert.equal(booking.station.name, t('东湖一站', 'East Lake Station'));
  console.log(t('已预约', 'Booked'), booking.station.name);
} finally {
  // Delete only the demo application created above. Never print credentials or session identifiers.
  const receipt = await request('/consents/withdraw', {});
  assert.ok(receipt.receipt_id);
  const gone = await request('/candidates/me', undefined, 401);
  assert.equal(gone.code, 'session_revoked');
  console.log('401', gone.message);
}
