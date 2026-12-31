// Compare Playwright reports by test ID AND browser. Preserve each outcome independently.
// node docs/compare-browsers.mjs docker-reports mac-reports [mac-recheck] > browser-results.json
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { testLabel } from '../scripts/test-labels.mjs';

const [dockerDir, macDir, recheckDir] = process.argv.slice(2);
assert(dockerDir && macDir, '需要两个测试结果目录 / Provide the Docker and macOS report directories.');

async function readRun(dir) {
  const data = JSON.parse(await readFile(join(dir, 'e2e.json'), 'utf8'));
  const rows = new Map();
  function visit(suite, trail) {
    for (const spec of suite.specs ?? []) {
      const title = [...trail, spec.title].join(' › ');
      for (const test of spec.tests) {
        const key = spec.id + '/' + test.projectName;
        assert(!rows.has(key), key);
        assert.equal(test.results.length, 1, key);
        const { status, duration } = test.results[0];
        rows.set(key, { id: spec.id, project: test.projectName, file: spec.file, title, status, duration });
      }
    }
    for (const child of suite.suites ?? []) visit(child, child.title === child.file ? trail : [...trail, child.title]);
  }
  for (const suite of data.suites) visit(suite, []);
  assert(rows.size);
  return { rows, started: data.stats.startTime };
}

const docker = await readRun(dockerDir);
const mac = await readRun(macDir);
const recheck = recheckDir ? await readRun(recheckDir) : null;
assert.deepEqual([...docker.rows.keys()].sort(), [...mac.rows.keys()].sort());
const result = ({ status, duration }) => ({ status, ms: duration });
const cases = [];
for (const [key, d] of docker.rows) {
  const m = mac.rows.get(key);
  const r = recheck?.rows.get(key);
  for (const row of [m, r].filter(Boolean)) {
    assert.equal(row.file, d.file, key);
    assert.equal(row.title, d.title, key);
  }
  cases.push({
    id: d.id, project: d.project, file: d.file, title: d.title, english: testLabel(d.title),
    docker: result(d), macOS: result(m), ...(r ? { macOSRecheck: result(r) } : {}),
  });
}
if (recheck) assert.equal(cases.filter((c) => c.macOSRecheck).length, recheck.rows.size);
const passed = (c) => [c.docker, c.macOS, c.macOSRecheck].some((r) => r?.status === 'passed');
const unverified = cases.filter((c) => !passed(c)).length;
const starts = { docker: docker.started, macOS: mac.started, ...(recheck ? { macOSRecheck: recheck.started } : {}) };
console.log(JSON.stringify({ starts, total: cases.length, unverified, cases }, null, 2));
if (unverified) process.exitCode = 1;
