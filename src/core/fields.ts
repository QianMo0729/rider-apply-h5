import type { Progress, ProgressField } from './types.ts';

export type FieldKey =
  | 'name_token'
  | 'birth_ym'
  | 'area_text'
  | 'job_type'
  | 'has_ebike'
  | 'start_text'
  | 'experience_text';

export interface Field {
  key: FieldKey;
  label: string;
  /** Two characters, so seven stops fit across a 375px screen at 150% text. */
  short: string;
  options?: { text: string; value: string | boolean | null }[];
}

const same = (...texts: string[]) => texts.map((text) => ({ text, value: text }));

export const FIELDS: Field[] = [
  { key: 'name_token', label: '称呼', short: '称呼' },
  { key: 'birth_ym', label: '出生年月', short: '年月' },
  { key: 'area_text', label: '意向区域', short: '区域' },
  {
    key: 'job_type',
    label: '岗位意向',
    short: '岗位',
    options: [
      { text: '全职', value: 'fulltime' },
      { text: '兼职', value: 'parttime' },
      { text: '还没想好', value: 'undecided' },
    ],
  },
  {
    key: 'has_ebike',
    label: '电动车',
    short: '车辆',
    options: [
      { text: '有', value: true },
      { text: '没有', value: false },
      { text: '还不确定', value: null },
    ],
  },
  { key: 'start_text', label: '到岗时间', short: '到岗', options: same('马上可以', '一周内', '一个月内') },
  {
    key: 'experience_text',
    label: '配送经验',
    short: '经验',
    options: same('没做过', '不到 1 年', '1 到 3 年', '3 年以上'),
  },
];

export const fieldByKey = (key: string) => FIELDS.find((f) => f.key === key);

/**
 * The contract leaves the element type of `progress.fields` open.
 * Accept plain names ("birth_ym") as well as {key, label, value}.
 */
export function normalizeProgress(raw: unknown): Progress {
  const p = (raw ?? {}) as { done?: unknown; total?: unknown; fields?: unknown };
  const list = Array.isArray(p.fields) ? p.fields : [];
  const fields: ProgressField[] = list.flatMap((item) => {
    const o = typeof item === 'string' ? { key: item } : ((item ?? {}) as Partial<ProgressField>);
    if (!o.key) return [];
    return [{ key: o.key, label: o.label ?? fieldByKey(o.key)?.label ?? o.key, value: o.value ?? '' }];
  });
  const total = typeof p.total === 'number' && p.total > 0 ? p.total : FIELDS.length;
  const done = typeof p.done === 'number' ? Math.min(Math.max(p.done, 0), total) : fields.length;
  return { done, total, fields };
}

export function nextField(progress: Progress): FieldKey | null {
  if (progress.done >= progress.total) return null;
  const have = new Set(progress.fields.map((f) => f.key));
  return FIELDS.find((f) => !have.has(f.key))?.key ?? null;
}
