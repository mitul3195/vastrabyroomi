/**
 * Order IDs: VBR-YYYYMMDD-### (date in India Standard Time, sequence resets daily).
 * The sequence comes from an atomic counter (see CounterRepository); this module only formats.
 * Sequences above 999 simply grow to 4+ digits (VBR-20261129-1000) and remain unique.
 */
export const ORDER_ID_PREFIX = "VBR";
export const ORDER_ID_RE = /^VBR-(\d{8})-(\d{3,})$/;

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** YYYYMMDD of the given instant in IST. */
export function istDateStamp(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

/** Counter row key for the day, e.g. "order-20261129". */
export function orderCounterKey(date: Date): string {
  return `order-${istDateStamp(date)}`;
}

export function formatOrderId(sequence: number, date: Date): string {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new RangeError("Order sequence must be a positive integer");
  }
  return `${ORDER_ID_PREFIX}-${istDateStamp(date)}-${String(sequence).padStart(3, "0")}`;
}

export function isValidOrderId(value: string): boolean {
  return ORDER_ID_RE.test(value.trim().toUpperCase());
}

export function normaliseOrderId(value: string): string {
  return value.trim().toUpperCase();
}
