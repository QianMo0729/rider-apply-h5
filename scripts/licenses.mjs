// Third-party inventory and licence gate.
//   npm run licenses             checks docs/dependencies.json against the lock files; fails on anything not allowed
//   npm run licenses -- --write  rebuilds the inventory (needs node_modules and mock/.venv) and docs/DEPENDENCIES.md
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = (path) => join(root, path);
const ALLOWED = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'PostgreSQL']);
const EXCEPTIONS = {
  'typing-extensions': 'PSF-2.0（Python 官方许可证，宽松、无传染性）。FastAPI 必须依赖它，而 FastAPI 是契约指定的框架，无法去掉。',
};
const SHIPPED = new Set(['react', 'react-dom', 'scheduler']);

async function locked() {
  const { packages } = JSON.parse(await readFile(at('package-lock.json'), 'utf8'));
  const npm = Object.entries(packages)
    .filter(([path]) => path)
    .map(([path, p]) => {
      const name = path.split('node_modules/').pop();
      const use = SHIPPED.has(name) ? 'H5 运行时' : p.dev || p.devOptional ? '测试与类型检查' : 'H5 构建';
      return { ecosystem: 'npm', name, version: p.version, licence: p.license ?? '', use };
    });
  const python = [...(await readFile(at('mock/requirements.txt'), 'utf8')).matchAll(/^([\w.-]+)==(\S+)/gm)].map(([, name, version]) => ({
    ecosystem: 'PyPI',
    name,
    version,
    licence: '',
    use: 'mock 服务',
  }));
  return [...npm, ...python];
}

/** Older packages only state their licence as a classifier or as free text. */
const SPDX = { 'MIT License': 'MIT', 'BSD License': 'BSD-3-Clause', BSD: 'BSD-3-Clause', 'Apache Software License': 'Apache-2.0' };
function pythonLicences() {
  const script = `
import importlib.metadata as m, json
out = {}
for d in m.distributions():
    meta = d.metadata
    found = [c.split(' :: ')[-1] for c in meta.get_all('Classifier') or [] if c.startswith('License ::') and c != 'License :: OSI Approved']
    out[meta['Name'].lower().replace('_', '-')] = meta.get('License-Expression') or (found[0] if found else '') or meta.get('License') or ''
print(json.dumps(out))`;
  const found = JSON.parse(execFileSync(at('mock/.venv/bin/python'), ['-I', '-c', script], { encoding: 'utf8' }));
  return (name) => SPDX[found[name]] ?? found[name];
}

const key = (p) => `${p.ecosystem} ${p.name}@${p.version}`;
const packages = await locked();
const file = at('docs/dependencies.json');

if (process.argv.includes('--write')) {
  const licenceOf = pythonLicences();
  for (const p of packages) p.licence ||= licenceOf(p.name) ?? '';
  packages.sort((a, b) => a.use.localeCompare(b.use, 'zh') || a.name.localeCompare(b.name));
  await writeFile(file, `${JSON.stringify(packages, null, 2)}\n`);
  const rows = packages.map((p) => `| ${p.name} | ${p.version} | ${p.licence} | ${p.use} |`);
  const doc = at('docs/DEPENDENCIES.md');
  const text = await readFile(doc, 'utf8');
  const table = ['| 名称 | 版本 | 许可证 | 用途 |', '|---|---|---|---|', ...rows].join('\n');
  await writeFile(doc, text.replace(/(<!-- inventory -->\n)[\s\S]*?(\n<!-- \/inventory -->)/, (_, a, b) => a + table + b));
}

const inventory = new Map(JSON.parse(await readFile(file, 'utf8')).map((p) => [key(p), p]));
const problems = [];
for (const p of packages) {
  const known = inventory.get(key(p));
  if (!known) problems.push(`${key(p)} 不在清单里，运行 npm run licenses -- --write`);
  else if (p.licence && p.licence !== known.licence) problems.push(`${key(p)} 的许可证和清单不一致`);
  else if (!ALLOWED.has(known.licence) && !EXCEPTIONS[p.name]) problems.push(`${key(p)} 的许可证是「${known.licence}」，不在允许范围内`);
}
if (inventory.size !== packages.length) problems.push(`清单有 ${inventory.size} 项，锁文件有 ${packages.length} 项`);

const counts = {};
for (const { licence } of inventory.values()) counts[licence] = (counts[licence] ?? 0) + 1;
console.log(`${packages.length} 个依赖：${Object.entries(counts).map(([l, n]) => `${l} ${n}`).join('，')}`);
for (const [name, why] of Object.entries(EXCEPTIONS)) console.log(`例外 ${name}：${why}`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
