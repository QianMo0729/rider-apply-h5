/** node:test reporter: one JSON line per test, read back by scripts/test.mjs for the report. */
export default async function* reporter(source) {
  for await (const { type, data } of source) {
    if ((type !== 'test:pass' && type !== 'test:fail') || data.details?.type === 'suite') continue;
    const line = {
      title: data.name,
      file: data.file?.split('/tests/').pop(),
      ok: type === 'test:pass',
      skipped: data.skip !== undefined,
      ms: Math.round(data.details?.duration_ms ?? 0),
      error: type === 'test:fail' ? String(data.details?.error?.cause?.message ?? data.details?.error?.message ?? '') : undefined,
    };
    yield `${JSON.stringify(line)}\n`;
  }
}
