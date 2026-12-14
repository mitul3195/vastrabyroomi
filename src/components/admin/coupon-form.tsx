"use client";

import { useActionState, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/field";
import { saveCouponAction, type CouponFormState } from "@/app/admin/coupon-actions";
import type { CouponFormInput } from "@/server/admin/coupons";

export function CouponForm({ id, initial }: { id?: string; initial: CouponFormInput }) {
  const [state, action, pending] = useActionState<CouponFormState, FormData>(saveCouponAction, {});
  const [type, setType] = useState(initial.type);
  const e = state.fieldErrors ?? {};
  const v = state.values ?? initial;
  const field = (name: string, label: string, input: React.ReactNode, hint?: string) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`c-${name}`} className="text-sm font-medium">
        {label}
      </label>
      {input}
      {hint && !e[name] && <p className="text-xs text-muted-foreground">{hint}</p>}
      {e[name] && (
        <p id={`c-${name}-error`} className="text-sm font-medium text-destructive">
          {e[name]}
        </p>
      )}
    </div>
  );
  const aria = (name: string) => ({
    id: `c-${name}`,
    name,
    "aria-invalid": Boolean(e[name]) || undefined,
    "aria-describedby": e[name] ? `c-${name}-error` : undefined,
  });

  return (
    <form action={action} className="space-y-4 rounded-xl border bg-card p-5">
      {id && <input type="hidden" name="id" value={id} />}
      {state.message && !state.ok && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-900">
          {state.message}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {field(
          "code",
          "Code",
          <input
            {...aria("code")}
            defaultValue={v.code}
            autoCapitalize="characters"
            className={`${inputClass} h-11 font-mono uppercase`}
          />,
        )}
        {field(
          "type",
          "Discount type",
          <select
            {...aria("type")}
            value={type}
            onChange={(ev) => setType(ev.target.value as "percent" | "flat")}
            className={`${inputClass} h-11`}
          >
            <option value="percent">Percentage off</option>
            <option value="flat">Flat amount off (₹)</option>
          </select>,
        )}
        {field(
          "value",
          type === "percent" ? "Percent off (1–90)" : "Amount off (₹)",
          <input
            {...aria("value")}
            inputMode="decimal"
            defaultValue={v.value}
            className={`${inputClass} h-11`}
          />,
        )}
        {field(
          "minOrder",
          "Minimum order (₹)",
          <input
            {...aria("minOrder")}
            inputMode="decimal"
            defaultValue={v.minOrder}
            className={`${inputClass} h-11`}
          />,
          "Leave empty for no minimum.",
        )}
        {type === "percent" &&
          field(
            "maxDiscount",
            "Maximum discount (₹)",
            <input
              {...aria("maxDiscount")}
              inputMode="decimal"
              defaultValue={v.maxDiscount}
              className={`${inputClass} h-11`}
            />,
            "Optional cap for percentage coupons.",
          )}
        {field(
          "expiresOn",
          "Expires after (date, India time)",
          <input
            {...aria("expiresOn")}
            type="date"
            defaultValue={v.expiresOn}
            className={`${inputClass} h-11`}
          />,
          "Valid until the end of this day. Leave empty for no expiry.",
        )}
        {field(
          "usageLimit",
          "Usage limit",
          <input
            {...aria("usageLimit")}
            inputMode="numeric"
            defaultValue={v.usageLimit}
            className={`${inputClass} h-11`}
          />,
          "Counted when payment is verified. Empty = unlimited.",
        )}
      </div>
      {field(
        "description",
        "Internal note / description",
        <input
          {...aria("description")}
          defaultValue={v.description}
          maxLength={200}
          className={`${inputClass} h-11`}
        />,
      )}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={v.isActive}
          className="size-5 accent-primary"
        />{" "}
        Active
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
        {id ? "Save coupon" : "Create coupon"}
      </Button>
    </form>
  );
}
