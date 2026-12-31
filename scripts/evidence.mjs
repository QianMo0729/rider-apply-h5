// Copies the latest test run into docs/, small enough to commit. Run it after the tests:
//   npm run evidence -- docker     after `docker compose run --rm tests`: docs/TEST_REPORT.md
//   npm run evidence -- macos      after `npm test`: docs/evidence/macos/, plus contact sheets of every screenshot
//   npm run evidence -- ios        after `npm run test:ios`: docs/evidence/ios/
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir, userInfo } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = (...path) => join(root, ...path);
const kind = process.argv[2];
const en = process.env.REPORT_LANG === 'en';
if (!['docker', 'macos', 'ios'].includes(kind)) throw new Error(en ? 'Use npm run evidence -- docker, macos or ios.' : '用法：npm run evidence -- docker、macos 或 ios');

/** Logs name this computer's folders, account and network address. None of that belongs in the repository. */
const LAN = /\b(?:10(?:\.\d{1,3}){3}|(?:192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2})\b/g;
async function copyText(from, to) {
  const text = (await readFile(from, 'utf8')).replaceAll(root, '.').replaceAll(homedir(), '~').replace(LAN, '<局域网地址>');
  if (new RegExp(`\\b${userInfo().username}\\b`, 'i').test(text)) throw new Error(en ? `Skipped ${from} because it contains the local account name.` : `${from} 里还有本机账号名，没有写入`);
  await writeFile(to, text);
}

const target = at('docs/evidence', kind);
await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
if (kind === 'ios') {
  await copyText(at('reports/ios/RESULT.md'), join(target, 'RESULT.md'));
  await copyText(at('reports/ios/RESULT.en.md'), join(target, 'RESULT.en.md'));
} else {
  await copyText(at('reports/TEST_REPORT.md'), kind === 'docker' ? at('docs/TEST_REPORT.md') : join(target, 'TEST_REPORT.md'));
  await copyText(at('reports/TEST_REPORT.en.md'), kind === 'docker' ? at('docs/TEST_REPORT.en.md') : join(target, 'TEST_REPORT.en.md'));
  await copyText(at('reports/performance.json'), join(target, 'performance.json'));
  await mkdir(join(target, 'logs'));
  for (const name of await readdir(at('reports/logs'))) await copyText(at('reports/logs', name), join(target, 'logs', name));
}

if (kind !== 'docker') {
  const ENGINES = { android: 'chromium', iphone: 'webkit' };
  const TEXT = { 100: '100', '150页面缩放': '150-zoom', '150系统字号': '150-font', '150微信字号': '150-wechat' };
  const screens = at('docs/evidence/screens');
  const browser = await chromium.launch();

  /** One picture with every screenshot of a folder, or the chosen ones, each with its name above it. */
  const sheet = async (folder, path, columns, width, only) => {
    const files = only ?? (await readdir(folder)).filter((f) => f.endsWith('.png')).sort();
    const tiles = await Promise.all(
      files.map(async (f) => {
        const data = (await readFile(join(folder, f))).toString('base64');
        return `<figure>${only ? '' : `<figcaption>${f.replace('.png', '')}</figcaption>`}<img src="data:image/png;base64,${data}"></figure>`;
      }),
    );
    const page = await browser.newPage({ viewport: { width: columns * (width + 16) + 16, height: 100 } });
    await page.setContent(`<style>
      body { margin: 16px; display: grid; grid-template-columns: repeat(${columns}, ${width}px); gap: 16px; background: #8a918d; font: 15px sans-serif; color: #fff }
      figure { margin: 0 } figcaption { padding-bottom: 4px } img { width: ${width}px; display: block }
    </style>${tiles.join('')}`);
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    await page.screenshot({ path, type: 'jpeg', quality: 72, fullPage: true });
    await page.close();
    console.log(`${path.replace(`${root}/`, '')}  ${files.length} ${en ? 'screenshots' : '张'}`);
  };

  const jobs = [];
  const enqueue = (...args) => jobs.push(() => sheet(...args));
  if (kind === 'ios') {
    enqueue(at('reports/ios'), join(target, 'safari.jpg'), 7, 300);
    const english = (await readdir(at('reports/ios'))).filter((name) => /^\d\d-English-.*\.png$/.test(name)).sort();
    if (english.length) enqueue(at('reports/ios'), join(target, 'safari-en.jpg'), 7, 300, english);
  } else {
    await rm(screens, { recursive: true, force: true });
    await mkdir(screens, { recursive: true });
    for (const [project, engine] of Object.entries(ENGINES)) {
      const folder = at('reports/screenshots', project);
      enqueue(folder, join(screens, `${engine}-journey.jpg`), 7, 320);
      for (const f of (await readdir(folder, { withFileTypes: true })).filter((d) => d.isDirectory())) {
        const [width, text] = f.name.split('-');
        if (TEXT[text]) enqueue(join(folder, f.name), join(screens, `${engine}-${width}-${TEXT[text]}.jpg`), 9, 240);
      }
    }
    const english = join(screens, 'en');
    await mkdir(english, { recursive: true });
    for (const [project, engine] of Object.entries(ENGINES)) {
      const source = at('reports/screenshots', project, 'en');
      const sizes = { 100: '100', '150-zoom': '150-zoom', '150-system-text': '150-font', '150-WeChat-text': '150-wechat' };
      for (const width of [375, 390, 414]) {
        for (const [size, suffix] of Object.entries(sizes)) {
          enqueue(join(source, `${width}-${size}`), join(english, `${engine}-${width}-${suffix}.jpg`), 9, 240);
        }
      }
    }
    const selected = ['01-consent', '05-birth-month', '08-policy-answer', '12-stations', '16-booked', '19-my-info'].map((n) => n + '.png');
    enqueue(at('reports/screenshots/iphone/en/390-100'), at('docs/evidence/cover-en.jpg'), 6, 300, selected);
    const cover = ['01-告知同意', '03-出生年月', '05-政策回答', '07-站点卡片', '09-预约成功', '30-我的信息'].map((n) => `${n}.png`);
    enqueue(at('reports/screenshots/iphone'), at('docs/evidence/cover.jpg'), 6, 300, cover);
  }
  // Limit peak browser memory on laptops while rendering both language editions.
  for (let offset = 0; offset < jobs.length; offset += 3) await Promise.all(jobs.slice(offset, offset + 3).map((run) => run()));
  await browser.close();
}
