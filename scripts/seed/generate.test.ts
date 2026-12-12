import {
  codePointLength,
  dedupeKey,
  FIELD_MAX_LENGTH,
  matchKey,
  MIN_DATE_OF_BIRTH,
  PatientCreateSchema,
  STATE_CODES,
} from '@fakey/shared';
import { describe, expect, it } from 'vitest';
import { FULL, generateSeed, SMALL } from './generate';
import { expectedStats } from './load';

const TODAY = '2026-12-12';

describe('seed generator', () => {
  it('is deterministic for a given seed and today', () => {
    expect(generateSeed({ ...FULL, today: TODAY })).toEqual(
      generateSeed({ ...FULL, today: TODAY }),
    );
    expect(generateSeed({ ...SMALL, today: TODAY })).toEqual(
      generateSeed({ ...SMALL, today: TODAY }),
    );
  });

  it('meets every row of the coverage table', () => {
    const seed = generateSeed({ ...FULL, today: TODAY });
    const all = seed.map((s) => s.patient);
    const len = (v: string | null | undefined) => codePointLength(v ?? '');
    const names = all.flatMap((p) => [p.firstName, p.lastName]);
    const has = (re: RegExp) => names.some((n) => re.test(n));

    // 1,000 patients, all valid, no exact duplicates.
    expect(seed).toHaveLength(1000);
    for (const p of all) expect(PatientCreateSchema.safeParse(p).success).toBe(true);
    expect(new Set(all.map(dedupeKey)).size).toBe(all.length);

    // First and last names: 1 and 25 characters, and lengths in between.
    for (const field of ['firstName', 'lastName'] as const) {
      const lengths = new Set(all.map((p) => len(p[field])));
      expect(lengths).toContain(1);
      expect(lengths).toContain(FIELD_MAX_LENGTH[field]);
      expect(lengths.size).toBeGreaterThan(5);
    }
    // Middle names: some with (including 25 characters), some without.
    expect(all.some((p) => len(p.middleName) === FIELD_MAX_LENGTH.middleName)).toBe(true);
    expect(all.some((p) => !p.middleName)).toBe(true);
    // Name characters: accents, hyphens, apostrophes and periods.
    expect(has(/é/)).toBe(true);
    expect(has(/ë/)).toBe(true);
    expect(has(/-/)).toBe(true);
    expect(has(/'/)).toBe(true);
    expect(has(/\./) || all.some((p) => p.middleName?.includes('.'))).toBe(true);
    // Street 2 present and absent; street 1, street 2 and city at their max length.
    expect(all.some((p) => p.street2)).toBe(true);
    expect(all.some((p) => !p.street2)).toBe(true);
    expect(Math.max(...all.map((p) => len(p.street1)))).toBe(FIELD_MAX_LENGTH.street1);
    expect(Math.max(...all.map((p) => len(p.street2)))).toBe(FIELD_MAX_LENGTH.street2);
    expect(Math.max(...all.map((p) => len(p.city)))).toBe(FIELD_MAX_LENGTH.city);
    // Every state code; ZIPs with leading zeros.
    expect(new Set(all.map((p) => p.state))).toEqual(new Set(STATE_CODES));
    expect(all.some((p) => p.zip.startsWith('0'))).toBe(true);
    // Dates of birth: both boundaries, and spread across every decade.
    const dobs = all.map((p) => p.dateOfBirth);
    expect(dobs).toContain(MIN_DATE_OF_BIRTH);
    expect(dobs).toContain(TODAY);
    expect(new Set(dobs.map((d) => d.slice(0, 3))).size).toBe(13); // every decade, 1900s–2020s
    // Status skew, among the patients that stay.
    const { total, byStatus } = expectedStats(seed);
    const share = (n: number) => n / total;
    expect(share(byStatus.ACTIVE)).toBeCloseTo(0.5, 1);
    expect(share(byStatus.ONBOARDING)).toBeCloseTo(0.2, 1);
    expect(share(byStatus.INQUIRY)).toBeCloseTo(0.15, 1);
    expect(share(byStatus.CHURNED)).toBeCloseTo(0.15, 1);
    // Status history: some full progressions to Churned.
    expect(seed.filter((s) => s.statuses.length === 4).length).toBeGreaterThan(10);
    // Soft-deleted: about 20.
    expect(seed.filter((s) => s.deleted)).toHaveLength(20);
    // Namesakes: same name and DOB, different addresses, created with confirmDuplicate.
    const namesakes = seed.filter((s) => s.confirmDuplicate && !s.deleted);
    expect(namesakes.length).toBeGreaterThanOrEqual(1);
    for (const n of namesakes) {
      const original = all.find((p) => p !== n.patient && matchKey(p) === matchKey(n.patient));
      expect(original && dedupeKey(original)).not.toBe(dedupeKey(n.patient));
    }
    // No unintended namesakes (they would need confirmDuplicate).
    expect(new Set(all.map(matchKey)).size).toBe(all.length - namesakes.length);
    // Twins: same last name, DOB and address, different first names.
    const twinKey = (p: (typeof all)[number]) =>
      JSON.stringify([
        p.lastName,
        p.dateOfBirth,
        p.street1,
        p.street2 ?? null,
        p.city,
        p.state,
        p.zip,
      ]);
    const twinKeys = all.map(twinKey);
    expect(twinKeys.some((k, i) => twinKeys.indexOf(k) !== i)).toBe(true);
  });

  it('keeps the edge cases in --small mode', () => {
    const seed = generateSeed({ ...SMALL, today: TODAY });
    expect(seed).toHaveLength(50);
    expect(seed.some((s) => s.confirmDuplicate)).toBe(true);
    expect(seed.filter((s) => s.deleted)).toHaveLength(2);
  });
});
