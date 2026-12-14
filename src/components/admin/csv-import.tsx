"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, FileUp, Loader2, Upload, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/field";
import { importProductsAction } from "@/app/admin/import-actions";
import type { ImportResult } from "@/server/admin/product-import";

export function CsvImport() {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [checked, setChecked] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const valid = result?.rows.filter((r) => r.action !== "error").length ?? 0;

  const run = (dryRun: boolean) =>
    start(async () => {
      const res = await importProductsAction(text, dryRun);
      setResult(res);
      setChecked(dryRun ? text : null);
    });

  return (
    <div className="space-y-6">
      <div className="space-y-3 rounded-xl border bg-card p-5">
        <label
          htmlFor="csv-file"
          className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-4 text-sm hover:border-primary has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring"
        >
          <FileUp className="size-6 text-muted-foreground" aria-hidden />
          {fileName
            ? `Selected: ${fileName}`
            : "Choose a .csv file (UTF-8, first row = column names)"}
          <input
            id="csv-file"
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setFileName(f.name);
              setText(await f.text());
              setResult(null);
              setChecked(null);
            }}
          />
        </label>
        <details>
          <summary className="cursor-pointer text-sm font-medium">…or paste CSV text</summary>
          <label htmlFor="csv-text" className="sr-only">
            CSV text
          </label>
          <textarea
            id="csv-text"
            rows={8}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setResult(null);
              setChecked(null);
            }}
            className={`${inputClass} mt-2 py-2 font-mono text-xs`}
          />
        </details>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!text || pending}
            onClick={() => run(true)}
          >
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <CheckCircle2 aria-hidden />
            )}{" "}
            Check file
          </Button>
          <Button
            type="button"
            disabled={!text || pending || checked !== text || valid === 0}
            onClick={() => run(false)}
          >
            <Upload aria-hidden /> Import{" "}
            {checked === text && valid ? `${valid} valid row${valid === 1 ? "" : "s"}` : ""}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Always “Check file” first — nothing is saved until you press Import.
        </p>
      </div>

      {result && (
        <section aria-labelledby="import-result" className="space-y-3">
          <h2 id="import-result" className="text-lg font-semibold">
            {checked ? "Check results" : "Import results"}
          </h2>
          <p
            role="status"
            className={`rounded-lg p-3 text-sm font-medium ${result.ok ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}
          >
            {result.message}
          </p>
          {result.rows.length > 0 && (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <table className="w-full text-sm">
                <caption className="sr-only">Row-by-row results</caption>
                <thead className="bg-secondary text-left">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Row
                    </th>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Product
                    </th>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Result
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {result.rows.map((r) => (
                    <tr key={r.row}>
                      <td className="px-3 py-2 tabular-nums">{r.row}</td>
                      <td className="px-3 py-2">
                        {r.name || "(no name)"}
                        <span className="block font-mono text-xs text-muted-foreground">
                          {r.slug}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {r.action === "error" ? (
                          <span className="flex items-start gap-1 text-destructive">
                            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                            <span>{r.errors.join(" · ")}</span>
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-success">
                            <CheckCircle2 className="size-4" aria-hidden />{" "}
                            {r.action === "create" ? "New product" : "Updates existing"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
