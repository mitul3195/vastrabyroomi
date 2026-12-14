import { paiseToRupeeString } from "./format";

/**
 * UPI deep links (NPCI "upi://pay" spec). The generic `upi://pay` link opens the system app
 * chooser on Android; app-specific schemes open one app directly. Deep links are unreliable on
 * iOS and desktop, so the QR code + copyable UPI ID are always shown as the primary fallback.
 */
export type UpiPaymentParams = {
  /** Payee VPA / UPI ID, e.g. shop@okaxis */
  upiId: string;
  payeeName: string;
  amountPaise: number;
  /** Transaction note — we use the Order ID so the admin can match payments. */
  note: string;
};

const VPA_RE = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,63}$/;

export function isValidVpa(vpa: string): boolean {
  return VPA_RE.test(vpa.trim());
}

/** Query string shared by every scheme: pa, pn, am, cu, tn — all percent-encoded. */
export function upiQuery({ upiId, payeeName, amountPaise, note }: UpiPaymentParams): string {
  if (!isValidVpa(upiId)) throw new Error(`Invalid UPI ID: ${upiId}`);
  if (!Number.isInteger(amountPaise) || amountPaise <= 0)
    throw new Error("Amount must be positive");
  const params: [string, string][] = [
    ["pa", upiId.trim()],
    ["pn", payeeName.trim().slice(0, 50)],
    ["am", paiseToRupeeString(amountPaise)],
    ["cu", "INR"],
    ["tn", note.trim().slice(0, 80)],
  ];
  return params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
}

export const UPI_APPS = [
  { id: "gpay", name: "Google Pay", scheme: "tez://upi/pay" },
  { id: "phonepe", name: "PhonePe", scheme: "phonepe://pay" },
  { id: "paytm", name: "Paytm", scheme: "paytmmp://pay" },
  // BHIM registers the generic upi:// scheme; there is no stable BHIM-only scheme.
  { id: "bhim", name: "BHIM", scheme: "upi://pay" },
] as const;

export type UpiAppId = (typeof UPI_APPS)[number]["id"];

export function buildUpiLink(params: UpiPaymentParams, app?: UpiAppId): string {
  const scheme = app ? UPI_APPS.find((a) => a.id === app)!.scheme : "upi://pay";
  return `${scheme}?${upiQuery(params)}`;
}
