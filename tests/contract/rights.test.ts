import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { describe, test } from 'node:test';
import { CONSENT_VERSION } from '../../src/core/consent.ts';
import { applicant, call, IS_MOCK, ORIGIN, registered, schemas } from './client.ts';

const { doc, check } = await schemas();
const CANDIDATE_FIELDS = [
  'id', 'name_token', 'phone_token', 'birth_ym', 'area_text', 'job_type', 'has_ebike', 'start_text', 'experience_text', 'health_cert',
  'source_channel', 'station_id', 'status', 'consent_version', 'consent_at', 'retention_until', 'created_at', 'updated_at',
];

describe('同意、权利和保险箱接口', { concurrency: true }, () => {
  test('同意记录含版本、时间、渠道，并接受 H5 当前版本', async () => {
    const body = { consent_version: CONSENT_VERSION, consent_at: '2026-12-31T09:30:00+08:00', source_channel: 'poster_1' };
    const r = await call('POST', '/api/v1/consents', { body });
    assert.equal(r.status, 201);
    check('ConsentOut', r.body);
    assert.equal(r.body.consent_version, CONSENT_VERSION);
    assert.equal(Date.parse(r.body.consent_at), Date.parse(body.consent_at));
  });

  test('缺版本、缺时区、渠道不合法、版本过期都会拒绝', async () => {
    const good = { consent_version: CONSENT_VERSION, consent_at: '2026-12-31T09:30:00Z', source_channel: 'a' };
    for (const bad of [{ consent_version: '' }, { consent_at: '2026-12-31T09:30:00' }, { consent_at: 'yesterday' }, { source_channel: '<b>' }]) {
      const r = await call('POST', '/api/v1/consents', { body: { ...good, ...bad } });
      assert.equal(r.status, 422, JSON.stringify(bad));
      check('ApiError', r.body);
    }
    const old = await call('POST', '/api/v1/consents', { body: { ...good, consent_version: '0.0.1' } });
    assert.deepEqual([old.status, old.body.code], [409, 'consent_version_outdated']);
  });

  test('候选人字段与契约一致，不出现真实姓名和手机号', async () => {
    const p = await registered();
    const { token } = (await p.api('POST', '/vault/tokenize', { type: 'phone', value: '13800138000' })).body;
    await p.api('PATCH', '/candidates/me', { phone_token: token });
    const { body } = await p.api('GET', '/candidates/me');
    check('MyRecord', body);
    assert.deepEqual(Object.keys(body.candidate).sort(), [...CANDIDATE_FIELDS].sort());
    assert.deepEqual(body.masked, { name: '王**', phone: '138****8000' });
    assert.doesNotMatch(JSON.stringify(body), /王小明|13800138000/);
  });

  test('每一项都能更正，不合法的值会拒绝', async () => {
    const p = await registered();
    const { token } = (await p.api('POST', '/vault/tokenize', { type: 'name', value: '李雷' })).body;
    const patch = { name_token: token, birth_ym: '1990-01', area_text: '北门街道 8 号', job_type: 'parttime', has_ebike: null, start_text: '下周', experience_text: '送过 2 年' };
    const { status, body } = await p.api('PATCH', '/candidates/me', patch);
    assert.equal(status, 200);
    assert.equal(body.masked.name, '李**');
    assert.equal(body.candidate.birth_ym, '1990-01');
    assert.equal(body.candidate.area_text, '北门街道');
    assert.equal(body.candidate.has_ebike, null);
    assert.equal(body.progress.done, 7);
    for (const bad of [{}, { birth_ym: '1990-13' }, { birth_ym: '2999-01' }, { job_type: 'boss' }, { status: 'hired' }, { area_text: null }, { name_token: 'tok_name_forged' }]) {
      const r = await p.api('PATCH', '/candidates/me', bad);
      assert.equal(r.status, 422, JSON.stringify(bad));
      check('ApiError', r.body);
    }
  });

  test('更正后未满 18 周岁：终止报名并取消面试', async () => {
    const p = await registered();
    const { body: list } = await p.api('GET', '/stations/recommendations');
    await p.api('POST', '/bookings', { station_id: list.stations[0].id, slot_start: list.stations[0].slots[0].slot_start });
    const r = await p.api('PATCH', '/candidates/me', { birth_ym: `${new Date().getFullYear() - 16}-01` });
    assert.deepEqual([r.status, r.body.code], [409, 'minor_not_eligible']);
    assert.equal((await p.api('GET', '/candidates/me')).body.booking, null);
  });

  test('信息副本对本人完整', async () => {
    const p = await registered();
    const { body } = await p.api('GET', '/candidates/me/export');
    check('ExportOut', body);
    assert.equal(body.name, '王小明');
    assert.equal(body.messages.length, 14);
  });

  test('撤回同意立即删除全部数据，令牌失效，名额释放', async () => {
    const ns = randomUUID();
    const p = await registered(ns);
    const { body: before } = await p.api('GET', '/stations/recommendations');
    const { body: b } = await p.api('POST', '/bookings', { station_id: before.stations[0].id, slot_start: before.stations[0].slots[0].slot_start });
    const r = await p.api('POST', '/consents/withdraw');
    assert.equal(r.status, 200);
    check('WithdrawOut', r.body);
    assert.doesNotMatch(JSON.stringify(r.body), /王小明/);
    for (const [method, path] of [['GET', '/candidates/me'], ['GET', '/candidates/me/export'], ['GET', `/bookings/${b.id}`], ['POST', '/consents/withdraw']] as const) {
      const gone = await p.api(method, path);
      assert.deepEqual([gone.status, gone.body.code], [401, 'session_revoked'], path);
    }
    assert.equal((await p.say('你好')).status, 401);
    const other = await registered(ns);
    assert.equal((await other.api('GET', '/stations/recommendations')).body.stations[0].open_quota, before.stations[0].open_quota);
  });

  test('tokenize 不回显原文，求职者不能 detokenize，别人的令牌不能用', async () => {
    const p = await applicant();
    const { status, body } = await p.api('POST', '/vault/tokenize', { type: 'phone', value: '13800138000' });
    assert.equal(status, 200);
    assert.deepEqual(Object.keys(body), ['token']);
    assert.doesNotMatch(body.token, /1380/);
    assert.equal((await p.api('POST', '/vault/tokenize', { type: 'phone', value: '123' })).body.code, 'invalid_phone');
    const denied = await p.api('POST', '/vault/detokenize', { token: body.token, reason: 'curious' });
    assert.deepEqual([denied.status, denied.body.code], [403, 'forbidden']);
    const stranger = await applicant();
    assert.equal((await stranger.api('PATCH', '/candidates/me', { phone_token: body.token })).body.code, 'invalid_token');
  });

  test('语音转文字返回文本，拒绝空录音', async () => {
    const p = await applicant();
    const send = (bytes: number) => call('POST', '/api/v1/speech/transcriptions', { token: p.token, type: 'audio/webm', raw: new Uint8Array(bytes) });
    const ok = await send(5000);
    check('Transcript', ok.body);
    assert.ok(ok.body.text);
    assert.equal((await send(10)).body.code, 'speech_not_recognized');
  });
});

describe('错误格式、文档和事件', { concurrency: true }, () => {
  test('所有错误都是 {code, message}', async () => {
    const p = await applicant();
    const failures = await Promise.all([
      call('GET', '/api/v1/candidates/me'),
      call('GET', '/api/v1/candidates/me', { token: 'wrong' }),
      call('GET', '/api/v1/nowhere'),
      call('DELETE', '/api/v1/consents'),
      call('POST', '/api/v1/consents', { raw: '{broken', type: 'application/json' }),
      p.api('GET', '/bookings/not-a-uuid'),
      p.api('GET', `/bookings/${randomUUID()}`),
      p.api('POST', `/agent/sessions/${randomUUID()}/messages`, { text: 'x' }),
      p.say(''),
      p.say('长'.repeat(501)),
    ]);
    assert.deepEqual(failures.map((f) => f.status), [401, 401, 404, 405, 422, 422, 404, 404, 422, 422]);
    for (const f of failures) {
      assert.deepEqual(Object.keys(f.body).sort(), ['code', 'message']);
      check('ApiError', f.body);
    }
  });

  test('OpenAPI 只含 /api/v1，并标明契约原文和本任务提议', () => {
    const paths = Object.keys(doc.paths);
    assert.ok(paths.every((p) => p.startsWith('/api/v1/')));
    const contract = paths.filter((p) => Object.values<any>(doc.paths[p]).some((o) => o['x-contract'] === 'v1'));
    assert.deepEqual(contract.sort(), [
      '/api/v1/agent/sessions',
      '/api/v1/agent/sessions/{session_id}/messages',
      '/api/v1/vault/detokenize',
      '/api/v1/vault/tokenize',
    ]);
    for (const path of paths) {
      for (const op of Object.values<any>(doc.paths[path])) {
        assert.ok(['v1', 'extension'].includes(op['x-contract']), path);
        for (const [status, r] of Object.entries<any>(op.responses)) {
          if (Number(status) >= 400) assert.equal(r.content['application/json'].schema.$ref, '#/components/schemas/ApiError', `${path} ${status}`);
        }
      }
    }
    const { enum: actions } = doc.components.schemas.MessageOut.properties.actions.items;
    assert.deepEqual(actions, ['show_stations', 'booking_confirmed', 'handoff', 'end_minor']);
  });

  test('docs/openapi.json 与运行中的服务一致', { skip: !IS_MOCK }, async () => {
    const live = await call('GET', '/openapi.json');
    assert.deepEqual(doc, live.body, '接口变了：运行 npm run openapi 更新 docs/openapi.json');
  });

  test('操作会产生契约规定的签名事件，事件里没有个人信息', { skip: !IS_MOCK }, async () => {
    const p = await registered();
    const { body: list } = await p.api('GET', '/stations/recommendations');
    const { body: b } = await p.api('POST', '/bookings', { station_id: list.stations[0].id, slot_start: list.stations[0].slots[0].slot_start });
    await p.api('POST', `/bookings/${b.id}/cancel`);
    await p.say('转人工');
    const events = (await (await fetch(`${ORIGIN}/mock/events?candidate_id=${p.candidateId}`)).json()) as any[];
    const types = new Set(events.map((e) => e.type));
    assert.deepEqual([...types].sort(), ['booking.cancelled', 'booking.created', 'candidate.completed', 'candidate.created', 'candidate.updated', 'handoff.requested']);
    assert.doesNotMatch(JSON.stringify(events), /王小明/);
    for (const { signed_body, signature, ...event } of events) {
      assert.deepEqual(JSON.parse(signed_body), event);
      assert.equal(signature, `sha256=${createHmac('sha256', 'mock-webhook-secret').update(signed_body).digest('hex')}`);
    }
  });
});
