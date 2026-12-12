/**
 * Patient IDs. Data Connect returns UUIDs as 32 hex digits without dashes but
 * accepts any standard form as input (Part 2a spike). The API always returns
 * the canonical lowercase, dashed form.
 */
const HEX_UUID = /^[0-9a-f]{32}$/i;
const DASHED_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Formats a UUID from Data Connect as lowercase with dashes. */
export function formatUuid(id: string): string {
  const hex = id.replace(/-/g, '').toLowerCase();
  if (!HEX_UUID.test(hex)) throw new Error('Not a UUID');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Whether a path parameter is a UUID in the canonical dashed form (any case). */
export function isUuid(id: string): boolean {
  return DASHED_UUID.test(id);
}
