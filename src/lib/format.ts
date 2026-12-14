/**
 * Money is stored everywhere as integer paise (₹1 = 100 paise) to avoid float errors.
 */
const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const inrFormatterPaise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ₹1,24,999 — Indian digit grouping. Shows paise only when non-zero. */
export function formatINR(paise: number): string {
  if (!Number.isInteger(paise)) throw new TypeError("formatINR expects integer paise");
  return paise % 100 === 0
    ? inrFormatter.format(paise / 100)
    : inrFormatterPaise.format(paise / 100);
}

/** "1299.00" — the plain decimal string UPI deep links expect for `am=`. */
export function paiseToRupeeString(paise: number): string {
  if (!Number.isInteger(paise) || paise < 0)
    throw new TypeError("paise must be a non-negative integer");
  const rupees = Math.floor(paise / 100);
  const rest = String(paise % 100).padStart(2, "0");
  return `${rupees}.${rest}`;
}

/** Percentage off, rounded down so we never over-promise ("23% off"). */
export function discountPercent(pricePaise: number, salePaise: number): number {
  if (pricePaise <= 0 || salePaise >= pricePaise) return 0;
  return Math.floor(((pricePaise - salePaise) / pricePaise) * 100);
}

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

export function formatDate(date: Date | string): string {
  return dateFormatter.format(typeof date === "string" ? new Date(date) : date);
}
