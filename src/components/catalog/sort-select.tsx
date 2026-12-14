"use client";

import { useRef } from "react";
import { SORT_LABELS, SORT_OPTIONS, type SortOption } from "@/lib/catalog/sort";

/**
 * Sort control: a GET form that keeps current filters as hidden inputs. With JS it submits on
 * change; without JS the "Sort" button does the same.
 */
export function SortSelect({
  action,
  value,
  hidden,
}: {
  action: string;
  value: SortOption;
  hidden: Record<string, string>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} method="get" action={action} className="flex items-center gap-2">
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label htmlFor="sort" className="text-sm text-muted-foreground">
        Sort by
      </label>
      <select
        id="sort"
        name="sort"
        defaultValue={value}
        onChange={() => formRef.current?.requestSubmit()}
        className="h-11 rounded-lg border border-input bg-background px-3 text-sm"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o} value={o}>
            {SORT_LABELS[o]}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="h-11 rounded-lg border px-3 text-sm">
          Sort
        </button>
      </noscript>
    </form>
  );
}
