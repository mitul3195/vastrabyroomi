import { RefreshCcw, ShieldCheck, Truck } from "lucide-react";
import { siteConfig } from "@/config/site";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

const p = siteConfig.policies;

export const trustBadges = [
  {
    icon: ShieldCheck,
    title: "Secure UPI payment",
    text: "Pay with any UPI app. No card details, no account needed.",
  },
  {
    icon: RefreshCcw,
    title: "Easy size exchange",
    text: `Exchange unworn apparel within ${p.returnWindowDays} days of delivery.`,
  },
  {
    icon: Truck,
    title: "Fast delivery",
    text: `Delivered in ${p.deliveryDays.min}–${p.deliveryDays.max} business days. Free above ${formatINR(p.freeShippingThresholdPaise)}.`,
  },
];

export function TrustBadges({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "grid gap-4",
        compact ? "grid-cols-1 sm:grid-cols-3" : "sm:grid-cols-3",
        className,
      )}
    >
      {trustBadges.map((b) => (
        <li
          key={b.title}
          className={cn("flex gap-3", compact ? "items-center" : "rounded-xl border bg-card p-5")}
        >
          <b.icon
            className={cn("shrink-0 text-primary", compact ? "size-6" : "size-8")}
            aria-hidden
          />
          <div>
            <p className="text-sm font-semibold">{b.title}</p>
            {!compact && <p className="mt-1 text-sm text-muted-foreground">{b.text}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
