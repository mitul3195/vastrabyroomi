import "server-only";
import { csvToRecords } from "@/lib/csv";
import { csvRecordToForm } from "@/lib/admin/product-csv";
import { formToProductInput } from "@/lib/admin/product-form";
import { productInputSchema } from "@/lib/schemas/product";
import type { AdminUser } from "../auth/admin";
import { getRepositories } from "../repositories";
import type { Repositories } from "../repositories/types";
import { saveProduct } from "./products";

export const MAX_IMPORT_ROWS = 500;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

export type ImportRowResult = {
  row: number;
  slug: string;
  name: string;
  action: "create" | "update" | "error";
  errors: string[];
};

export type ImportResult = {
  ok: boolean;
  message: string;
  rows: ImportRowResult[];
  created: number;
  updated: number;
};

/**
 * Bulk product import. `dryRun` validates every row (same rules as the editor) without writing.
 * Rows are independent: one bad row doesn't block the others in a real import.
 */
export async function importProductsCsv(
  admin: AdminUser,
  csvText: string,
  opts: { dryRun: boolean; repos?: Repositories; now?: Date },
): Promise<ImportResult> {
  if (csvText.length > MAX_IMPORT_BYTES)
    return { ok: false, message: "File is larger than 2 MB.", rows: [], created: 0, updated: 0 };
  const records = csvToRecords(csvText);
  if (!records.length)
    return {
      ok: false,
      message: "No rows found. Is the first line the header row?",
      rows: [],
      created: 0,
      updated: 0,
    };
  if (records.length > MAX_IMPORT_ROWS) {
    return {
      ok: false,
      message: `Too many rows (${records.length}). Import at most ${MAX_IMPORT_ROWS} at a time.`,
      rows: [],
      created: 0,
      updated: 0,
    };
  }
  if (!("name" in records[0]! || "slug" in records[0]!)) {
    return {
      ok: false,
      message:
        'Header row must include at least "slug" or "name". Download the template to see all columns.',
      rows: [],
      created: 0,
      updated: 0,
    };
  }

  const repos = opts.repos ?? getRepositories();
  const now = (opts.now ?? new Date()).toISOString();
  const existing = await repos.products.listAll({ includeHidden: true });
  const bySlug = new Map(existing.map((p) => [p.slug, p]));
  const seenSlugs = new Set<string>();
  const seenSkus = new Set<string>();
  const results: ImportRowResult[] = [];
  let created = 0;
  let updated = 0;

  for (const [i, record] of records.entries()) {
    const row = i + 2; // +1 header, +1 for 1-based numbering as in spreadsheets
    const match = bySlug.get((record.slug ?? "").trim().toLowerCase());
    const form = csvRecordToForm(record, match);
    const result: ImportRowResult = {
      row,
      slug: form.slug,
      name: form.name,
      action: match ? "update" : "create",
      errors: [],
    };

    if (seenSlugs.has(form.slug)) result.errors.push("Duplicate slug in this file.");
    if (form.sku && seenSkus.has(form.sku)) result.errors.push("Duplicate SKU in this file.");
    seenSlugs.add(form.slug);
    seenSkus.add(form.sku);

    if (opts.dryRun) {
      const parsed = productInputSchema.safeParse(
        formToProductInput(form, { publishedAt: now, contentUpdatedAt: now }),
      );
      if (!parsed.success)
        result.errors.push(
          ...parsed.error.issues.map((x) => `${x.path.join(".") || "row"}: ${x.message}`),
        );
      const clash = existing.find(
        (p) => p.id !== match?.id && (p.sku === form.sku || p.slug === form.slug),
      );
      if (clash)
        result.errors.push(
          `${clash.slug === form.slug ? "Slug" : "SKU"} already used by “${clash.name}”.`,
        );
    } else if (!result.errors.length) {
      const saved = await saveProduct(admin, match?.id ?? null, form, { repos, now: opts.now });
      if (saved.ok) {
        if (match) updated++;
        else created++;
      } else {
        result.errors.push(...Object.entries(saved.fieldErrors).map(([k, v]) => `${k}: ${v}`));
        if (!Object.keys(saved.fieldErrors).length) result.errors.push(saved.message);
      }
    }
    if (result.errors.length) result.action = "error";
    results.push(result);
  }

  const bad = results.filter((r) => r.action === "error").length;
  return {
    ok: bad === 0,
    rows: results,
    created,
    updated,
    message: opts.dryRun
      ? bad
        ? `${bad} of ${results.length} rows have problems. Fix them and check again — valid rows can still be imported.`
        : `All ${results.length} rows look good.`
      : `Imported: ${created} created, ${updated} updated${bad ? `, ${bad} skipped because of errors` : ""}.`,
  };
}
