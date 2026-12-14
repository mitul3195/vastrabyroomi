import { Search } from "lucide-react";

/** Plain GET search form (works without JS). */
export function SearchForm({
  defaultValue,
  id = "site-search",
  autoFocus = false,
}: {
  defaultValue?: string;
  id?: string;
  autoFocus?: boolean;
}) {
  return (
    <form method="get" action="/search" role="search" className="flex w-full max-w-xl gap-2">
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <input
        id={id}
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="Search kurtis, kurta sets, lipstick…"
        autoFocus={autoFocus}
        maxLength={80}
        className="h-12 flex-1 rounded-full border border-input bg-background px-5 text-base"
      />
      <button
        type="submit"
        className="inline-flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary-hover"
        aria-label="Search"
      >
        <Search className="size-5" aria-hidden />
      </button>
    </form>
  );
}
