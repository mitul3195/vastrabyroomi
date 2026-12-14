import { beforeEach, describe, expect, it } from "vitest";
import { csvToRecords, parseCsv, toCsv } from "@/lib/csv";
import { PRODUCT_CSV_COLUMNS, productToCsvRow } from "@/lib/admin/product-csv";
import {
  emptyProductForm,
  formToProductInput,
  productToForm,
  rupeesToPaise,
  type ProductFormPayload,
} from "@/lib/admin/product-form";
import { buildVariants, slugify } from "@/lib/catalog/variants";
import { productInputSchema } from "@/lib/schemas/product";
import { seedProducts } from "@/seed/products";
import { couponToForm, saveCoupon } from "@/server/admin/coupons";
import { importProductsCsv } from "@/server/admin/product-import";
import { deleteProduct, duplicateProduct, saveProduct } from "@/server/admin/products";
import { createMemoryRepositories, resetMemoryStore } from "@/server/repositories/memory";

const repos = createMemoryRepositories();
const admin = { id: "admin-1", email: "a@example.com", name: "Admin" };
const dates = {
  publishedAt: "2026-11-29T10:00:00+05:30",
  contentUpdatedAt: "2026-11-29T10:00:00+05:30",
};

beforeEach(() => resetMemoryStore());

function newKurti(overrides: Partial<ProductFormPayload> = {}): ProductFormPayload {
  return {
    ...emptyProductForm("kurtis"),
    name: "Linen Straight Kurti",
    sku: "VBR-KT-099",
    price: "1,499",
    salePrice: "1199",
    shortDescription: "A breezy linen straight kurti for summer office days.",
    description: "Soft linen-blend kurti with a straight cut and side slits.",
    sizes: ["M", "L"],
    colors: [{ name: "Sage Green", slug: "", hex: "#8fa98f" }],
    stock: { "sage-green|M": 4, "sage-green|L": 2 },
    ...overrides,
  };
}

describe("product editor conversions", () => {
  it("parses rupee input", () => {
    expect(rupeesToPaise("1,299")).toBe(129900);
    expect(rupeesToPaise("₹ 99.5")).toBe(9950);
    expect(rupeesToPaise("12.345")).toBeNaN();
    expect(rupeesToPaise("abc")).toBeNaN();
  });

  it("round-trips every seed product through the editor model", () => {
    for (const p of seedProducts) {
      const { id: _id, ...input } = p;
      const back = productInputSchema.parse(
        formToProductInput(productToForm(p), {
          publishedAt: p.publishedAt,
          contentUpdatedAt: p.contentUpdatedAt,
        }),
      );
      expect(back, p.slug).toEqual(productInputSchema.parse(input));
    }
  });

  it("builds variants from sizes × colours with the stock grid and auto slugs", () => {
    const input = productInputSchema.parse(formToProductInput(newKurti(), dates));
    expect(input.slug).toBe("linen-straight-kurti");
    expect(input.colors[0]!.slug).toBe("sage-green");
    expect(input.variants).toEqual([
      { sku: "VBR-KT-099-SAGEGR-M", size: "M", color: "sage-green", stock: 4 },
      { sku: "VBR-KT-099-SAGEGR-L", size: "L", color: "sage-green", stock: 2 },
    ]);
    expect(input.pricePaise).toBe(149900);
    expect(input.salePaise).toBe(119900);
  });

  it("drops image colour tags that point at removed colours and ensures one main image", () => {
    const f = newKurti({
      images: [
        {
          id: "a",
          src: "/a.webp",
          thumbSrc: "/a.webp",
          alt: "Front view of kurti",
          color: "gone",
          isMain: false,
          width: 1200,
          height: 1500,
        },
      ],
    });
    const input = formToProductInput(f, dates) as { images: { color?: string; isMain: boolean }[] };
    expect(input.images[0]).toMatchObject({ color: undefined, isMain: true });
  });

  it("buildVariants handles cosmetics with and without shades", () => {
    expect(
      buildVariants({
        baseSku: "X-1",
        isCosmetic: true,
        sizes: [],
        colorSlugs: [],
        shadeSlugs: [],
        stockFor: () => 3,
      }),
    ).toEqual([{ sku: "X-1", stock: 3 }]);
    expect(slugify("W110 Ivory & Warm!")).toBe("w110-ivory-and-warm");
  });
});

describe("saveProduct / duplicate / delete", () => {
  it("creates a product and rejects invalid input with field errors", async () => {
    const bad = await saveProduct(
      admin,
      null,
      newKurti({ price: "free", salePrice: "", shortDescription: "short" }),
      { repos },
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.fieldErrors).toHaveProperty("pricePaise");
      expect(bad.fieldErrors).toHaveProperty("shortDescription");
    }
    const good = await saveProduct(admin, null, newKurti(), { repos });
    expect(good.ok).toBe(true);
    expect((await repos.auditLog.list({ entity: "product" }))[0]?.action).toBe("create_product");
  });

  it("enforces unique slug and SKU across products (including hidden)", async () => {
    const taken = seedProducts[0]!;
    const r = await saveProduct(admin, null, newKurti({ slug: taken.slug, sku: taken.sku }), {
      repos,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.fieldErrors).sort()).toEqual(["sku", "slug"]);
  });

  it("rejects a sale price that is not lower than the price", async () => {
    const r = await saveProduct(admin, null, newKurti({ salePrice: "1499" }), { repos });
    expect(r.ok === false && r.fieldErrors.salePaise).toMatch(/lower/);
  });

  it("duplicates as a hidden draft with zero stock and unique slug/SKU", async () => {
    const src = seedProducts[0]!;
    const copy = (await duplicateProduct(admin, src.id, { repos }))!;
    expect(copy).toMatchObject({ isVisible: false, slug: `${src.slug}-copy`, sku: `${src.sku}-C` });
    expect(copy.variants.every((v) => v.stock === 0 && v.sku.startsWith(`${src.sku}-C-`))).toBe(
      true,
    );
    const again = (await duplicateProduct(admin, src.id, { repos }))!;
    expect(again.slug).toBe(`${src.slug}-copy-2`);
  });

  it("deletes uploaded images only when no other product uses them", async () => {
    const fileId = await repos.files.put("product-images", {
      data: new Uint8Array([1]),
      filename: "x.webp",
      mimeType: "image/webp",
    });
    const url = `/api/files/product-images/${fileId}`;
    const img = {
      id: fileId,
      src: url,
      thumbSrc: url,
      alt: "Linen kurti front view",
      isMain: true,
      width: 1200,
      height: 1500,
    };
    const created = await saveProduct(admin, null, newKurti({ images: [img] }), { repos });
    if (!created.ok) throw new Error(created.message);
    const copy = (await duplicateProduct(admin, created.product.id, { repos }))!;
    await deleteProduct(admin, created.product.id, { repos });
    expect(await repos.files.get("product-images", fileId)).not.toBeNull(); // still used by the copy
    await deleteProduct(admin, copy.id, { repos });
    expect(await repos.files.get("product-images", fileId)).toBeNull();
  });
});

describe("CSV", () => {
  it("parses quotes, escaped quotes, embedded newlines/commas, CRLF and BOM", () => {
    const text = '﻿a,b,c\r\n"x, y","say ""hi""","line1\nline2"\r\n\r\n1,2,3\n';
    expect(parseCsv(text)).toEqual([
      ["a", "b", "c"],
      ["x, y", 'say "hi"', "line1\nline2"],
      ["1", "2", "3"],
    ]);
  });
  it("escapes formula injection on export", () => {
    expect(toCsv(["h"], [["=HYPERLINK(1)"], ["+1"], ["normal"]])).toBe(
      "h\r\n'=HYPERLINK(1)\r\n'+1\r\nnormal\r\n",
    );
  });
  it("export → import dry run: every seed product validates as an update", async () => {
    const csv = toCsv([...PRODUCT_CSV_COLUMNS], seedProducts.map(productToCsvRow));
    expect(csvToRecords(csv)).toHaveLength(12);
    const r = await importProductsCsv(admin, csv, { dryRun: true, repos });
    expect(r.rows.filter((x) => x.action === "error")).toEqual([]);
    expect(r.rows.every((x) => x.action === "update")).toBe(true);
  });
  it("imports new rows, keeps going past bad rows, and keeps images on update", async () => {
    const csv = toCsv(
      [
        "slug",
        "name",
        "category",
        "sku",
        "price",
        "short_description",
        "description",
        "sizes",
        "colors",
        "stock",
      ],
      [
        [
          "linen-kurti",
          "Linen Kurti",
          "kurtis",
          "VBR-KT-200",
          "1299",
          "A breezy linen kurti for daily wear.",
          "Soft linen kurti with side slits and pockets.",
          "S|M",
          "Sage:#8fa98f",
          "5",
        ],
        ["bad-row", "Bad", "kurtis", "VBR-KT-201", "abc", "x", "y", "S", "", "1"],
        [seedProducts[0]!.slug, "", "", "", "999", "", "", "", "", ""],
      ],
    );
    const r = await importProductsCsv(admin, csv, { dryRun: false, repos });
    expect(r).toMatchObject({ created: 1, updated: 1 });
    expect(r.rows[1]!.action).toBe("error");
    const created = await repos.products.getBySlug("linen-kurti", { includeHidden: true });
    expect(created?.variants.map((v) => v.stock)).toEqual([5, 5]);
    const updated = await repos.products.getById(seedProducts[0]!.id, { includeHidden: true });
    expect(updated?.pricePaise).toBe(99900);
    expect(updated?.images).toEqual(seedProducts[0]!.images);
    expect(updated?.name).toBe(seedProducts[0]!.name);
  });
  it("refuses files without a usable header", async () => {
    expect((await importProductsCsv(admin, "foo,bar\n1,2", { dryRun: true, repos })).ok).toBe(
      false,
    );
  });
});

describe("coupons admin", () => {
  it("creates a percent coupon from rupee form values with end-of-day IST expiry", async () => {
    const r = await saveCoupon(
      admin,
      null,
      {
        code: "diwali15",
        type: "percent",
        value: "15",
        minOrder: "1,999",
        maxDiscount: "500",
        expiresOn: "2026-12-31",
        usageLimit: "100",
        isActive: true,
        description: "",
      },
      { repos },
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.coupon).toMatchObject({
      code: "DIWALI15",
      value: 15,
      minOrderPaise: 199900,
      maxDiscountPaise: 50000,
      usageLimit: 100,
    });
    expect(r.coupon.expiresAt).toBe("2026-12-31T18:29:59.999Z");
    expect(couponToForm(r.coupon).expiresOn).toBe("2026-12-31");
  });
  it("rejects >90% and duplicate codes", async () => {
    const base = {
      type: "percent" as const,
      minOrder: "",
      maxDiscount: "",
      expiresOn: "",
      usageLimit: "",
      isActive: true,
      description: "",
    };
    expect(
      (await saveCoupon(admin, null, { ...base, code: "BIG", value: "95" }, { repos })).ok,
    ).toBe(false);
    const dup = await saveCoupon(
      admin,
      null,
      { ...base, code: "WELCOME10", value: "5" },
      { repos },
    );
    expect(dup.ok === false && dup.fieldErrors.code).toBeTruthy();
  });
});
