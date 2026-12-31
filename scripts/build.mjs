// Builds dist/: one script, inlined CSS and a prerendered consent page.
// A single bundle is deliberate. On a weak network, a lazy chunk that fails to load would strand someone mid-application.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build as esbuild } from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const TARGET = ['es2019', 'safari14.1', 'chrome80']; // iOS 14.5+, Android WebView 80+
const BUDGET = { script: 100_000, page: 12_000 }; // gzipped bytes

/** Values a deployer sets through environment variables. See deploy/runtime-config.sh. */
export const DEFAULTS = {
  COMPANY_NAME: '示例招聘方',
  HOTLINE: '000-0000-1807',
  HOTLINE_HOURS: '每天 9:00–18:00',
  MAP_URL: 'https://uri.amap.com/navigation?to={lng},{lat},{name}&mode=ride&callnative=1',
  VOICE: 'server',
  DEMO: 'true',
};
const token = (name) => `\${${name}}`;
const fill = (text, values) => Object.entries(values).reduce((out, [k, v]) => out.replaceAll(token(k), v), text);
const sha = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const shortHash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 10);
const source = (path) => readFile(join(root, 'src', path), 'utf8');

async function prerender() {
  const out = join(root, 'node_modules/.cache/prerender.mjs');
  await esbuild({
    entryPoints: [join(root, 'src/prerender.tsx')],
    outfile: out,
    bundle: true,
    platform: 'node',
    format: 'esm',
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
    logLevel: 'warning',
  });
  const module = await import(`${pathToFileURL(out).href}?${Date.now()}`);
  return module.prerender({ company: token('COMPANY_NAME'), hotline: '', hotlineHours: '', mapUrl: '', voice: 'off', demo: true });
}

export async function build({ quiet = false } = {}) {
  const started = Date.now();
  await rm(dist, { recursive: true, force: true });
  await mkdir(join(dist, 'assets'), { recursive: true });

  const small = (path) =>
    esbuild({ entryPoints: [join(root, 'src', path)], minify: true, write: false, target: TARGET, logLevel: 'warning' });
  const [client, styles, boot, html, page, worker, icon, licences] = await Promise.all([
    esbuild({
      entryPoints: [join(root, 'src/main.tsx')],
      bundle: true,
      minify: true,
      write: false,
      format: 'esm',
      target: TARGET,
      jsx: 'automatic',
      legalComments: 'none',
      define: { 'process.env.NODE_ENV': '"production"' },
      logLevel: 'warning',
    }),
    small('styles/app.css'),
    small('boot.js'),
    prerender(),
    source('index.html'),
    source('sw.js'),
    source('icon.svg'),
    // MIT asks for the notice to travel with the code; the script itself is stripped of comments.
    Promise.all(
      ['react', 'react-dom', 'scheduler'].map(async (name) => {
        const text = await readFile(join(root, 'node_modules', name, 'LICENSE'), 'utf8');
        return `${name}\n\n${text}`;
      }),
    ),
  ]);

  const script = client.outputFiles[0].text;
  const css = styles.outputFiles[0].text.trim();
  const BOOT = boot.outputFiles[0].text.trim();
  const app = `/assets/app-${shortHash(script)}.js`;
  const csp = [
    "default-src 'none'",
    `script-src 'self' ${sha(BOOT)}`,
    `style-src ${sha(css)}`,
    "connect-src 'self'",
    "img-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  const config = `{"company":"${token('COMPANY_NAME')}","hotline":"${token('HOTLINE')}","hotlineHours":"${token('HOTLINE_HOURS')}","mapUrl":"${token('MAP_URL')}","voice":"${token('VOICE')}","demo":${token('DEMO')}}`;
  const values = { CSP: csp, CSS: css, BOOT, APP: app, HTML: html, CONFIG: config, HOTLINE: token('HOTLINE') };
  const template = page.replace(/%([A-Z]+)%/g, (whole, name) => values[name] ?? whole);
  const index = fill(template, DEFAULTS);
  const shell = ['/', app, '/icon.svg'];

  await Promise.all([
    writeFile(join(dist, app), script),
    writeFile(join(dist, 'index.html'), index),
    writeFile(join(dist, 'index.template.html'), template),
    writeFile(join(dist, 'icon.svg'), icon),
    writeFile(join(dist, 'licenses.txt'), licences.join('\n----\n\n')),
    writeFile(join(dist, 'sw.js'), worker.replace('%VERSION%', shortHash(script + template)).replace('%SHELL%', JSON.stringify(shell))),
  ]);

  const size = { script: gzipSync(script).length, page: gzipSync(index).length };
  for (const [name, limit] of Object.entries(BUDGET)) {
    if (size[name] > limit) throw new Error(`${name} is ${size[name]} bytes gzipped, over the ${limit} byte budget`);
  }
  if (!quiet) {
    const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
    console.log(`built in ${Date.now() - started} ms  page ${kb(size.page)}  script ${kb(size.script)} (gzipped)`);
  }
  return size;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await build().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
