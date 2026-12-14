"use client";

import { useCartCount } from "@/lib/cart/store";
import { cn } from "@/lib/utils";

/** Small badge with the number of items; announced via the parent link's sr-only text. */
export function CartCount({ className }: { className?: string }) {
  const count = useCartCount();
  if (!count) return null;
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "absolute -top-0.5 -right-0.5 flex min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[0.7rem] leading-5 font-semibold text-primary-foreground",
          className,
        )}
      >
        {count > 99 ? "99+" : count}
      </span>
      <span className="sr-only">
        , {count} {count === 1 ? "item" : "items"}
      </span>
    </>
  );
}
