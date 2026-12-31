import type { NightDigest } from '../digest/types.js';

export function DigestPage({ night, digest }: { night: string; digest: NightDigest }) {
  if (digest.rows.length === 0) {
    return <><h1>morning digest · {night}</h1><p class="mute">nothing ran</p></>;
  }

  return (
    <>
      <h1>morning digest · {night}</h1>
      {digest.badLines > 0 && <p class="warn">{digest.badLines} malformed log line{digest.badLines === 1 ? '' : 's'} ignored</p>}
      <table>
        <thead><tr><th>job</th><th>owner</th><th>runs</th><th>retries</th><th>last status</th><th>last error</th><th>first time</th><th>last time</th></tr></thead>
        <tbody>
          {digest.rows.map((row) => (
            <tr>
              <td>{row.job}</td>
              <td>{row.owner ?? '—'}</td>
              <td>{row.runs}</td>
              <td class={row.retries >= 3 ? 'warn' : undefined}>{row.retries}</td>
              <td class={row.lastStatus === 'fail' ? 'warn' : undefined}>{row.lastStatus}</td>
              <td>{row.lastError ?? '—'}</td>
              <td>{row.firstAt}</td>
              <td>{row.lastAt}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
