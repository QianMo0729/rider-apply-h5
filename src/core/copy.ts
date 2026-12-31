import { FIELDS } from './fields.ts';
import { dateTimeText } from './time.ts';
import type { ExportData } from './types.ts';

const JOB = { fulltime: '全职', parttime: '兼职', undecided: '还没想好' } as const;

/** Plain text on purpose: it opens on any phone, and WeChat users can copy it when downloads are blocked. */
export function buildCopy(d: ExportData): string {
  const c = d.candidate;
  const value: Record<string, string | null> = {
    name_token: d.name,
    birth_ym: c.birth_ym && `${c.birth_ym.slice(0, 4)}年${Number(c.birth_ym.slice(5))}月`,
    area_text: c.area_text,
    job_type: c.job_type && JOB[c.job_type],
    has_ebike: c.has_ebike === null ? '未填或不确定' : c.has_ebike ? '有' : '没有',
    start_text: c.start_text,
    experience_text: c.experience_text,
  };
  const lines = [
    '我的报名信息副本',
    `生成时间：${dateTimeText(d.generated_at)}`,
    '',
    '【报名信息】',
    ...FIELDS.map((f) => `${f.label}：${value[f.key] ?? '未填'}`),
    `回电手机号：${d.phone ?? '未填'}`,
    `来源渠道：${c.source_channel}`,
    '',
    '【同意记录】',
    `告知内容版本：${c.consent_version}`,
    `同意时间：${dateTimeText(c.consent_at)}`,
    `信息保存到：${dateTimeText(c.retention_until)}`,
    '',
    '【面试预约】',
    d.booking ? `${d.booking.station.name}，${dateTimeText(d.booking.slot_start)}` : '没有预约',
    '',
    '【对话记录】',
    ...d.messages.map((m) => `${dateTimeText(m.at)} ${m.role === 'user' ? '我' : 'AI'}：${m.text.replace(/\n/g, ' ')}`),
  ];
  return lines.join('\n');
}
