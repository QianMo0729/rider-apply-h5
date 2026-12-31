import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';
import { CONSENT_ITEMS, CONSENT_VERSION, NOTICES } from '../../src/core/consent.ts';
import { buildCopy } from '../../src/core/copy.ts';
import { FIELDS, nextField, normalizeProgress } from '../../src/core/fields.ts';
import { clock, dateTimeText, fullSlot, groupByDay, shortSlot } from '../../src/core/time.ts';
import type { ExportData } from '../../src/core/types.ts';

// ---- consent -------------------------------------------------------------------

/** Published wordings. Add a line for every new version; never edit an old one. */
const PUBLISHED: Record<string, string> = { '1.0.0': 'e7133c4ed53488a9', '1.0.0-en': 'a582691f94fc8005' };

test('告知内容改动必须升级版本号', () => {
  const hash = createHash('sha256').update(JSON.stringify(CONSENT_ITEMS)).digest('hex').slice(0, 16);
  assert.equal(hash, PUBLISHED[CONSENT_VERSION], `版本 ${CONSENT_VERSION} 的告知内容变了：请升级 CONSENT_VERSION，并登记新的哈希`);
});

test('English notice has its own version, seven data fields and the same privacy choices', () => {
  const hash = createHash('sha256').update(JSON.stringify(NOTICES.en)).digest('hex').slice(0, 16);
  assert.equal(hash, PUBLISHED['1.0.0-en']);
  const content = NOTICES.en.map(({ text }) => text).join(' ').toLowerCase();
  for (const key of ['name', 'birth month and year', 'area', 'job type', 'e-bike', 'start date', 'experience',
    'phone optional', 'id or card numbers', 'face scans', 'gps', 'people decide', '90 days', '30 days',
    'view', 'edit', 'download', 'withdraw consent', 'delete']) assert.ok(content.includes(key), key);
});

test('告知内容列全所收集的每一项', () => {
  const byLabel = new Map(CONSENT_ITEMS.map((i) => [i.label, i.text]));
  for (const field of FIELDS) assert.ok(byLabel.get('收集')!.includes(field.label), field.label);
  assert.match(byLabel.get('收集')!, /手机号选填/);
  for (const never of ['身份证号', '银行卡', '人脸']) assert.ok(byLabel.get('不收集')!.includes(never));
  assert.match(byLabel.get('用途')!, /录不录用由人决定/);
  assert.match(byLabel.get('保存')!, /90 天.*30 天/);
  for (const right of ['查看', '更正', '下载', '撤回']) assert.ok(byLabel.get('权利')!.includes(right));
});

// ---- progress --------------------------------------------------------------------

test('正好 7 项，顺序与任务 1 一致', () => {
  assert.deepEqual(
    FIELDS.map((f) => f.key),
    ['name_token', 'birth_ym', 'area_text', 'job_type', 'has_ebike', 'start_text', 'experience_text'],
  );
  for (const f of FIELDS) assert.equal(f.short.length, 2);
});

test('进度字段兼容字段名、对象和异常数据', () => {
  assert.deepEqual(normalizeProgress({ done: 1, total: 7, fields: ['birth_ym'] }).fields, [{ key: 'birth_ym', label: '出生年月', value: '' }]);
  const full = normalizeProgress({ done: 1, total: 7, fields: [{ key: 'job_type', label: '岗位', value: '全职' }] });
  assert.deepEqual(full.fields, [{ key: 'job_type', label: '岗位', value: '全职' }]);
  assert.deepEqual(normalizeProgress(null), { done: 0, total: 7, fields: [] });
  assert.equal(normalizeProgress({ done: 99, total: 7, fields: [] }).done, 7);
  assert.deepEqual(normalizeProgress({ fields: [null, {}, 'x'] }).fields, [{ key: 'x', label: 'x', value: '' }]);
});

test('下一项取第一个没填的', () => {
  assert.equal(nextField(normalizeProgress({ done: 0, total: 7, fields: [] })), 'name_token');
  assert.equal(nextField(normalizeProgress({ done: 2, total: 7, fields: ['name_token', 'job_type'] })), 'birth_ym');
  assert.equal(nextField(normalizeProgress({ done: 7, total: 7, fields: FIELDS.map((f) => f.key) })), null);
});

// ---- time -----------------------------------------------------------------------------

test('无论手机和服务器在哪个时区，都按北京时间显示', () => {
  const now = Date.parse('2026-12-31T20:00:00+08:00');
  for (const same of ['2027-01-01T10:00:00+08:00', '2027-01-01T02:00:00Z', '2026-12-31T21:00:00-05:00']) {
    assert.equal(fullSlot(same, now), '明天 1月1日 周五 10:00');
    assert.equal(clock(same), '10:00');
  }
});

test('今天、明天按北京时间零点切换，跨年正确', () => {
  const slot = '2027-01-01T10:00:00+08:00';
  assert.equal(shortSlot(slot, Date.parse('2026-12-31T23:59:00+08:00')), '明天 10:00');
  assert.equal(shortSlot(slot, Date.parse('2027-01-01T00:01:00+08:00')), '今天 10:00');
  assert.equal(shortSlot(slot, Date.parse('2026-12-29T09:00:00+08:00')), '1月1日 10:00');
  assert.equal(dateTimeText('2026-12-31T16:30:00Z'), '2027年1月1日 00:30');
});

test('时段按北京时间的日期分组', () => {
  const slots = ['2027-01-01T10:00:00+08:00', '2027-01-01T23:30:00+08:00', '2027-01-02T00:30:00+08:00'].map((slot_start) => ({ slot_start }));
  assert.deepEqual(groupByDay(slots).map((g) => g.slots.length), [2, 1]);
});

// ---- copy of my data ---------------------------------------------------------------------

test('信息副本包含服务端保存的每一项', () => {
  const data: ExportData = {
    generated_at: '2026-12-31T10:00:00+08:00',
    name: '王小明',
    phone: '13800138000',
    candidate: {
      id: 'c', name_token: 't', phone_token: 'p', birth_ym: '1991-05', area_text: '东湖街道', job_type: 'parttime', has_ebike: false,
      start_text: '一周内', experience_text: '没做过', source_channel: 'poster', consent_version: '1.0.0',
      consent_at: '2026-12-31T09:00:00+08:00', retention_until: '2027-03-31T09:00:00+08:00', status: 'collecting',
    },
    booking: null,
    messages: [{ role: 'user', text: '工资怎么算', at: '2026-12-31T09:01:00+08:00' }],
  };
  const text = buildCopy(data);
  for (const part of ['王小明', '1991年5月', '东湖街道', '兼职', '电动车：没有', '一周内', '没做过', '13800138000', 'poster', '1.0.0', '2026年12月31日 09:00', '2027年3月31日', '没有预约', '我：工资怎么算']) {
    assert.ok(text.includes(part), part);
  }
});

// ---- outdoor legibility --------------------------------------------------------------------

const css = readFileSync(new URL('../../src/styles/app.css', import.meta.url), 'utf8');
const colour = (name: string) => css.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))![1]!;
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

test('所有文字对比度不低于 7:1，阳光下能看清', () => {
  const white = '#ffffff';
  const pairs: [string, string][] = [
    [colour('ink'), white], [colour('ink'), colour('fog')], [colour('ink'), colour('warn')], [colour('ink'), colour('go-tint')],
    [colour('ink-2'), white], [colour('ink-2'), colour('fog')], [white, colour('ink')], [white, colour('go')], [white, colour('stop')],
    [colour('go'), white], [colour('stop'), white],
  ];
  for (const [text, back] of pairs) assert.ok(contrast(text, back) >= 7, `${text} on ${back}: ${contrast(text, back).toFixed(2)}`);
});

test('没有渐变，没有过小的字', () => {
  assert.doesNotMatch(css, /gradient/);
  const small = [...css.matchAll(/font-size: ([\d.]+)rem/g)].map((m) => Number(m[1])).filter((n) => n < 0.9375);
  assert.deepEqual(small, [0.8125]); // only used while text is enlarged, where it renders at about 20px
});

// ---- older phones ------------------------------------------------------------------

test('老手机不认识的选择器单独成条，不连累别的样式', () => {
  // A browser drops the whole rule when it does not know one selector in the list. The build may also merge rules.
  const target = ['safari14.1', 'chrome80'];
  const built = transformSync(css, { loader: 'css', minify: true, target }).code;
  const lists = [...built.matchAll(/([^{}]+)\{/g)].map(([, selectors]) => selectors!);
  assert.ok(lists.some((l) => l.includes(':has(')));
  assert.deepEqual(lists.filter((l) => /:has\(|:focus-visible/.test(l) && l.includes(',')), []);
});

// ---- text size ---------------------------------------------------------------------

test('跟随 iPhone「设置」里的文字大小，最多 150%；微信有自己的字号设置，不叠加', () => {
  const boot = readFileSync(new URL('../../src/boot.js', import.meta.url), 'utf8');
  /** What the script does to the page when iOS reports body text of `points`. Other browsers do not know the font. */
  const size = (points: number | null, userAgent = 'iPhone Safari') => {
    const root = { className: '', style: { fontSize: '' } };
    const style = {
      value: '',
      get font() {
        return this.value;
      },
      set font(v: string) {
        if (points) this.value = v;
      },
    };
    const document = { documentElement: root, head: { append() {} }, createElement: () => ({ style, remove() {} }), addEventListener() {} };
    const page = { document, navigator: { userAgent }, location: { hash: '' }, localStorage: { getItem: () => null } };
    runInNewContext(boot, { ...page, getComputedStyle: () => ({ fontSize: `${points}px` }), parseFloat });
    return root.style.fontSize;
  };
  assert.equal(size(17), '', '标准档位不变');
  assert.equal(size(14), '', '不会缩小');
  assert.equal(Math.round(parseFloat(size(23))), 135);
  assert.equal(size(28), '150%');
  assert.equal(size(53), '150%', '最大档位');
  assert.equal(size(28, 'iPhone MicroMessenger/8.0'), '');
  assert.equal(size(null, 'Android Chrome'), '');
});
