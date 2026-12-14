"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteCoupon, saveCoupon, type CouponFormInput } from "@/server/admin/coupons";
import { requireAdmin } from "@/server/auth/admin";

export type CouponFormState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Echo of what was submitted, so a failed save doesn't wipe the form (React resets forms after actions). */
  values?: CouponFormInput;
};

export async function saveCouponAction(
  _prev: CouponFormState,
  formData: FormData,
): Promise<CouponFormState> {
  const admin = await requireAdmin();
  const id = String(formData.get("id") ?? "") || null;
  const str = (k: string) => String(formData.get(k) ?? "");
  const values: CouponFormInput = {
    code: str("code"),
    type: str("type") === "flat" ? "flat" : "percent",
    value: str("value"),
    minOrder: str("minOrder"),
    maxDiscount: str("maxDiscount"),
    expiresOn: str("expiresOn"),
    usageLimit: str("usageLimit"),
    isActive: formData.get("isActive") === "on",
    description: str("description"),
  };
  const result = await saveCoupon(admin, id, values);
  if (!result.ok)
    return { ok: false, message: result.message, fieldErrors: result.fieldErrors, values };
  revalidatePath("/admin/coupons");
  redirect("/admin/coupons?saved=1");
}

export async function deleteCouponAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  await deleteCoupon(admin, String(formData.get("id") ?? ""));
  revalidatePath("/admin/coupons");
  redirect("/admin/coupons?deleted=1");
}
