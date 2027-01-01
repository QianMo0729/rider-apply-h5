// Standalone example for the local Docker demo. Requires Node 24, with no npm packages.
// node docs/check-demo.mjs          Chinese (default)
// node docs/check-demo.mjs --en     English
// Add --handoff to verify the synthetic candidate events and a duplicate booking request.
// docker compose run --rm tests node docs/check-demo.mjs --handoff
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const en = process.argv.includes('--en');
const t = (zh, english) => en ? english : zh;
const handoff = process.argv.includes('--handoff');
const compose = process.env.TEST_ENVIRONMENT === 'docker' && process.env.API_ORIGIN === 'http://mock:8000';
const port = compose ? '80' : process.env.H5_PORT ?? '8080';
assert.match(port, /^\d{1,5}$/);
const origin = 'http://127.0.0.1:' + port;
const page = await fetch(origin + t('/', '/en/'), { redirect: 'error', signal: AbortSignal.timeout(10000) });
const html = await page.text();
const config = html.match(/<script type="application\/json" id="config">([^<]+)<\/script>/);
assert.ok(config && JSON.parse(config[1]).demo === true, t('只用于本机演示环境', 'Use only the local demo.'));
// The H5 never proxies the mock-only event endpoint. Never send a token or name to it.
async function eventsFor(id) {
  assert.match(id, /^[0-9a-f-]{36}$/i);
  const mockPort = process.env.MOCK_PORT ?? '8000';
  assert.match(mockPort, /^\d{1,5}$/);
  const mock = compose ? 'http://mock:8000' : 'http://127.0.0.1:' + mockPort;
  const response = await fetch(mock + '/mock/events?candidate_id=' + id, {
    redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  assert.equal(response.status, 200);
  const events = await response.json();
  assert.ok(Array.isArray(events) && events.every(e => e.candidate_id === id));
  return events;
}
if (handoff) assert.deepEqual(await eventsFor(randomUUID()), []);
const headers = {
  'X-Mock-Namespace': randomUUID(),
  'Accept-Language': t('zh-CN', 'en'),
  'Content-Type': 'application/json',
};
async function request(path, data, status = 200, idempotencyKey = randomUUID()) {
  const response = await fetch(origin + '/api/v1' + path, {
    method: data === undefined ? 'GET' : 'POST',
    headers: data === undefined ? headers : { ...headers, 'Idempotency-Key': idempotencyKey },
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
  const payload = { station_id: nearest.id, slot_start: slot.slot_start };
  const key = randomUUID();
  const booking = await request('/bookings', payload, 201, key);
  assert.equal(booking.status, 'booked');
  assert.equal(booking.station.name, t('东湖一站', 'East Lake Station'));
  console.log(t('已预约', 'Booked'), booking.station.name);

  if (handoff) {
    const fields = ['name_token', 'birth_ym', 'area_text', 'job_type', 'has_ebike', 'start_text', 'experience_text'];
    assert.deepEqual(record.progress.fields.map(f => f.key), fields);
    assert.equal(record.progress.done, 7);
    assert.equal(record.candidate.status, 'complete');
    assert.equal(record.candidate.id, session.candidate_id);
    assert.ok(record.candidate.name_token && !record.candidate.phone_token);
    assert.equal(record.candidate.birth_ym, '1991-05');
    assert.equal(record.candidate.job_type, 'fulltime');
    assert.equal(record.candidate.has_ebike, true);
    for (const field of fields) assert.ok(record.candidate[field] != null);
    // Retry exactly the same request as if the first acknowledgement had been lost.
    const replay = await request('/bookings', payload, 201, key);
    assert.equal(replay.id, booking.id);
    const after = await request('/candidates/me');
    assert.equal(after.candidate.id, record.candidate.id);
    assert.equal(after.candidate.source_channel, notice.source_channel);
    assert.equal(after.candidate.status, 'booked');
    assert.equal(after.booking.id, booking.id);
    assert.equal(after.booking.candidate_id, record.candidate.id);
    assert.equal(after.booking.station_id, payload.station_id);
    assert.equal(Date.parse(after.booking.slot_start), Date.parse(payload.slot_start));

    const events = await eventsFor(session.candidate_id);
    const ofType = type => events.filter(e => e.type === type);
    for (const type of ['candidate.created', 'candidate.completed', 'handoff.requested', 'booking.created']) {
      assert.equal(ofType(type).length, 1, type);
    }
    assert.deepEqual(ofType('candidate.updated').map(e => e.data.field).sort(), [...fields].sort());
    assert.equal(ofType('candidate.created')[0].data.source_channel, notice.source_channel);
    assert.equal(ofType('handoff.requested')[0].data.reason, 'no_policy_source');
    assert.equal(ofType('booking.created')[0].data.booking_id, booking.id);
    assert.equal(ofType('booking.created')[0].data.station_id, payload.station_id);
    const eventText = JSON.stringify(events);
    assert.ok(!eventText.includes(t('王小明', 'Alex')) && !eventText.includes(session.session_token));
    console.log(t('渠道与七项资料已核对', 'Channel and all seven fields match'), notice.source_channel, '7/7');
    console.log('candidate.created=1 candidate.updated=7 candidate.completed=1');
    console.log('handoff.requested=1 (no_policy_source)');
    console.log('POST /bookings × 2 → booking.created=1', t('同一候选人，同一预约', 'same candidate, same booking'));
    console.log(t('事件中无明文姓名和会话令牌', 'No raw name or session token in events'));
  }
} finally {
  // Delete only the demo application created above. Never print credentials or session identifiers.
  const receipt = await request('/consents/withdraw', {});
  assert.ok(receipt.receipt_id);
  const gone = await request('/candidates/me', undefined, 401);
  assert.equal(gone.code, 'session_revoked');
  console.log('401', gone.message);
}
