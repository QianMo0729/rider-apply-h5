// A URL selects the language. Both pages use the same origin, storage, routes and API.
// Each build-time render has its own locale. No tracking cookie or language detection is needed.
declare const __PRERENDER_EN__: boolean;
export const english = typeof document === 'undefined'
  ? typeof __PRERENDER_EN__ !== 'undefined' && __PRERENDER_EN__
  : document.documentElement.lang === 'en';

export const t = (zh: string, en: string): string => english ? en : zh;
export const language = t('zh-CN', 'en');
export const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Cached choices can outlive a language change. Never rewrite messages typed by the user.
const choices = [
  ['东湖街道', 'East Lake'], ['北门街道', 'North Gate'], ['西桥街道', 'West Bridge'], ['南市街道', 'South Market'],
  ['全职', 'Full-time'], ['兼职', 'Part-time'], ['还没想好', 'Undecided'],
  ['有', 'Yes'], ['没有', 'No'], ['还不确定', 'Not sure'],
  ['马上可以', 'Now'], ['一周内', 'Within a week'], ['一个月内', 'Within a month'],
  ['没做过', 'None'], ['不到 1 年', 'Under 1 year'], ['1 到 3 年', '1 to 3 years'], ['3 年以上', 'Over 3 years'],
  ['选站点约面试', 'Choose a station'], ['转人工', 'Talk to staff'], ['工资怎么算', 'How is pay calculated?'],
  ['要交押金吗', 'Is there a deposit?'], ['有没有保险', 'Am I insured?'],
  ['我约的什么时候', 'When is my interview?'], ['面试要带什么', 'What should I bring?'],
] as const;
export const quickText = (value: string) =>
  choices.find(([zh, en]) => value === zh || value === en)?.[english ? 1 : 0] ?? value;

export const birthText = (ym: string) => t(`${ym.slice(0, 4)}年${Number(ym.slice(5))}月`, `${monthNames[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`);
