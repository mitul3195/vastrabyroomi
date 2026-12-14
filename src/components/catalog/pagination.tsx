import { ChevronLeft, ChevronRight } from "lucide-react";
import { serializeProductQuery, type ProductQuery } from "@/lib/catalog/query";
import { cn } from "@/lib/utils";

/** Crawlable pagination: real <a href> links with the canonical query string. */
export function Pagination({
  basePath,
  query,
  page,
  totalPages,
}: {
  basePath: string;
  query: ProductQuery;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;
  const href = (p: number) => `${basePath}${serializeProductQuery({ ...query, page: p })}`;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1,
  );
  const item =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3 text-sm";

  return (
    <nav aria-label="Pagination" className="mt-10 flex justify-center">
      <ul className="flex flex-wrap items-center gap-2">
        {page > 1 && (
          <li>
            <a href={href(page - 1)} rel="prev" className={cn(item, "hover:border-primary")}>
              <ChevronLeft className="size-4" aria-hidden />
              <span className="sr-only">Previous page</span>
            </a>
          </li>
        )}
        {pages.map((p, i) => (
          <li key={p} className="flex items-center gap-2">
            {i > 0 && p - pages[i - 1]! > 1 && <span aria-hidden>…</span>}
            {p === page ? (
              <span
                aria-current="page"
                className={cn(item, "border-primary bg-primary text-primary-foreground")}
              >
                <span className="sr-only">Page </span>
                {p}
              </span>
            ) : (
              <a href={href(p)} className={cn(item, "hover:border-primary")}>
                <span className="sr-only">Page </span>
                {p}
              </a>
            )}
          </li>
        ))}
        {page < totalPages && (
          <li>
            <a href={href(page + 1)} rel="next" className={cn(item, "hover:border-primary")}>
              <ChevronRight className="size-4" aria-hidden />
              <span className="sr-only">Next page</span>
            </a>
          </li>
        )}
      </ul>
    </nav>
  );
}
