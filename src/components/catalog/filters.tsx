import type { Facets, ProductQuery } from "@/lib/catalog/query";
import { Button } from "@/components/ui/button";

/**
 * Filter form that works WITHOUT JavaScript: a plain GET form. The server redirects the
 * resulting URL (e.g. ?size=M&size=L&min=) to its canonical form (?size=M,L).
 * Rendered twice (mobile disclosure + desktop sidebar), so ids are prefixed.
 */
export function Filters({
  facets,
  query,
  action,
  idPrefix,
}: {
  facets: Facets;
  query: ProductQuery;
  action: string;
  idPrefix: string;
}) {
  const id = (s: string) => `${idPrefix}-${s}`;
  const fieldset = "border-b pb-5";
  const legend = "mb-3 font-sans text-sm font-semibold tracking-wide uppercase";

  return (
    <form method="get" action={action} className="space-y-5" aria-label="Filter products">
      {query.search && <input type="hidden" name="q" value={query.search} />}
      {query.sort && query.sort !== "featured" && (
        <input type="hidden" name="sort" value={query.sort} />
      )}

      {facets.sizes.length > 0 && (
        <fieldset className={fieldset}>
          <legend className={legend}>Size</legend>
          <div className="flex flex-wrap gap-2">
            {facets.sizes.map((s) => (
              <label
                key={s}
                htmlFor={id(`size-${s}`)}
                className="relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring"
              >
                <input
                  type="checkbox"
                  id={id(`size-${s}`)}
                  name="size"
                  value={s}
                  defaultChecked={query.sizes?.includes(s)}
                  className="sr-only"
                />
                {s}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {facets.colors.length > 0 && (
        <fieldset className={fieldset}>
          <legend className={legend}>Colour / shade</legend>
          <ul className="grid grid-cols-2 gap-1">
            {facets.colors.map((c) => (
              <li key={c.slug}>
                <label
                  htmlFor={id(`color-${c.slug}`)}
                  className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    id={id(`color-${c.slug}`)}
                    name="color"
                    value={c.slug}
                    defaultChecked={query.colors?.includes(c.slug)}
                    className="size-4 accent-primary"
                  />
                  <span
                    aria-hidden
                    className="size-4 shrink-0 rounded-full border border-foreground/20"
                    style={{ backgroundColor: c.hex }}
                  />
                  {c.name}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      {facets.fabrics.length > 0 && (
        <fieldset className={fieldset}>
          <legend className={legend}>Fabric</legend>
          <ul className="space-y-1">
            {facets.fabrics.map((f) => (
              <li key={f.value}>
                <label
                  htmlFor={id(`fabric-${f.value}`)}
                  className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
                >
                  <input
                    type="checkbox"
                    id={id(`fabric-${f.value}`)}
                    name="fabric"
                    value={f.value}
                    defaultChecked={query.fabrics?.includes(f.value)}
                    className="size-4 accent-primary"
                  />
                  {f.label} <span className="text-muted-foreground">({f.count})</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      {facets.priceRangePaise && (
        <fieldset className={fieldset}>
          <legend className={legend}>Price (₹)</legend>
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label htmlFor={id("min")} className="text-xs text-muted-foreground">
                Min
              </label>
              <input
                id={id("min")}
                name="min"
                type="number"
                inputMode="numeric"
                min={0}
                step={50}
                placeholder={String(Math.floor(facets.priceRangePaise.min / 100))}
                defaultValue={
                  query.minPricePaise !== undefined ? query.minPricePaise / 100 : undefined
                }
                className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
              />
            </div>
            <span aria-hidden className="pb-3">
              –
            </span>
            <div className="flex-1">
              <label htmlFor={id("max")} className="text-xs text-muted-foreground">
                Max
              </label>
              <input
                id={id("max")}
                name="max"
                type="number"
                inputMode="numeric"
                min={0}
                step={50}
                placeholder={String(Math.ceil(facets.priceRangePaise.max / 100))}
                defaultValue={
                  query.maxPricePaise !== undefined ? query.maxPricePaise / 100 : undefined
                }
                className="mt-1 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
              />
            </div>
          </div>
        </fieldset>
      )}

      <div className="flex gap-2">
        <Button type="submit" className="flex-1">
          Apply filters
        </Button>
        <Button asChild variant="ghost">
          <a href={action}>Clear</a>
        </Button>
      </div>
    </form>
  );
}
