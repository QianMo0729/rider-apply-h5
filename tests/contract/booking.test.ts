import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, test } from 'node:test';
import { applicant, registered, schemas, UUID, type Person } from './client.ts';

const { check } = await schemas();

async function options(p: Person) {
  const { body } = await p.api('GET', '/stations/recommendations');
  const [first, second] = body.stations;
  const open = (s: any) => s.slots.filter((x: any) => x.remaining > 0).map((x: any) => x.slot_start as string);
  return { list: body, first, second, open };
}

describe('站点和预约接口', { concurrency: true }, () => {
  test('站点含契约字段、距离和时段，由近到远', async () => {
    const p = await registered();
    const { list } = await options(p);
    check('StationList', list);
    for (const s of list.stations) {
      for (const key of ['id', 'name', 'lat', 'lng', 'open_quota']) assert.ok(key in s, key);
      assert.ok(s.slots.length > 0);
      assert.ok(s.slots.every((x: any) => Date.parse(x.slot_start) > Date.now()));
    }
    const distances = list.stations.map((s: any) => s.distance_m);
    assert.deepEqual(distances, [...distances].sort((a, b) => a - b));
  });

  test('预约含契约字段，候选人状态变为 booked', async () => {
    const p = await registered();
    const { first, open } = await options(p);
    const r = await p.api('POST', '/bookings', { station_id: first.id, slot_start: open(first)[0] });
    assert.equal(r.status, 201);
    check('BookingOut', r.body);
    assert.match(r.body.id, UUID);
    assert.equal(r.body.candidate_id, p.candidateId);
    assert.equal(r.body.station_id, first.id);
    assert.equal(Date.parse(r.body.slot_start), Date.parse(open(first)[0]));
    assert.equal(r.body.status, 'booked');
    const { candidate } = (await p.api('GET', '/candidates/me')).body;
    assert.equal(candidate.status, 'booked');
    assert.equal(candidate.station_id, first.id);
  });

  test('没填完 7 项不能约，每人只能有一个预约', async () => {
    const early = await applicant();
    const { first, open } = await options(early);
    assert.equal((await early.api('POST', '/bookings', { station_id: first.id, slot_start: open(first)[0] })).body.code, 'candidate_incomplete');
    const p = await registered();
    await p.api('POST', '/bookings', { station_id: first.id, slot_start: open(first)[0] });
    const again = await p.api('POST', '/bookings', { station_id: first.id, slot_start: open(first)[1] });
    assert.equal(again.status, 409);
    assert.equal(again.body.code, 'booking_exists');
  });

  test('10 人同时抢 3 个名额，正好 3 人成功，不超卖', async () => {
    const ns = randomUUID();
    const people = await Promise.all(Array.from({ length: 10 }, () => registered(ns)));
    const { first, open } = await options(people[0]!);
    const slot_start = open(first)[0];
    const results = await Promise.all(people.map((p) => p.api('POST', '/bookings', { station_id: first.id, slot_start })));
    assert.equal(results.filter((r) => r.status === 201).length, 3);
    assert.ok(results.filter((r) => r.status !== 201).every((r) => r.status === 409 && r.body.code === 'slot_full'));
  });

  test('同一幂等键重复提交只约一次', async () => {
    const p = await registered();
    const { first, open } = await options(p);
    const body = { station_id: first.id, slot_start: open(first)[0] };
    const key = randomUUID();
    const [a, b] = await Promise.all([p.api('POST', '/bookings', body, key), p.api('POST', '/bookings', body, key)]);
    assert.equal(a.body.id, b.body.id);
    const after = (await options(p)).first;
    assert.equal(after.open_quota, first.open_quota - 1);
  });

  test('改约保留预约编号，释放旧时段、占用新时段', async () => {
    const p = await registered();
    const { first, second, open } = await options(p);
    const { body: b } = await p.api('POST', '/bookings', { station_id: first.id, slot_start: open(first)[0] });
    const moved = await p.api('PATCH', `/bookings/${b.id}`, { station_id: second.id, slot_start: open(second)[1] });
    assert.equal(moved.status, 200);
    assert.equal(moved.body.id, b.id);
    assert.equal(moved.body.station_id, second.id);
    const after = await options(p);
    assert.equal(after.first.open_quota, first.open_quota);
    assert.equal(after.second.open_quota, second.open_quota - 1);
  });

  test('改约失败时原预约不变', async () => {
    const ns = randomUUID();
    const p = await registered(ns);
    const { first, open } = await options(p);
    const { body: b } = await p.api('POST', '/bookings', { station_id: first.id, slot_start: open(first)[0] });
    const others = await Promise.all([1, 2, 3].map(() => registered(ns)));
    await Promise.all(others.map((o) => o.api('POST', '/bookings', { station_id: first.id, slot_start: open(first)[1] })));
    const moved = await p.api('PATCH', `/bookings/${b.id}`, { station_id: first.id, slot_start: open(first)[1] });
    assert.equal(moved.body.code, 'slot_full');
    const now = (await p.api('GET', `/bookings/${b.id}`)).body;
    assert.equal(now.status, 'booked');
    assert.equal(now.slot_start, b.slot_start);
  });

  test('重复取消不报错，取消后可以再约', async () => {
    const p = await registered();
    const { first, open } = await options(p);
    const { body: b } = await p.api('POST', '/bookings', { station_id: first.id, slot_start: open(first)[0] });
    for (let i = 0; i < 2; i++) {
      const r = await p.api('POST', `/bookings/${b.id}/cancel`);
      assert.equal(r.status, 200);
      assert.equal(r.body.status, 'cancelled');
    }
    assert.equal((await options(p)).first.open_quota, first.open_quota);
    assert.equal((await p.api('PATCH', `/bookings/${b.id}`, { station_id: first.id, slot_start: open(first)[0] })).body.code, 'booking_not_active');
    assert.equal((await p.api('POST', '/bookings', { station_id: first.id, slot_start: open(first)[0] })).status, 201);
  });

  test('不存在的站点、过去的时间、别人的预约都会拒绝', async () => {
    const [p, stranger] = await Promise.all([registered(), registered()]);
    const { first, open } = await options(p);
    assert.equal((await p.api('POST', '/bookings', { station_id: 'nope', slot_start: open(first)[0] })).status, 404);
    assert.equal((await p.api('POST', '/bookings', { station_id: first.id, slot_start: '2020-01-01T10:00:00+08:00' })).body.code, 'slot_unavailable');
    const { body: b } = await p.api('POST', '/bookings', { station_id: first.id, slot_start: open(first)[0] });
    for (const [method, path, body] of [['GET', '', undefined], ['POST', '/cancel', undefined], ['PATCH', '', { station_id: first.id, slot_start: open(first)[1] }]] as const) {
      assert.equal((await stranger.api(method, `/bookings/${b.id}${path}`, body)).status, 404);
    }
  });
});
