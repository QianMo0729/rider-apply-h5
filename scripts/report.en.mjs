// Both report languages read the same measured results. The original log files are left untouched.
import { testLabel } from './test-labels.mjs';

export const STEP_EN = {
  types: 'Application types', 'types-tests': 'Test types', unit: 'Unit tests', licenses: 'Dependency inventory and declared exception',
  build: 'Build and compressed size limits', contract: 'API contract', e2e: 'Mobile browser emulation',
  perf: '4G simulation in both languages', acceptance: 'Acceptance references',
};

export function englishReport({ steps, groups, all, green, seconds, revision, command, version, origins, now, host, acceptance, performance }) {
  const title = green ? 'Passed' : 'Failed';
  const counts = (set) => ['passed', 'failed', 'skipped'].map((state) => set.filter((t) => t.status === state).length).join(' / ');
  const lines = [
    '# Test report', '', '[中文版](TEST_REPORT.md)', '',
    '**' + title + ' · ' + all.passed + ' passed, ' + all.failed + ' failed, ' + all.skipped + ' skipped in ' + seconds + ' s.**',
    '', 'Generated from the same run as the Chinese report. All applicants and stations are synthetic.',
    'Chromium and WebKit emulated mobile viewports, touch and user agents. No physical phone, Android OS or WeChat client was used.',
    '', '## Run details', '',
    '| Item | Value |', '|---|---|',
    '| Time (UTC+8) | ' + now + ' |',
    '| Command | `' + command + '` |',
    '| Platform | ' + host + ' |', '| Node | ' + process.version + ' |',
    '| Browsers | Chromium ' + version('chromium') + ' and WebKit ' + version('webkit') + ' |',
    ...(revision ? ['| Revision | `' + revision + '` |'] : []),
    '| H5 | ' + origins.H5_ORIGIN + ' |', '| Mock | ' + origins.API_ORIGIN + ' |',
    '', '## Checks', '', '| Step | Command | Result | Passed / failed / skipped | Time |', '|---|---|---|---|---|',
  ];
  for (const step of steps) {
    const tally = groups[step.id] ? counts(groups[step.id]) : '—';
    lines.push('| ' + STEP_EN[step.id] + ' | `' + step.command.replaceAll('|', '\\|') + '` | ' + (step.ok ? 'Pass' : 'Fail') +
      ' | ' + tally + ' | ' + step.seconds + ' s |');
  }
  lines.push('', 'The acceptance table references ' + acceptance.cited + ' distinct tests. Unverified references: ' + acceptance.unproven.length + '.',
    'The inventory permits one disclosed exception, typing-extensions (PSF-2.0) in the Python mock. Client approval is still required.');
  const skipped = [...groups.e2e, ...groups.contract, ...groups.unit, ...groups.perf].filter((t) => t.status === 'skipped');
  if (skipped.length) {
    lines.push('', '### Skipped checks', '');
    for (const t of skipped) {
      const note = t.notes?.find((n) => n.type === 'skip')?.description ?? '';
      const reason = note.includes('Linux') && note.includes('WebKit') ? 'Linux WebKit has no MediaRecorder support.' :
        note || 'See the raw log for this run.';
      lines.push('- ' + (t.engine === 'iphone' ? 'WebKit · ' : '') + testLabel(t.title) + ' — ' + reason);
    }
  }
  if (performance) {
    lines.push('', '## First screen', '',
      performance.browser + ', ' + performance.machine + ', CPU slowed by a factor of four. ' + performance.runs +
        ' cold loads per language and network. Times are median / slowest in milliseconds.',
      'The limit is ' + performance.limitMs + ' ms for largest contentful paint on both networks and readiness on Fast 4G.',
      '', '| Language and network | First content | Largest content | Ready | Transfer |', '|---|---|---|---|---|');
    const ms = (s) => s.median + ' / ' + s.max;
    for (const [name, n] of Object.entries(performance.networks)) {
      lines.push('| ' + (name.startsWith('EN ') ? name : 'ZH ' + name) + ' | ' + ms(n.firstPaint) + ' | ' + ms(n.largestPaint) + ' | ' + ms(n.usable) + ' | ' + n.transferKB + ' KB |');
    }
    lines.push('', 'Local measurements exclude public DNS and TLS setup. Repeat on real mobile networks after deployment.');
  }
  const table = new Map();
  const durations = [];
  for (const t of groups.e2e) {
    const name = t.file.replace('.spec.ts', '') + ' · ' + testLabel(t.title);
    table.set(name, { ...table.get(name), [t.engine]: t });
    for (const n of t.notes) if (n.type === '断网时长') durations.push((t.engine === 'iphone' ? 'WebKit ' : 'Chromium ') + parseFloat(n.description) + ' s');
  }
  if (durations.length) lines.push('', 'Measured offline intervals were ' + durations.join(' and ') + '.');
  lines.push('', '## Browser checks', '', '| Case | Chromium | WebKit |', '|---|---|---|');
  const cell = (t) => !t ? '—' : t.status === 'skipped' ? 'Skipped' : (t.status === 'passed' ? 'Pass ' : 'Fail ') + (t.ms / 1000).toFixed(1) + ' s';
  for (const [name, pair] of table) lines.push('| ' + name.replaceAll('|', '\\|') + ' | ' + cell(pair.android) + ' | ' + cell(pair.iphone) + ' |');
  for (const [title, list] of [['Contract tests', groups.contract], ['Unit tests', groups.unit]]) {
    lines.push('', '## ' + title, '');
    for (const item of list) lines.push('- ' + item.status + ' · ' + testLabel(item.title));
  }
  return lines.join('\n') + '\n';
}
