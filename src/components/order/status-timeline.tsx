import { Check } from "lucide-react";
import {
  ORDER_STATUS_LABELS,
  type OrderStatus,
  type StatusHistoryEntry,
} from "@/lib/schemas/order";
import { isWhatsAppOrdering } from "@/config/site";
import { formatIst } from "@/lib/whatsapp-message";
import { cn } from "@/lib/utils";

const FLOW: OrderStatus[] = [
  "pending_payment",
  // WhatsApp ordering has no "payment submitted" step (payment is arranged in the chat).
  ...(isWhatsAppOrdering() ? [] : (["payment_submitted"] as OrderStatus[])),
  "paid",
  "packed",
  "shipped",
  "delivered",
];

/** Ordered progress list (an <ol> so screen readers announce the steps in sequence). */
export function StatusTimeline({
  status,
  history,
}: {
  status: OrderStatus;
  history: StatusHistoryEntry[];
}) {
  if (status === "cancelled") {
    const at = history.findLast((h) => h.status === "cancelled")?.at;
    return (
      <p className="rounded-lg bg-destructive/10 p-4 font-medium text-destructive">
        This order was cancelled{at ? ` on ${formatIst(new Date(at))}` : ""}. If you paid, our team
        will contact you about the refund.
      </p>
    );
  }
  // An older order may be "payment_submitted" while that step is hidden: show it as step 1.
  const current = Math.max(0, FLOW.indexOf(status));
  return (
    <ol
      className={cn("grid gap-3 sm:gap-2", FLOW.length === 5 ? "sm:grid-cols-5" : "sm:grid-cols-6")}
      aria-label="Order progress"
    >
      {FLOW.map((s, i) => {
        const done = i < current;
        const active = i === current;
        const at = history.findLast((h) => h.status === s)?.at;
        return (
          <li key={s} className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-1">
            <span
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold",
                done && "border-primary bg-primary text-primary-foreground",
                active && "border-primary text-primary",
                !done && !active && "border-border text-muted-foreground",
              )}
              aria-hidden
            >
              {done ? <Check className="size-4" /> : i + 1}
            </span>
            <span className="text-sm">
              <span className={cn(active ? "font-semibold" : done ? "" : "text-muted-foreground")}>
                {ORDER_STATUS_LABELS[s]}
              </span>
              <span className="sr-only">
                {done ? " (done)" : active ? " (current step)" : " (upcoming)"}
              </span>
              {at && (done || active) && (
                <span className="block text-xs text-muted-foreground">
                  {formatIst(new Date(at))}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
