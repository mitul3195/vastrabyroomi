import { Star } from "lucide-react";
import type { Review } from "@/lib/schemas/misc";
import { formatDate } from "@/lib/format";

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`Rated ${rating} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          aria-hidden
          className={i < rating ? "size-4 fill-gold text-gold" : "size-4 text-border"}
        />
      ))}
    </span>
  );
}

/** Real reviews with dates. Sample reviews (dev only) are clearly labelled. */
export function ReviewsList({ reviews }: { reviews: Review[] }) {
  if (!reviews.length) {
    return (
      <p className="text-muted-foreground">
        No reviews yet. Bought this? Tell us how you liked it on WhatsApp.
      </p>
    );
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {reviews.map((r) => (
        <li key={r.id} className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <Stars rating={r.rating} />
            {r.isSample && (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">
                Sample review
              </span>
            )}
          </div>
          {r.title && <p className="mt-2 font-semibold">{r.title}</p>}
          <p className="mt-1 text-sm leading-relaxed">{r.body}</p>
          <p className="mt-3 text-xs text-muted-foreground">
            {r.authorName}
            {r.city && !r.city.startsWith("[") && `, ${r.city}`} · {formatDate(r.reviewDate)}
            {r.isVerifiedPurchase && " · Verified purchase"}
          </p>
        </li>
      ))}
    </ul>
  );
}
