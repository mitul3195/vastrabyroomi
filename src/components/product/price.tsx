import { discountPercent, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Selling price with MRP strikethrough and % off. Screen readers get one clear sentence. */
export function Price({
  pricePaise,
  salePaise,
  size = "md",
  className,
}: {
  pricePaise: number;
  salePaise?: number;
  size?: "md" | "lg";
  className?: string;
}) {
  const selling = salePaise ?? pricePaise;
  const off = salePaise !== undefined ? discountPercent(pricePaise, salePaise) : 0;
  const sr =
    off > 0
      ? `Price ${formatINR(selling)}, was ${formatINR(pricePaise)}, ${off}% off`
      : `Price ${formatINR(selling)}`;
  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-2", className)}>
      <span className="sr-only">{sr}</span>
      <span
        aria-hidden
        className={cn("font-semibold text-foreground", size === "lg" ? "text-2xl" : "text-base")}
      >
        {formatINR(selling)}
      </span>
      {off > 0 && (
        <>
          <s
            aria-hidden
            className={cn("text-muted-foreground", size === "lg" ? "text-base" : "text-sm")}
          >
            {formatINR(pricePaise)}
          </s>
          <span
            aria-hidden
            className={cn("font-medium text-success", size === "lg" ? "text-base" : "text-sm")}
          >
            {off}% off
          </span>
        </>
      )}
    </p>
  );
}
