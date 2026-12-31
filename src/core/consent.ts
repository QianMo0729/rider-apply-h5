/**
 * The consent notice. What the applicant reads and the version that gets submitted ship together,
 * so they cannot drift apart. Changing any wording requires a new version:
 * tests/unit/data.test.ts fails until CONSENT_VERSION and its recorded hash are updated.
 */
export const CONSENT_VERSION = '1.0.0';

export const CONSENT_ITEMS: { label: string; text: string }[] = [
  {
    label: '收集',
    text: '称呼、出生年月、意向区域、岗位意向、电动车、到岗时间、配送经验；手机号选填，用来回电',
  },
  { label: '不收集', text: '身份证号、银行卡、人脸、定位' },
  { label: '用途', text: '只用来招骑手、安排面试，录不录用由人决定' },
  { label: '保存', text: '没录用的 90 天后删除，对话 30 天后删除' },
  { label: '权利', text: '随时查看、更正、下载、撤回删除' },
];
