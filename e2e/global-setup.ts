/** Seeds the emulator with `--small` unless it already has patients (the seed refuses then). */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const STATS_URL = 'http://localhost:5173/api/v1/patients/stats';

export default async function globalSetup() {
  const response = await fetch(STATS_URL);
  if (!response.ok) throw new Error(`Stats request failed: ${response.status}`);
  const { total } = (await response.json()) as { total: number };
  if (total > 0) return;
  execFileSync('npm', ['run', 'seed', '--', '--small'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    stdio: 'inherit',
  });
}
