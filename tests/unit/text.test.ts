import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distanceText, isPhone, mapLink, maskPhone, readChannel, redact, splitReply, telLink } from '../../src/core/text.ts';

test('政策回答拆成答案、出处和后续问题', () => {
  assert.deepEqual(splitReply('不收押金。\n〔出处：《装备说明》v2.0〕\n接着填：怎么称呼你？'), {
    answer: '不收押金。',
    sources: [{ doc: '装备说明', version: 'v2.0' }],
    followUp: '接着填：怎么称呼你？',
  });
});

test('出处的几种写法都能识别', () => {
  for (const mark of ['（来源：《装备说明》v2.0）', '出处:《装备说明》 版本 v2.0', '[依据：《装备说明》v2.0]', '【出处：《装备说明》v2.0】']) {
    const { answer, sources } = splitReply(`不收押金。${mark}`);
    assert.equal(answer, '不收押金。', mark);
    assert.deepEqual(sources, [{ doc: '装备说明', version: 'v2.0' }], mark);
  }
});

test('有结构化出处字段时优先使用', () => {
  const { answer, sources } = splitReply('不收押金。〔出处：《旧》v1〕', [{ doc: '新', version: 'v9' }]);
  assert.equal(answer, '不收押金。');
  assert.deepEqual(sources, [{ doc: '新', version: 'v9' }]);
});

test('没有出处的回复按普通消息显示', () => {
  assert.deepEqual(splitReply('怎么称呼你？'), { answer: '怎么称呼你？', sources: [], followUp: '' });
});

test('各种写法的身份证号、银行卡号、手机号都能隐去', () => {
  const cases: [string, string, string[]][] = [
    ['我的身份证是110101199003070011', '我的身份证是〔身份证号已隐去〕', ['id']],
    ['110101 19900307 001X 你看下', '〔身份证号已隐去〕 你看下', ['id']],
    ['卡号 6222 0000 0000 0000 000', '卡号 〔银行卡号已隐去〕', ['bank']],
    ['打 138-0013-8000 找我', '打 〔手机号已隐去〕 找我', ['phone']],
    ['+86 13800138000', '〔手机号已隐去〕', ['phone']],
    ['１３８００１３８０００', '〔手机号已隐去〕', ['phone']],
    ['13800138000和13900139000', '〔手机号已隐去〕和〔手机号已隐去〕', ['phone']],
  ];
  for (const [input, text, found] of cases) {
    const r = redact(input);
    assert.equal(r.text, text);
    assert.deepEqual(r.found, found);
  }
});

test('正常回答不会被误删', () => {
  for (const input of ['1991年5月', '199105', '1991-05', '送过 2 年外卖，一天 40 单', '幸福路 12 号', '王小明', 'My', 'Phone', 'Bank']) {
    assert.deepEqual(redact(input), { text: input, found: [], empty: false });
  }
});

test('只有号码的消息隐去后不发送', () => {
  assert.equal(redact('我的手机号是13800138000').empty, true);
  assert.equal(redact('My phone number is 13800138000').empty, true);
  assert.equal(redact('Call me Alex, 13800138000').empty, false);
  assert.equal(redact('叫我王小明，13800138000').empty, false);
});

test('渠道参数不合法时按 direct 处理', () => {
  assert.equal(readChannel('?source_channel=poster_metro_01'), 'poster_metro_01');
  for (const bad of ['', '?source_channel=', '?source_channel=<script>', `?source_channel=${'a'.repeat(65)}`, '?source_channel=a%20b']) {
    assert.equal(readChannel(bad), 'direct');
  }
});

test('手机号打码、距离、电话和导航链接', () => {
  assert.equal(maskPhone('13800138000'), '138****8000'); // the contract's own example
  assert.equal(isPhone('13800138000'), true);
  for (const bad of ['1380013800', '23800138000', '138001380001', '']) assert.equal(isPhone(bad), false);
  assert.equal(distanceText(1130), '1.1 公里');
  assert.equal(distanceText(430), '450 米');
  assert.equal(distanceText(3), '50 米');
  assert.equal(telLink('000-1807-0001'), 'tel:00018070001');
  assert.equal(mapLink('https://m/?to={lng},{lat},{name}', { lat: 1.5, lng: 2.5, name: '东湖 站' }), 'https://m/?to=2.5,1.5,%E4%B8%9C%E6%B9%96%20%E7%AB%99');
});
