import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DigestRow, DigestStatus, NightDigest, ReadNight } from './types.js';

type RunEntry = {
  at: string;
  job: string;
  status: DigestStatus;
  owner: string | null;
  error?: string;
};

const nightName = /^\d{4}-\d{2}-\d{2}$/;

function isRunEntry(value: unknown): value is RunEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.at === 'string' &&
    !Number.isNaN(Date.parse(entry.at)) &&
    typeof entry.job === 'string' &&
    (entry.status === 'ok' || entry.status === 'retry' || entry.status === 'fail') &&
    (typeof entry.owner === 'string' || entry.owner === null) &&
    (entry.error === undefined || typeof entry.error === 'string')
  );
}

function linesIn(contents: string): string[] {
  if (contents === '') return [];
  const lines = contents.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

function updateRow(row: DigestRow, entry: RunEntry): DigestRow {
  const firstAt = Date.parse(entry.at) < Date.parse(row.firstAt) ? entry.at : row.firstAt;
  const lastAt = Date.parse(entry.at) >= Date.parse(row.lastAt) ? entry.at : row.lastAt;
  return {
    ...row,
    owner: entry.owner,
    runs: row.runs + 1,
    retries: row.retries + Number(entry.status === 'retry'),
    lastStatus: entry.status,
    lastError: entry.error ?? row.lastError,
    firstAt,
    lastAt,
  };
}

export const readNight: ReadNight = (runsDir, night) => {
  if (!nightName.test(night)) return null;
  const file = join(runsDir, `${night}.jsonl`);
  if (!existsSync(file)) return null;

  const rows = new Map<string, DigestRow>();
  let badLines = 0;

  for (const line of linesIn(readFileSync(file, 'utf8'))) {
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch {
      badLines += 1;
      continue;
    }
    if (!isRunEntry(value)) {
      badLines += 1;
      continue;
    }

    const current = rows.get(value.job);
    rows.set(
      value.job,
      current
        ? updateRow(current, value)
        : {
            job: value.job,
            owner: value.owner,
            runs: 1,
            retries: Number(value.status === 'retry'),
            lastStatus: value.status,
            lastError: value.error ?? null,
            firstAt: value.at,
            lastAt: value.at,
          },
    );
  }

  return { rows: [...rows.values()].sort((a, b) => a.job.localeCompare(b.job)), badLines };
};
