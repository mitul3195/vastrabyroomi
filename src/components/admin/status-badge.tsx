import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/schemas/order";
import { cn } from "@/lib/utils";

const TONE: Record<OrderStatus, string> = {
  pending_payment: "bg-secondary text-foreground",
  payment_submitted: "bg-amber-100 text-amber-900",
  paid: "bg-emerald-100 text-emerald-900",
  packed: "bg-sky-100 text-sky-900",
  shipped: "bg-indigo-100 text-indigo-900",
  delivered: "bg-emerald-200 text-emerald-950",
  cancelled: "bg-red-100 text-red-900",
};

export function StatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-0.5 font-sans text-xs font-medium whitespace-nowrap",
        TONE[status],
        className,
      )}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
