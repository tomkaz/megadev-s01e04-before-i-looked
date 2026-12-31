import type { DigestRow } from './types.js';

export type DigestCounts = { ok: number; retry: number; fail: number };

export function digestCounts(rows: DigestRow[]): DigestCounts {
  return rows.reduce<DigestCounts>(
    (counts, row) => ({ ...counts, [row.lastStatus]: counts[row.lastStatus] + 1 }),
    { ok: 0, retry: 0, fail: 0 },
  );
}
