import "server-only";
import { z } from "zod";
import { rupeesToPaise } from "@/lib/admin/product-form";
import { couponSchema, type Coupon } from "@/lib/schemas/misc";
import type { AdminUser } from "../auth/admin";
import { getRepositories } from "../repositories";
import { ConflictError, type Repositories } from "../repositories/types";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Raw admin form (strings) → validated coupon input. Money fields are rupees in the form. */
const couponFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{3,32}$/, "3–32 letters or digits, no spaces"),
    type: z.enum(["percent", "flat"]),
    value: z.string().trim().min(1, "Enter a value"),
    minOrder: z.string().trim().optional(),
    maxDiscount: z.string().trim().optional(),
    expiresOn: z
      .string()
      .trim()
      .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Pick a date")
      .optional(),
    usageLimit: z.string().trim().regex(/^\d*$/, "Whole number").optional(),
    isActive: z.boolean(),
    description: z.string().trim().max(200).optional(),
  })
  .transform((f, ctx) => {
    const value = f.type === "percent" ? Number(f.value) : rupeesToPaise(f.value);
    if (!Number.isInteger(value) || value <= 0) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: f.type === "percent" ? "Enter a whole percentage (1–90)" : "Enter an amount in ₹",
      });
      return z.NEVER;
    }
    const money = (s: string | undefined, path: string) => {
      if (!s) return undefined;
      const p = rupeesToPaise(s);
      if (Number.isNaN(p))
        ctx.addIssue({ code: "custom", path: [path], message: "Enter an amount in ₹" });
      return p;
    };
    let expiresAt: string | undefined;
    if (f.expiresOn) {
      // Valid until the END of the chosen day in India.
      const [y, m, d] = f.expiresOn.split("-").map(Number) as [number, number, number];
      expiresAt = new Date(Date.UTC(y, m - 1, d + 1) - IST_OFFSET_MS - 1).toISOString();
    }
    return {
      code: f.code,
      type: f.type,
      value,
      minOrderPaise: money(f.minOrder, "minOrder") ?? 0,
      maxDiscountPaise: f.type === "percent" ? money(f.maxDiscount, "maxDiscount") : undefined,
      expiresAt,
      usageLimit: f.usageLimit ? Number(f.usageLimit) : undefined,
      isActive: f.isActive,
      description: f.description || undefined,
    };
  });

export type CouponFormInput = z.input<typeof couponFormSchema>;
export type SaveCouponResult =
  | { ok: true; coupon: Coupon }
  | { ok: false; message: string; fieldErrors: Record<string, string> };

export async function saveCoupon(
  admin: AdminUser,
  id: string | null,
  form: CouponFormInput,
  deps: { repos?: Repositories } = {},
): Promise<SaveCouponResult> {
  const repos = deps.repos ?? getRepositories();
  const parsed = couponFormSchema.safeParse(form);
  const fieldErrors: Record<string, string> = {};
  if (!parsed.success) {
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0] ?? "_form")] ??= i.message;
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors };
  }
  const existing = id ? (await repos.coupons.list()).find((c) => c.id === id) : undefined;
  const candidate = { ...parsed.data, usedCount: existing?.usedCount ?? 0 };
  const check = couponSchema.safeParse({ id: id ?? "new", ...candidate });
  if (!check.success) {
    for (const i of check.error.issues) fieldErrors[String(i.path[0] ?? "_form")] ??= i.message;
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors };
  }
  const clash = await repos.coupons.getByCode(candidate.code);
  if (clash && clash.id !== id)
    return {
      ok: false,
      message: "Code already exists.",
      fieldErrors: { code: "This code already exists." },
    };

  try {
    const coupon = id
      ? await repos.coupons.update(id, candidate)
      : await repos.coupons.create(candidate);
    await repos.auditLog.append({
      adminId: admin.id,
      action: id ? "update_coupon" : "create_coupon",
      entity: "coupon",
      entityId: coupon.id,
      after: { code: coupon.code },
    });
    return { ok: true, coupon };
  } catch (e) {
    if (e instanceof ConflictError)
      return { ok: false, message: e.message, fieldErrors: { code: e.message } };
    throw e;
  }
}

export async function deleteCoupon(
  admin: AdminUser,
  id: string,
  deps: { repos?: Repositories } = {},
) {
  const repos = deps.repos ?? getRepositories();
  await repos.coupons.delete(id);
  await repos.auditLog.append({
    adminId: admin.id,
    action: "delete_coupon",
    entity: "coupon",
    entityId: id,
  });
}

/** Coupon → form strings (for editing). */
export function couponToForm(c: Coupon): CouponFormInput {
  const ist = c.expiresAt ? new Date(new Date(c.expiresAt).getTime() + IST_OFFSET_MS) : undefined;
  const rupees = (p?: number) => (p === undefined ? "" : String(p / 100));
  return {
    code: c.code,
    type: c.type,
    value: c.type === "percent" ? String(c.value) : rupees(c.value),
    minOrder: c.minOrderPaise ? rupees(c.minOrderPaise) : "",
    maxDiscount: rupees(c.maxDiscountPaise),
    expiresOn: ist ? ist.toISOString().slice(0, 10) : "",
    usageLimit: c.usageLimit ? String(c.usageLimit) : "",
    isActive: c.isActive,
    description: c.description ?? "",
  };
}
