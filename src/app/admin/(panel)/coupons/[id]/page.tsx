import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trash2 } from "lucide-react";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { CouponForm } from "@/components/admin/coupon-form";
import { couponToForm } from "@/server/admin/coupons";
import { requireAdmin } from "@/server/auth/admin";
import { getRepositories } from "@/server/repositories";
import { deleteCouponAction } from "../../../coupon-actions";

export const metadata: Metadata = { title: "Coupon" };

/** /admin/coupons/new creates; /admin/coupons/<id> edits. */
export default async function CouponPage({ params }: PageProps<"/admin/coupons/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const isNew = id === "new";
  const coupon = isNew ? null : (await getRepositories().coupons.list()).find((c) => c.id === id);
  if (!isNew && !coupon) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        href="/admin/coupons"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden /> All coupons
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold text-primary">
          {coupon ? coupon.code : "New coupon"}
        </h1>
        {coupon && (
          <form action={deleteCouponAction}>
            <input type="hidden" name="id" value={coupon.id} />
            <ConfirmSubmit
              message={`Delete coupon ${coupon.code}? Customers will no longer be able to use it.`}
              variant="destructive"
              size="sm"
            >
              <Trash2 className="size-4" aria-hidden /> Delete
            </ConfirmSubmit>
          </form>
        )}
      </div>
      {coupon && (
        <p className="text-sm text-muted-foreground">
          Used {coupon.usedCount} time{coupon.usedCount === 1 ? "" : "s"} (paid orders).
        </p>
      )}
      <CouponForm
        id={coupon?.id}
        initial={
          coupon
            ? couponToForm(coupon)
            : {
                code: "",
                type: "percent",
                value: "",
                minOrder: "",
                maxDiscount: "",
                expiresOn: "",
                usageLimit: "",
                isActive: true,
                description: "",
              }
        }
      />
    </div>
  );
}
