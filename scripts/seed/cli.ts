/**
 * `npm run seed -- [--small] [--url <api base>]`
 *
 * The API base ends in `/api/v1`. It comes from `--url`, else `SEED_API_URL`,
 * else the local Functions emulator.
 */
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { FULL, generateSeed, SMALL } from './generate';
import { expectedStats, loadSeed, SeedError } from './load';

const EMULATOR_URL = 'http://127.0.0.1:5001/demo-fakey/us-central1/api/api/v1';

const { values } = parseArgs({
  options: {
    small: { type: 'boolean', default: false },
    url: { type: 'string' },
  },
});

const baseUrl = (values.url ?? process.env.SEED_API_URL ?? EMULATOR_URL).replace(/\/+$/, '');
const seed = generateSeed(values.small ? SMALL : FULL);
const expected = expectedStats(seed);

try {
  const stats = await loadSeed(seed, { baseUrl });
  if (!isDeepStrictEqual(stats, expected)) {
    throw new SeedError(`Stats don't match. Expected ${JSON.stringify(expected)}`);
  }
  console.log('Stats match the expected counts.');
} catch (error) {
  console.error(error instanceof SeedError ? error.message : error);
  process.exitCode = 1;
}
