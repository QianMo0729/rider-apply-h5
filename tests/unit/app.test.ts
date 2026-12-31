import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { createApi } from '../../src/core/api.ts';
import { RiderApp, STORAGE_KEY } from '../../src/core/app.ts';

type Handler = (path: string, init: RequestInit) => unknown;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const agent = (reply: string, extra = {}) => ({ reply, quick_replies: [], progress: { done: 0, total: 7, fields: [] }, actions: [], ...extra });

class MemoryStore {
  data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, v);
  removeItem = (k: string) => void this.data.delete(k);
}

let storage: MemoryStore;
let calls: { path: string; key: string; auth: string; body: any }[];
let handler: Handler;
let ids = 0;
let purged = 0;

function make() {
  const fakeFetch = async (url: string | URL | Request, init: RequestInit = {}) => {
    const path = String(url).replace('/api/v1', '');
    const headers = init.headers as Record<string, string>;
    calls.push({ path, key: headers['Idempotency-Key'] ?? '', auth: headers.Authorization ?? '', body: init.body ? JSON.parse(String(init.body)) : null });
    const result = await handler(path, init);
    if (result === 'offline') throw new TypeError('Failed to fetch');
    return result instanceof Response ? result : json(result);
  };
  return new RiderApp({
    api: (hooks) => createApi({ ...hooks, fetch: fakeFetch as typeof fetch, sleep: async () => {} }),
    storage,
    uuid: () => `id-${++ids}`,
    purge: async () => void purged++,
  });
}

const happy: Handler = (path) => {
  if (path === '/consents') return { consent_id: 'consent' };
  if (path === '/agent/sessions') return { session_id: 'sid', session_token: 'token' };
  if (path.endsWith('/messages')) return agent('怎么称呼你？');
  if (path === '/candidates/me') return { candidate: { status: 'collecting' }, masked: { name: null, phone: null }, progress: { done: 0, total: 7, fields: [] }, booking: null };
  if (path === '/consents/withdraw') return { receipt_id: 'DEL-1' };
  throw new Error(`unexpected ${path}`);
};
const settle = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
  await new Promise((r) => setImmediate(r));
};
const messagePosts = () => calls.filter((c) => c.path.endsWith('/messages'));

beforeEach(() => {
  storage = new MemoryStore();
  calls = [];
  handler = happy;
  ids = purged = 0;
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout'] });
});

test('同意之前不保存、不发送任何内容', () => {
  const app = make();
  app.send('王小明');
  assert.equal(calls.length, 0);
  assert.equal(storage.data.size, 0);
});

test('先记录同意再开会话，连点只算一次', async () => {
  const app = make();
  await Promise.all([app.start('poster'), app.start('poster')]);
  await settle();
  assert.deepEqual(calls.slice(0, 2).map((c) => c.path), ['/consents', '/agent/sessions']);
  assert.equal(calls.filter((c) => c.path === '/consents').length, 1);
  assert.equal(calls[1]!.body.consent_id, 'consent');
  assert.equal(calls[1]!.body.consent_at, calls[0]!.body.consent_at);
  assert.equal(calls[0]!.body.source_channel, 'poster');
});

test('开始失败后重试，沿用第一次的同意时间和幂等键', async () => {
  handler = () => 'offline';
  const app = make();
  await assert.rejects(app.start('a'));
  const first = calls[0]!;
  handler = happy;
  await app.start('a');
  const again = calls.filter((c) => c.path === '/consents').at(-1)!;
  assert.equal(again.key, first.key);
  assert.equal(again.body.consent_at, first.body.consent_at);
});

test('只按契约返回 session_id 的服务也能对接', async () => {
  handler = (path, init) => (path === '/agent/sessions' ? { session_id: 'only-id' } : happy(path, init));
  const app = make();
  await app.start('a');
  await settle();
  assert.equal(messagePosts()[0]!.auth, 'Bearer only-id');
});

test('断网时的消息先保存，恢复后按顺序补发，幂等键不变', async () => {
  const app = make();
  await app.start('a');
  await settle();
  handler = () => 'offline';
  app.send('一');
  app.send('二');
  await settle();
  assert.equal(app.getState().link, 'down');
  const queued = app.getState().messages.filter((m) => m.state === 'queued');
  assert.deepEqual(queued.map((m) => m.text), ['一', '二']);
  const saved = JSON.parse(storage.getItem(STORAGE_KEY)!);
  assert.equal(saved.messages.filter((m: { state: string }) => m.state === 'queued').length, 2);

  handler = happy;
  calls = [];
  app.setOnline(true);
  await settle();
  assert.deepEqual(messagePosts().map((c) => c.body.text), ['一', '二']);
  assert.deepEqual(messagePosts().map((c) => c.key), queued.map((m) => m.id));
  assert.equal(app.getState().messages.some((m) => m.state === 'queued'), false);
});

test('断网前就在路上的回复，不算恢复联网；没收到恢复通知也会自己重试', async () => {
  const app = make();
  await app.start('a');
  await settle();
  let arrive = (_: unknown) => {};
  handler = (path, init) => (path === '/candidates/me' ? new Promise((r) => (arrive = r)) : happy(path, init));
  void app.refresh();
  await settle();
  app.setOnline(false);
  arrive(await happy('/candidates/me', {}));
  await settle();
  assert.equal(app.getState().link, 'down');

  handler = happy;
  mock.timers.tick(1000);
  await settle();
  assert.equal(app.getState().link, 'back');
  mock.timers.tick(3000);
  assert.equal(app.getState().link, 'ok');
});

test('断网重试间隔逐次加长', async () => {
  const app = make();
  await app.start('a');
  await settle();
  handler = () => 'offline';
  app.send('一');
  await settle();
  calls = [];
  for (const wait of [1000, 2000, 4000]) {
    mock.timers.tick(wait - 1);
    await settle();
    const before = calls.length;
    mock.timers.tick(1);
    await settle();
    assert.equal(calls.length, before + 1, `one attempt after ${wait} ms`);
  }
});

test('重新打开后恢复对话，补发没发完的', async () => {
  const app = make();
  await app.start('a');
  await settle();
  handler = () => 'offline';
  app.send('王小明');
  await settle();
  const pending = app.getState().messages.at(-1)!;
  handler = happy;
  calls = [];
  const reopened = make();
  assert.equal(reopened.getState().messages.at(-1)!.text, '王小明');
  reopened.resume();
  await settle();
  assert.equal(messagePosts()[0]!.key, pending.id);
});

test('服务出错先自动重试，再交给求职者点重发', async () => {
  const app = make();
  await app.start('a');
  await settle();
  handler = () => json({ code: 'internal_error', message: 'x' }, 500);
  app.send('一');
  for (let i = 0; i < 4; i++) {
    await settle();
    mock.timers.tick(15_000);
  }
  await settle();
  assert.equal(app.getState().messages.at(-1)!.state, 'failed');
  handler = happy;
  app.retryFailed();
  await settle();
  assert.equal(app.getState().messages.some((m) => m.state === 'failed'), false);
});

test('身份证号和手机号不保存、不发送', async () => {
  const app = make();
  await app.start('a');
  await settle();
  app.send('我叫王小明，身份证110101199003070011，电话13800138000');
  await settle();
  const everything = JSON.stringify(calls) + JSON.stringify([...storage.data]);
  assert.doesNotMatch(everything, /110101199003070011|13800138000/);
  assert.match(messagePosts().at(-1)!.body.text, /我叫王小明/);
  const count = messagePosts().length;
  app.send('13800138000');
  await settle();
  assert.equal(messagePosts().length, count, 'a bare number is not sent at all');
});

test('服务端确认删除后才清本机数据', async () => {
  const app = make();
  await app.start('a');
  await settle();
  handler = () => json({ code: 'internal_error', message: '服务出错了' }, 500);
  await assert.rejects(app.withdraw());
  assert.ok(storage.getItem(STORAGE_KEY), 'still here, so the applicant can try again');
  assert.equal(purged, 0);
  handler = happy;
  await app.withdraw();
  assert.equal(storage.data.size, 0);
  assert.equal(purged, 1);
  assert.deepEqual(app.getState().ended, { kind: 'withdrawn', receipt: 'DEL-1' });
});

test('上次撤回其实已成功时，再点一次也算成功', async () => {
  const app = make();
  await app.start('a');
  await settle();
  handler = () => json({ code: 'session_revoked', message: 'x' }, 401);
  await app.withdraw();
  assert.equal(storage.data.size, 0);
  assert.equal(app.getState().ended?.kind, 'withdrawn');
});

test('撤回时还在路上的回复不会把数据带回来', async () => {
  const app = make();
  await app.start('a');
  await settle();
  let release = (_: unknown) => {};
  handler = (path, init) => (path.endsWith('/messages') ? new Promise((r) => (release = r)) : happy(path, init));
  app.send('王小明');
  await settle();
  await app.withdraw();
  release(agent('王小明，你好。'));
  await settle();
  assert.equal(storage.data.size, 0);
  assert.equal(app.getState().messages.length, 0);
});

test('另一个标签页删除后，这一页也清空', async () => {
  const app = make();
  await app.start('a');
  await settle();
  storage.removeItem(STORAGE_KEY);
  app.syncFromStorage();
  assert.equal(app.getState().session, null);
  assert.deepEqual(app.getState().ended, { kind: 'expired' });
});

test('登记失效时清空本机数据并说明', async () => {
  const app = make();
  await app.start('a');
  await settle();
  handler = () => json({ code: 'unauthorized', message: 'x' }, 401);
  app.send('一');
  await settle();
  assert.equal(storage.data.size, 0);
  assert.deepEqual(app.getState().ended, { kind: 'expired' });
});

test('本机数据 7 天后自动清除', async () => {
  const app = make();
  await app.start('a');
  await settle();
  const saved = JSON.parse(storage.getItem(STORAGE_KEY)!);
  storage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, savedAt: Date.now() - 8 * 86_400_000 }));
  assert.equal(make().getState().session, null);
  assert.equal(storage.data.size, 0);
});

test('同一时段重复提交用同一个幂等键；公共 Wi-Fi 登录页算断网', async () => {
  const app = make();
  await app.start('a');
  await settle();
  handler = () => new Response('<html>login</html>', { status: 200 });
  await assert.rejects(app.reserve('st', '2027-01-01T10:00:00+08:00'), /网络没连上/);
  const keys = new Set(calls.filter((c) => c.path === '/bookings').map((c) => c.key));
  assert.equal(keys.size, 1);
  await assert.rejects(app.reserve('st', '2027-01-01T10:00:00+08:00'));
  assert.equal(new Set(calls.filter((c) => c.path === '/bookings').map((c) => c.key)).size, 1);
});

test('手机不让保存数据时仍可用，并提醒', async () => {
  storage.setItem = () => {
    throw new DOMException('full', 'QuotaExceededError');
  };
  const app = make();
  await app.start('a');
  await settle();
  assert.equal(app.getState().canStore, false);
  assert.ok(app.getState().messages.length > 1);
});
