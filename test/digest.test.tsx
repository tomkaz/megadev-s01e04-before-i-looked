import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { readNight } from '../src/digest/read.js';

const configFor = (runsDir: string) => ({ adapter: 'shim', installed: '2026-10-29T14:06:00+01:00', beatEverySeconds: 60, runsDir });

function fixture(contents: string, night = '2026-10-28'): string {
  const runsDir = mkdtempSync(join(tmpdir(), 'rig-digest-'));
  writeFileSync(join(runsDir, `${night}.jsonl`), contents);
  return runsDir;
}

describe('digest reader', () => {
  it('aggregates rows and counts malformed lines', () => {
    const runsDir = fixture([
      '{"at":"2026-10-28T23:00:00+01:00","job":"sync","status":"retry","owner":"rook","error":"locked"}',
      'not json',
      '{"at":"2026-10-29T00:00:00+01:00","job":"sync","status":"ok","owner":"rook"}',
      '{"at":"2026-10-29T01:00:00+01:00","job":"backup","status":"fail","owner":null,"error":"full"}',
    ].join('\n'));
    expect(readNight(runsDir, '2026-10-28')).toEqual({
      badLines: 1,
      rows: [
        { job: 'backup', owner: null, runs: 1, retries: 0, lastStatus: 'fail', lastError: 'full', firstAt: '2026-10-29T01:00:00+01:00', lastAt: '2026-10-29T01:00:00+01:00' },
        { job: 'sync', owner: 'rook', runs: 2, retries: 1, lastStatus: 'ok', lastError: 'locked', firstAt: '2026-10-28T23:00:00+01:00', lastAt: '2026-10-29T00:00:00+01:00' },
      ],
    });
  });
});

describe('digest routes', () => {
  it('renders rows and returns the same ordered rows as JSON', async () => {
    const runsDir = fixture([
      '{"at":"2026-10-28T23:00:00+01:00","job":"zeta","status":"ok","owner":"rook"}',
      '{"at":"2026-10-29T00:00:00+01:00","job":"alpha","status":"fail","owner":null,"error":"full"}',
      'broken',
    ].join('\n'));
    const app = createApp(configFor(runsDir));
    const page = await app.request('/digest/2026-10-28');
    const json = await app.request('/api/digest/2026-10-28');
    const html = await page.text();
    const rows = await json.json();
    expect(page.status).toBe(200);
    expect(html.indexOf('alpha')).toBeLessThan(html.indexOf('zeta'));
    expect(html).toContain('1 malformed log line ignored');
    expect(rows.map((row: { job: string }) => row.job)).toEqual(['alpha', 'zeta']);
  });

  it('returns 404 for a missing night', async () => {
    const app = createApp(configFor(fixture('')));
    expect((await app.request('/digest/2026-10-27')).status).toBe(404);
    expect((await app.request('/api/digest/2026-10-27')).status).toBe(404);
  });

  it('renders an empty night', async () => {
    const app = createApp(configFor(fixture('')));
    const response = await app.request('/digest/2026-10-28');
    expect(response.status).toBe(200);
    expect(await response.text()).toContain('nothing ran');
  });
});
