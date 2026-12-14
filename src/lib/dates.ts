const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Add business days (Mon–Sat; Sundays skipped — matches typical Indian courier operations),
 * evaluated on the India calendar date. Returns an ISO timestamp at noon IST of that day.
 */
export function addBusinessDays(from: Date, days: number): string {
  const ist = new Date(from.getTime() + IST_OFFSET_MS);
  let y = ist.getUTCFullYear();
  let m = ist.getUTCMonth();
  let d = ist.getUTCDate();
  let added = 0;
  while (added < days) {
    const next = new Date(Date.UTC(y, m, d + 1));
    y = next.getUTCFullYear();
    m = next.getUTCMonth();
    d = next.getUTCDate();
    if (next.getUTCDay() !== 0) added++;
  }
  // 12:00 IST = 06:30 UTC
  return new Date(Date.UTC(y, m, d, 6, 30)).toISOString();
}
