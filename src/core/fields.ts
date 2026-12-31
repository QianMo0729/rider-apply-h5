import { t } from './locale.ts';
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
  /** Use compact labels for the seven steps. The accessible name includes full labels. */
  short: string;
  options?: { text: string; value: string | boolean | null }[];
}

const same = (...texts: string[]) => texts.map((text) => ({ text, value: text }));

export const FIELDS: Field[] = [
  { key: 'name_token', label: t('称呼', 'Name'), short: t('称呼', 'Name') },
  { key: 'birth_ym', label: t('出生年月', 'Birth month and year'), short: t('年月', 'DOB') },
  { key: 'area_text', label: t('意向区域', 'Area'), short: t('区域', 'Area') },
  {
    key: 'job_type',
    label: t('岗位意向', 'Job type'),
    short: t('岗位', 'Job'),
    options: [
      { text: t('全职', 'Full-time'), value: 'fulltime' },
      { text: t('兼职', 'Part-time'), value: 'parttime' },
      { text: t('还没想好', 'Undecided'), value: 'undecided' },
    ],
  },
  {
    key: 'has_ebike',
    label: t('电动车', 'E-bike'),
    short: t('车辆', 'Bike'),
    options: [
      { text: t('有', 'Yes'), value: true },
      { text: t('没有', 'No'), value: false },
      { text: t('还不确定', 'Not sure'), value: null },
    ],
  },
  { key: 'start_text', label: t('到岗时间', 'Start date'), short: t('到岗', 'Start'), options: same(t('马上可以', 'Now'), t('一周内', 'Within a week'), t('一个月内', 'Within a month')) },
  {
    key: 'experience_text',
    label: t('配送经验', 'Experience'),
    short: t('经验', 'Exp.'),
    options: same(t('没做过', 'None'), t('不到 1 年', 'Under 1 year'), t('1 到 3 年', '1 to 3 years'), t('3 年以上', 'Over 3 years')),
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
