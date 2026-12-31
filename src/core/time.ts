// Stations run on China time, so slots are always shown in UTC+8 whatever the phone is set to.

const OFFSET = 8 * 3600_000;
const DAY = 86_400_000;
const WEEK = '日一二三四五六';

const shifted = (at: string | number) => new Date(new Date(at).getTime() + OFFSET);
const dayNumber = (at: string | number) => Math.floor((new Date(at).getTime() + OFFSET) / DAY);
const two = (n: number) => String(n).padStart(2, '0');

export function clock(at: string | number): string {
  const d = shifted(at);
  return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
}

export function dateText(at: string | number): string {
  const d = shifted(at);
  return `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
}

export const weekText = (at: string | number) => `周${WEEK[shifted(at).getUTCDay()]}`;

export function relativeDay(at: string | number, now: number): string {
  return ['今天', '明天', '后天'][dayNumber(at) - dayNumber(now)] ?? '';
}

/** "明天 10:00", or "1月4日 10:00" when there is no everyday word for the day. */
export const shortSlot = (at: string, now: number) => `${relativeDay(at, now) || dateText(at)} ${clock(at)}`;

/** Unambiguous form for confirmations: "明天 1月1日 周五 10:00". */
export const fullSlot = (at: string, now: number) =>
  [relativeDay(at, now), dateText(at), weekText(at), clock(at)].filter(Boolean).join(' ');

export function dateTimeText(at: string | number): string {
  const d = shifted(at);
  return `${d.getUTCFullYear()}年${dateText(at)} ${clock(at)}`;
}

export function groupByDay<T extends { slot_start: string }>(slots: T[]): { day: string; slots: T[] }[] {
  const groups = new Map<number, T[]>();
  for (const slot of slots) {
    const key = dayNumber(slot.slot_start);
    groups.set(key, [...(groups.get(key) ?? []), slot]);
  }
  return [...groups.values()].map((list) => ({ day: list[0]!.slot_start, slots: list }));
}
