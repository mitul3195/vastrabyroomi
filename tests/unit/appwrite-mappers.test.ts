import { describe, expect, it } from "vitest";
import {
  fileViewUrl,
  orderToRow,
  productToRow,
  rowToOrder,
  rowToProduct,
  toStoredImages,
  type Row,
} from "@/server/appwrite/mappers";
import { seedProducts } from "@/seed/products";
import type { Order } from "@/lib/schemas/order";

const ctx = {
  endpoint: "https://fra.cloud.appwrite.io/v1",
  projectId: "proj123",
  bucketId: "files",
};
const meta = {
  $createdAt: "2026-11-29T10:00:00.000+00:00",
  $updatedAt: "2026-11-29T10:00:00.000+00:00",
};

describe("product mapping", () => {
  it("round-trips every seed product through an Appwrite row", () => {
    for (const p of seedProducts) {
      const { id, ...rest } = p;
      const row = { ...productToRow(rest, toStoredImages(p.images)), $id: id, ...meta } as Row;
      expect(rowToProduct(row, ctx)).toEqual(p);
    }
  });
  it("denormalises selling price, stock and colour slugs for queries", () => {
    const p = seedProducts[0]!;
    const row = productToRow(p, []);
    expect(row.effectivePricePaise).toBe(p.salePaise);
    expect(row.colorSlugs).toEqual(p.colors.map((c) => c.slug));
    expect(row.totalStock).toBe(p.variants.reduce((s, v) => s + v.stock, 0));
  });
  it("resolves stored file IDs to public view URLs and back", () => {
    const p = seedProducts[0]!;
    const row = {
      ...productToRow(p, [
        { fileId: "abc", thumbId: "def", alt: "Alt text", isMain: true, width: 1200, height: 1500 },
      ]),
      $id: p.id,
      ...meta,
    } as Row;
    const img = rowToProduct(row, ctx)!.images[0]!;
    expect(img.src).toBe(fileViewUrl(ctx, "abc"));
    expect(img.src).toBe(
      "https://fra.cloud.appwrite.io/v1/storage/buckets/files/files/abc/view?project=proj123",
    );
    expect(toStoredImages([img])[0]).toMatchObject({ fileId: "abc", thumbId: "def" });
  });
  it("skips (returns null) rows that fail validation", () => {
    const row = { ...productToRow(seedProducts[0]!, []), variants: "[]", $id: "x", ...meta } as Row;
    expect(rowToProduct(row, ctx)).toBeNull();
  });
});

describe("order mapping", () => {
  it("round-trips an order", () => {
    const order: Omit<Order, "id" | "createdAt" | "updatedAt"> = {
      orderId: "VBR-20261129-001",
      status: "pending_payment",
      customer: {
        name: "Test User",
        phone: "9876543210",
        address: "12 MG Road, Near Park",
        pincode: "380001",
        city: "Ahmedabad",
        state: "Gujarat",
      },
      phoneHash: "h",
      items: [
        {
          productId: "p",
          slug: "s",
          name: "N",
          category: "kurtis",
          sku: "SKU-1",
          size: "M",
          qty: 1,
          unitPricePaise: 899_00,
          lineTotalPaise: 899_00,
        },
      ],
      subtotalPaise: 899_00,
      discountPaise: 0,
      shippingPaise: 99_00,
      totalPaise: 998_00,
      statusHistory: [
        { status: "pending_payment", at: "2026-11-29T10:00:00.000+00:00", by: "customer" },
      ],
    };
    const row = { ...orderToRow(order), $id: "o1", ...meta } as Row;
    expect(row.customerName).toBe("Test User");
    expect(row).not.toHaveProperty("utr"); // partial writes only touch provided columns
    expect(rowToOrder(row)).toEqual({
      ...order,
      id: "o1",
      createdAt: meta.$createdAt,
      updatedAt: meta.$updatedAt,
    });
  });
});
