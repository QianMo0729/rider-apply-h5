import { t } from './locale.ts';
import type { Source } from './types.ts';

// ---- Policy sources ---------------------------------------------------------

const MARK = /[〔（(【[]?\s*(?:出处|来源|依据|Source)\s*[:：]\s*《([^》]+)》\s*(?:版本\s*)?([^〕）)】\]\n]*)[〕）)】\]]?/g;

/**
 * Contract v1 has no field for policy sources, so Task 1 can only put them in the reply text.
 * Split that text into the answer, its sources and whatever follows (usually the open question).
 */
export function splitReply(reply: string, sources?: Source[]) {
  // English sources use plain brackets so the text is readable in an exported transcript, too.
  reply = reply.replace(/\[Source: ([^\]\n]+?) (v[\d.]+)\]/gi, '[Source: 《$1》$2]');
  const found: Source[] = [];
  let first = -1;
  let last = -1;
  for (const m of reply.matchAll(MARK)) {
    if (first < 0) first = m.index;
    last = m.index + m[0].length;
    found.push({ doc: m[1]!.trim(), version: m[2]!.trim() });
  }
  if (first < 0) return { answer: reply.trim(), sources: sources ?? [], followUp: '' };
  return {
    answer: reply.slice(0, first).trim(),
    sources: sources?.length ? sources : found,
    followUp: reply.slice(last).replace(/^[\s。]+/, '').trim(),
  };
}

// ---- Sensitive numbers --------------------------------------------------------

export type Sensitive = 'id' | 'bank' | 'phone';

// Each pattern captures the character before the number. A lookbehind would be shorter,
// but iOS before 16.4 cannot parse one and the whole script would fail to load.
const PATTERNS: [Sensitive, RegExp, string][] = [
  ['id', /(^|\D)\d{6}[ -]?(?:19|20)\d{2}[ -]?\d{4}[ -]?\d{3}[\dXx](?!\d)/g, t('〔身份证号已隐去〕', '[ID number removed]')],
  ['bank', /(^|\D)(?:\d[ -]?){15,18}\d(?!\d)/g, t('〔银行卡号已隐去〕', '[bank card removed]')],
  ['phone', /(^|\D)(?:\+?86[ -]?)?1[3-9]\d(?:[ -]?\d{4}){2}(?!\d)/g, t('〔手机号已隐去〕', '[phone removed]')],
];

/** Chinese keyboards can type １３８; convert digits only, so punctuation stays as written. */
const toHalfWidth = (s: string) => s.replace(/[０-９Ｘｘ＋－]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

/** Numbers the application never needs are removed on the phone, before being stored or sent. */
export function redact(input: string): { text: string; found: Sensitive[]; empty: boolean } {
  let text = toHalfWidth(input).trim();
  const found: Sensitive[] = [];
  for (const [kind, pattern, label] of PATTERNS) {
    const next = text.replace(pattern, `$1${label}`);
    if (next !== text) found.push(kind);
    text = next;
  }
  if (!found.length) return { text, found, empty: text === '' };
  const rest = text
    .replace(/〔[^〕]*已隐去〕|\[(?:ID number|bank card|phone) removed\]/g, '')
    .replace(/\b(?:my|is|phone|number|id|bank|card)\b/gi, '')
    .replace(/[\s，,。.、:：]|我的|手机号?|电话|身份证号?|银行卡号?|是/g, '');
  return { text, found, empty: rest === '' };
}

export const maskPhone = (phone: string) => `${phone.slice(0, 3)}****${phone.slice(-4)}`;
export const isPhone = (value: string) => /^1[3-9]\d{9}$/.test(value);

// ---- Entry channel --------------------------------------------------------------

/** Anything that is not a plain channel code is dropped rather than passed on. */
export function readChannel(search: string): string {
  const value = new URLSearchParams(search).get('source_channel') ?? '';
  return /^[A-Za-z0-9_-]{1,64}$/.test(value) ? value : 'direct';
}

// ---- Distance and links -----------------------------------------------------------

export const distanceText = (m: number) =>
  m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} ${t('米', 'm')}` : `${(m / 1000).toFixed(1)} ${t('公里', 'km')}`;

export const mapLink = (template: string, s: { lat: number; lng: number; name: string }) =>
  template
    .replace(/\{lat\}/g, String(s.lat))
    .replace(/\{lng\}/g, String(s.lng))
    .replace(/\{name\}/g, encodeURIComponent(s.name));

export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
