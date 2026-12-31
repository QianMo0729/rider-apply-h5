import { writeFile } from 'node:fs/promises';
import { cpus, platform } from 'node:os';
import { expect, test } from './h5.ts';

/**
 * Lab measurement: a cold visit with an empty cache and a CPU slowed four times.
 * Network figures are Chrome DevTools' own presets, so anyone can repeat this by hand in DevTools.
 */
const mbps = (n: number) => ((n * 1_000_000) / 8) * 0.9;
const NETWORKS = {
  'Fast 4G': { downloadThroughput: mbps(9), uploadThroughput: mbps(1.5), latency: 60 * 2.75 },
  'Slow 4G': { downloadThroughput: mbps(1.6), uploadThroughput: mbps(0.75), latency: 150 * 3.75 },
};
const RUNS = 5;
const LIMIT = 2000;

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

test('4G 首屏不超过 2 秒，且 2 秒内可以操作', async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  type Result = { paint: number[]; largest: number[]; ready: number[]; kilobytes: number };
  const results: Record<string, Result> = {};

  for (const [name, network] of Object.entries(NETWORKS).flatMap(([label, net]) =>
    [[label, net], [`EN ${label}`, net]] as const)) {
    const r: Result = { paint: [], largest: [], ready: [], kilobytes: 0 };
    results[name] = r;
    for (let i = 0; i < RUNS; i++) {
      const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, ...network });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.addInitScript(() => {
        const seen = window as unknown as { ready?: number; largest?: number };
        new PerformanceObserver((l) => (seen.largest = l.getEntries().pop()!.startTime)).observe({
          type: 'largest-contentful-paint',
          buffered: true,
        });
        // The page is usable once React has attached its handlers to the consent checkbox.
        const look = () => {
          const box = document.querySelector('input[type=checkbox]');
          if (box && Object.keys(box).some((k) => k.startsWith('__reactProps'))) seen.ready = performance.now();
          else requestAnimationFrame(look);
        };
        look();
      });
      await page.goto(name.startsWith('EN ') ? '/en/?source_channel=perf' : '/?source_channel=perf');
      await page.waitForFunction(() => 'ready' in window);
      await page.waitForTimeout(200);
      const m = await page.evaluate(() => {
        const seen = window as unknown as { ready: number; largest: number };
        const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
        return {
          paint: performance.getEntriesByName('first-contentful-paint')[0]!.startTime,
          largest: seen.largest,
          ready: seen.ready,
          bytes: (entries as PerformanceResourceTiming[]).reduce((sum, e) => sum + e.transferSize, 0),
        };
      });
      r.paint.push(Math.round(m.paint));
      r.largest.push(Math.round(m.largest));
      r.ready.push(Math.round(m.ready));
      r.kilobytes = Math.round(m.bytes / 102.4) / 10;
      await context.close();
    }
  }

  const report = {
    kind: '实验室模拟（Chromium 限速 + CPU 降速 4 倍），不是真机实测',
    kind_en: 'Local Chromium emulation with network throttling and 4× CPU slowdown. No physical phone.',
    limitMs: LIMIT,
    runs: RUNS,
    browser: `Chromium ${browser.version()}`,
    machine: `${platform()} ${cpus()[0]?.model.replace('unknown', '').trim() || process.arch}`,
    networks: Object.fromEntries(
      Object.entries(results).map(([name, r]) => [
        name,
        {
          transferKB: r.kilobytes,
          firstPaint: { median: median(r.paint), max: Math.max(...r.paint), all: r.paint },
          largestPaint: { median: median(r.largest), max: Math.max(...r.largest), all: r.largest },
          usable: { median: median(r.ready), max: Math.max(...r.ready), all: r.ready },
        },
      ]),
    ),
  };
  await writeFile('reports/performance.json', `${JSON.stringify(report, null, 2)}\n`);

  // The slowest run counts, not the average. Slow 4G is held to the same limit for the first screen.
  for (const prefix of ['', 'EN ']) {
    const fast = results[prefix + 'Fast 4G']!;
    expect(Math.max(...fast.largest)).toBeLessThanOrEqual(LIMIT);
    expect(Math.max(...fast.ready)).toBeLessThanOrEqual(LIMIT);
    expect(Math.max(...results[prefix + 'Slow 4G']!.largest)).toBeLessThanOrEqual(LIMIT);
  }
});
