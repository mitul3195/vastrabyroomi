"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/field";
import { saveProductAction, type SaveProductState } from "@/app/admin/product-actions";
import { categories } from "@/config/site";
import type { ProductFormPayload } from "@/lib/admin/product-form";
import { slugify, variantKey } from "@/lib/catalog/variants";
import {
  CATEGORY_SLUGS,
  SIZES,
  SKIN_TONES,
  SKIN_TYPES,
  UNDERTONES,
  type Size,
} from "@/lib/schemas/product";
import { cn } from "@/lib/utils";
import { ImageManager } from "./image-manager";

const CATEGORY_LABEL: Record<string, string> = {
  kurtis: "Kurti",
  "kurta-sets": "Kurta Set",
  "short-kurtas": "Short Kurta",
  cosmetics: "Cosmetics",
};

function Section({
  id,
  title,
  children,
  hint,
}: {
  id: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-4 rounded-xl border bg-card p-5">
      <div>
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function F({
  id,
  label,
  error,
  hint,
  children,
  className,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  slug: "URL slug",
  sku: "Base SKU",
  pricePaise: "Price",
  salePaise: "Discount price",
  shortDescription: "Short description",
  description: "Description",
  variants: "Stock / variants",
  images: "Images",
  seoTitle: "SEO title",
  metaDescription: "Meta description",
};

export function ProductEditor({
  id,
  initial,
  viewUrl,
}: {
  id: string | null;
  initial: ProductFormPayload;
  viewUrl?: string;
}) {
  const router = useRouter();
  const [f, setF] = useState<ProductFormPayload>(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(id));
  const [state, setState] = useState<SaveProductState>({});
  const [uploading, setUploading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();
  const errors = state.fieldErrors ?? {};
  const isCosmetic = f.category === "cosmetics";
  const swatches = (isCosmetic ? f.shades : f.colors).map((s) => ({
    slug: s.slug || slugify(s.name),
    name: s.name,
  }));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function set<K extends keyof ProductFormPayload>(key: K, value: ProductFormPayload[K]) {
    setDirty(true);
    setF((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "name" && !slugTouched) next.slug = slugify(String(value));
      return next;
    });
  }

  const err = (key: string) =>
    errors[key] ?? Object.entries(errors).find(([k]) => k.startsWith(`${key}.`))?.[1];
  const aria = (key: string) => ({
    "aria-invalid": Boolean(err(key)) || undefined,
    "aria-describedby": err(key) ? `pf-${key}-error` : undefined,
  });

  function save() {
    startTransition(async () => {
      const res = await saveProductAction(id, f);
      setState(res);
      if (res.ok) {
        setDirty(false);
        if (!id && res.id) router.replace(`/admin/products/${res.id}?created=1`);
        else router.refresh();
      } else {
        document.getElementById("pf-errors")?.focus();
      }
    });
  }

  const sizes = isCosmetic ? [] : f.sizes;
  const rows = swatches.length
    ? swatches
    : [{ slug: "", name: isCosmetic ? "Default" : "All colours" }];

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="space-y-6"
      noValidate
    >
      <div id="pf-errors" tabIndex={-1} aria-live="polite" className="outline-none">
        {state.message && (
          <div
            role={state.ok ? "status" : "alert"}
            className={cn(
              "rounded-lg p-3 text-sm",
              state.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900",
            )}
          >
            <p className="flex items-center gap-2 font-medium">
              {state.ok ? (
                <CheckCircle2 className="size-4" aria-hidden />
              ) : (
                <AlertTriangle className="size-4" aria-hidden />
              )}
              {state.message}
            </p>
            {!state.ok && Object.keys(errors).length > 0 && (
              <ul className="mt-2 list-disc pl-6">
                {Object.entries(errors).map(([k, v]) => (
                  <li key={k}>
                    <strong>{FIELD_LABELS[k.split(".")[0]!] ?? k}:</strong> {v}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <Section id="pf-basics" title="Basics">
        <div className="grid gap-4 md:grid-cols-2">
          <F id="pf-name" label="Product name" error={err("name")}>
            <input
              id="pf-name"
              value={f.name}
              onChange={(e) => set("name", e.target.value)}
              className={`${inputClass} h-11`}
              {...aria("name")}
            />
          </F>
          <F id="pf-slug" label="URL slug" error={err("slug")} hint={`/product/${f.slug || "…"}`}>
            <input
              id="pf-slug"
              value={f.slug}
              onChange={(e) => {
                setSlugTouched(true);
                set("slug", slugify(e.target.value));
              }}
              className={`${inputClass} h-11 font-mono text-sm`}
              {...aria("slug")}
            />
          </F>
          <F id="pf-category" label="Category">
            <select
              id="pf-category"
              value={f.category}
              onChange={(e) => {
                const c = e.target.value as ProductFormPayload["category"];
                set("category", c);
                if (c !== "cosmetics" && f.sizes.length === 0) set("sizes", [...SIZES]);
              }}
              className={`${inputClass} h-11`}
            >
              {CATEGORY_SLUGS.map((c) => (
                <option key={c} value={c}>
                  {categories.find((x) => x.slug === c)?.name}
                </option>
              ))}
            </select>
          </F>
          <F
            id="pf-sku"
            label="Base SKU"
            error={err("sku")}
            hint="Uppercase letters, digits, hyphens. Variant SKUs are generated from it."
          >
            <input
              id="pf-sku"
              value={f.sku}
              onChange={(e) => set("sku", e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""))}
              placeholder="VBR-KT-010"
              className={`${inputClass} h-11 font-mono`}
              {...aria("sku")}
            />
          </F>
          <F id="pf-price" label="Price / MRP (₹)" error={err("pricePaise")}>
            <input
              id="pf-price"
              inputMode="decimal"
              value={f.price}
              onChange={(e) => set("price", e.target.value)}
              className={`${inputClass} h-11`}
              {...aria("pricePaise")}
            />
          </F>
          <F id="pf-sale" label="Discount price (₹, optional)" error={err("salePaise")}>
            <input
              id="pf-sale"
              inputMode="decimal"
              value={f.salePrice}
              onChange={(e) => set("salePrice", e.target.value)}
              className={`${inputClass} h-11`}
              {...aria("salePaise")}
            />
          </F>
        </div>
        <F
          id="pf-short"
          label="Short description (shown near the price, 10–300 characters)"
          error={err("shortDescription")}
        >
          <textarea
            id="pf-short"
            rows={2}
            value={f.shortDescription}
            onChange={(e) => set("shortDescription", e.target.value)}
            className={`${inputClass} py-2`}
            {...aria("shortDescription")}
          />
        </F>
        <F
          id="pf-desc"
          label="Description"
          error={err("description")}
          hint='Separate paragraphs with a blank line; start lines with "- " for bullet points.'
        >
          <textarea
            id="pf-desc"
            rows={8}
            value={f.description}
            onChange={(e) => set("description", e.target.value)}
            className={`${inputClass} py-2`}
            {...aria("description")}
          />
        </F>
      </Section>

      {!isCosmetic ? (
        <Section id="pf-apparel" title="Fabric, sizes & colours">
          <div className="grid gap-4 md:grid-cols-2">
            <F id="pf-fabric" label="Fabric (filter value)" hint="e.g. Cotton, Rayon, Georgette">
              <input
                id="pf-fabric"
                value={f.fabric}
                onChange={(e) => set("fabric", e.target.value)}
                className={`${inputClass} h-11`}
              />
            </F>
            <F id="pf-comp" label="Fabric composition" hint="e.g. 100% cotton, 60s cambric">
              <input
                id="pf-comp"
                value={f.fabricComposition}
                onChange={(e) => set("fabricComposition", e.target.value)}
                className={`${inputClass} h-11`}
              />
            </F>
          </div>
          <fieldset>
            <legend className="text-sm font-medium">Sizes</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SIZES.map((s) => (
                <label
                  key={s}
                  className="inline-flex min-h-11 min-w-12 cursor-pointer items-center justify-center gap-2 rounded-full border px-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground"
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={f.sizes.includes(s)}
                    onChange={(e) =>
                      set(
                        "sizes",
                        (e.target.checked ? [...f.sizes, s] : f.sizes.filter((x) => x !== s)).sort(
                          (a, b) => SIZES.indexOf(a) - SIZES.indexOf(b),
                        ) as Size[],
                      )
                    }
                  />
                  {s}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Colours</legend>
            {f.colors.map((c, i) => (
              <div key={i} className="flex flex-wrap items-end gap-2">
                <F
                  id={`pf-color-name-${i}`}
                  label="Name"
                  className="min-w-40 flex-1"
                  error={err(`colors.${i}.name`)}
                >
                  <input
                    id={`pf-color-name-${i}`}
                    value={c.name}
                    onChange={(e) =>
                      set(
                        "colors",
                        f.colors.map((x, j) =>
                          j === i
                            ? { ...x, name: e.target.value, slug: slugify(e.target.value) }
                            : x,
                        ),
                      )
                    }
                    className={`${inputClass} h-11`}
                  />
                </F>
                <F id={`pf-color-hex-${i}`} label="Swatch">
                  <input
                    id={`pf-color-hex-${i}`}
                    type="color"
                    value={c.hex}
                    onChange={(e) =>
                      set(
                        "colors",
                        f.colors.map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)),
                      )
                    }
                    className="h-11 w-16 cursor-pointer rounded-lg border border-input bg-background p-1"
                  />
                </F>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove colour ${c.name || i + 1}`}
                  onClick={() =>
                    set(
                      "colors",
                      f.colors.filter((_, j) => j !== i),
                    )
                  }
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => set("colors", [...f.colors, { name: "", slug: "", hex: "#7a1e34" }])}
            >
              <Plus className="size-4" aria-hidden /> Add colour
            </Button>
          </fieldset>
          <F id="pf-care" label="Care instructions (one per line)">
            <textarea
              id="pf-care"
              rows={4}
              value={f.careInstructions}
              onChange={(e) => set("careInstructions", e.target.value)}
              className={`${inputClass} py-2`}
            />
          </F>
        </Section>
      ) : (
        <Section id="pf-cosmetics" title="Shades, ingredients & usage">
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Shades</legend>
            {f.shades.map((s, i) => (
              <div key={i} className="space-y-2 rounded-lg border p-3">
                <div className="flex flex-wrap items-end gap-2">
                  <F
                    id={`pf-shade-name-${i}`}
                    label="Shade name"
                    className="min-w-40 flex-1"
                    error={err(`shades.${i}.name`)}
                  >
                    <input
                      id={`pf-shade-name-${i}`}
                      value={s.name}
                      onChange={(e) =>
                        set(
                          "shades",
                          f.shades.map((x, j) =>
                            j === i
                              ? { ...x, name: e.target.value, slug: slugify(e.target.value) }
                              : x,
                          ),
                        )
                      }
                      className={`${inputClass} h-11`}
                    />
                  </F>
                  <F id={`pf-shade-hex-${i}`} label="Swatch">
                    <input
                      id={`pf-shade-hex-${i}`}
                      type="color"
                      value={s.hex}
                      onChange={(e) =>
                        set(
                          "shades",
                          f.shades.map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)),
                        )
                      }
                      className="h-11 w-16 cursor-pointer rounded-lg border border-input bg-background p-1"
                    />
                  </F>
                  <F id={`pf-shade-under-${i}`} label="Undertone">
                    <select
                      id={`pf-shade-under-${i}`}
                      value={s.undertone ?? ""}
                      onChange={(e) =>
                        set(
                          "shades",
                          f.shades.map((x, j) =>
                            j === i
                              ? {
                                  ...x,
                                  undertone: (e.target.value || undefined) as typeof x.undertone,
                                }
                              : x,
                          ),
                        )
                      }
                      className={`${inputClass} h-11`}
                    >
                      <option value="">—</option>
                      {UNDERTONES.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </F>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove shade ${s.name || i + 1}`}
                    onClick={() =>
                      set(
                        "shades",
                        f.shades.filter((_, j) => j !== i),
                      )
                    }
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
                <fieldset className="flex flex-wrap gap-3 text-sm">
                  <legend className="sr-only">Suits skin tones</legend>
                  <span className="text-muted-foreground">Suits:</span>
                  {SKIN_TONES.map((t) => (
                    <label key={t} className="flex min-h-9 items-center gap-1">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={s.skinTones.includes(t)}
                        onChange={(e) =>
                          set(
                            "shades",
                            f.shades.map((x, j) =>
                              j === i
                                ? {
                                    ...x,
                                    skinTones: e.target.checked
                                      ? [...x.skinTones, t]
                                      : x.skinTones.filter((y) => y !== t),
                                  }
                                : x,
                            ),
                          )
                        }
                      />
                      {t}
                    </label>
                  ))}
                </fieldset>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                set("shades", [...f.shades, { name: "", slug: "", hex: "#9e5b57", skinTones: [] }])
              }
            >
              <Plus className="size-4" aria-hidden /> Add shade
            </Button>
          </fieldset>
          <F id="pf-ingredients" label="Ingredients (exactly as on the label)">
            <textarea
              id="pf-ingredients"
              rows={4}
              value={f.ingredients}
              onChange={(e) => set("ingredients", e.target.value)}
              className={`${inputClass} py-2`}
            />
          </F>
          <F id="pf-howto" label="How to use (one step per line)">
            <textarea
              id="pf-howto"
              rows={4}
              value={f.howToUse}
              onChange={(e) => set("howToUse", e.target.value)}
              className={`${inputClass} py-2`}
            />
          </F>
          <fieldset className="flex flex-wrap gap-3 text-sm">
            <legend className="mb-1 font-medium">Suitable skin types</legend>
            {SKIN_TYPES.map((t) => (
              <label key={t} className="flex min-h-9 items-center gap-1">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={f.skinTypes.includes(t)}
                  onChange={(e) =>
                    set(
                      "skinTypes",
                      e.target.checked ? [...f.skinTypes, t] : f.skinTypes.filter((x) => x !== t),
                    )
                  }
                />
                {t}
              </label>
            ))}
          </fieldset>
        </Section>
      )}

      <Section
        id="pf-stock"
        title="Stock"
        hint="Units in stock for each option. Each cell becomes a variant with its own SKU."
      >
        {err("variants") && (
          <p className="text-sm font-medium text-destructive">{err("variants")}</p>
        )}
        <div className="overflow-x-auto">
          <table className="text-sm">
            <caption className="sr-only">
              Stock per {isCosmetic ? "shade" : "colour and size"}
            </caption>
            <thead>
              <tr>
                <th scope="col" className="px-2 py-2 text-left font-medium">
                  {isCosmetic ? "Shade" : "Colour"}
                </th>
                {(sizes.length ? sizes : ["Stock"]).map((s) => (
                  <th key={s} scope="col" className="px-2 py-2 text-left font-medium">
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.slug || "default"}>
                  <th scope="row" className="px-2 py-1 text-left font-normal whitespace-nowrap">
                    {r.name || "(unnamed)"}
                  </th>
                  {(sizes.length ? sizes : [undefined]).map((size) => {
                    const key = variantKey(
                      isCosmetic
                        ? { shade: r.slug || undefined }
                        : { color: r.slug || undefined, size },
                    );
                    return (
                      <td key={size ?? "x"} className="px-2 py-1">
                        <input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          aria-label={`Stock for ${r.name}${size ? ` size ${size}` : ""}`}
                          value={f.stock[key] ?? 0}
                          onChange={(e) =>
                            set("stock", {
                              ...f.stock,
                              [key]: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className={`${inputClass} h-10 w-20`}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section
        id="pf-images"
        title="Images"
        hint="Up to 6. The main image is used on listings and when sharing. Tag images with a colour so choosing that colour shows them."
      >
        <ImageManager
          images={f.images}
          onChange={(imgs) => set("images", imgs)}
          swatches={swatches.filter((s) => s.name)}
          productName={f.name}
          categoryLabel={CATEGORY_LABEL[f.category] ?? ""}
          slug={f.slug}
          onBusyChange={setUploading}
          error={err("images")}
        />
      </Section>

      <Section id="pf-details" title="Specifications & FAQs">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">
            Specifications (e.g. Length → Approx. 44 in)
          </legend>
          {f.specs.map((s, i) => (
            <div key={i} className="flex flex-wrap items-end gap-2">
              <input
                aria-label={`Specification ${i + 1} label`}
                value={s.label}
                placeholder="Label"
                onChange={(e) =>
                  set(
                    "specs",
                    f.specs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)),
                  )
                }
                className={`${inputClass} h-11 w-40`}
              />
              <input
                aria-label={`Specification ${i + 1} value`}
                value={s.value}
                placeholder="Value"
                onChange={(e) =>
                  set(
                    "specs",
                    f.specs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)),
                  )
                }
                className={`${inputClass} h-11 min-w-48 flex-1`}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove specification ${i + 1}`}
                onClick={() =>
                  set(
                    "specs",
                    f.specs.filter((_, j) => j !== i),
                  )
                }
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => set("specs", [...f.specs, { label: "", value: "" }])}
          >
            <Plus className="size-4" aria-hidden /> Add specification
          </Button>
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">
            Product FAQs (shown on the page and used for FAQ rich results)
          </legend>
          {f.faqs.map((q, i) => (
            <div key={i} className="space-y-2 rounded-lg border p-3">
              <input
                aria-label={`FAQ ${i + 1} question`}
                value={q.question}
                placeholder="Question"
                onChange={(e) =>
                  set(
                    "faqs",
                    f.faqs.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)),
                  )
                }
                className={`${inputClass} h-11`}
              />
              <textarea
                aria-label={`FAQ ${i + 1} answer`}
                value={q.answer}
                rows={3}
                placeholder="Answer (start with a direct 1–2 sentence answer)"
                onChange={(e) =>
                  set(
                    "faqs",
                    f.faqs.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)),
                  )
                }
                className={`${inputClass} py-2`}
              />
              {err(`faqs.${i}.question`) && (
                <p className="text-sm text-destructive">{err(`faqs.${i}.question`)}</p>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  set(
                    "faqs",
                    f.faqs.filter((_, j) => j !== i),
                  )
                }
              >
                <Trash2 className="size-4" aria-hidden /> Remove FAQ
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => set("faqs", [...f.faqs, { question: "", answer: "" }])}
          >
            <Plus className="size-4" aria-hidden /> Add FAQ
          </Button>
        </fieldset>
      </Section>

      <Section id="pf-seo" title="Search & visibility">
        <F
          id="pf-seo-title"
          label={`SEO title (${f.seoTitle.length}/60 recommended)`}
          error={err("seoTitle")}
          hint="Leave empty to use the product name."
        >
          <input
            id="pf-seo-title"
            value={f.seoTitle}
            maxLength={70}
            onChange={(e) => set("seoTitle", e.target.value)}
            className={`${inputClass} h-11`}
            {...aria("seoTitle")}
          />
        </F>
        <F
          id="pf-meta"
          label={`Meta description (${f.metaDescription.length}/155)`}
          error={err("metaDescription")}
          hint="Leave empty to use the short description."
        >
          <textarea
            id="pf-meta"
            rows={2}
            maxLength={170}
            value={f.metaDescription}
            onChange={(e) => set("metaDescription", e.target.value)}
            className={`${inputClass} py-2`}
            {...aria("metaDescription")}
          />
        </F>
        <F id="pf-tags" label="Tags (comma separated, used by search)">
          <input
            id="pf-tags"
            value={f.tags}
            onChange={(e) => set("tags", e.target.value)}
            className={`${inputClass} h-11`}
          />
        </F>
        <fieldset className="flex flex-wrap gap-4 text-sm">
          <legend className="mb-1 font-medium">Flags</legend>
          {(
            [
              ["isVisible", "Visible in store"],
              ["isFeatured", "Featured"],
              ["isNew", "New arrival"],
              ["isBestSeller", "Best seller"],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                checked={f[k]}
                onChange={(e) => set(k, e.target.checked)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      </Section>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <Button type="submit" size="lg" disabled={pending || uploading}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {uploading
            ? "Waiting for uploads…"
            : pending
              ? "Saving…"
              : id
                ? "Save changes"
                : "Create product"}
        </Button>
        {dirty && !pending && (
          <span className="text-sm text-muted-foreground">Unsaved changes</span>
        )}
        {viewUrl && (
          <Link
            href={viewUrl}
            target="_blank"
            className="ml-auto inline-flex min-h-11 items-center gap-1 text-sm text-primary"
          >
            View in store <ExternalLink className="size-4" aria-hidden />
          </Link>
        )}
      </div>
    </form>
  );
}
