"use client";

import { useActionState } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/field";
import { orderAction, type OrderActionState } from "@/app/admin/actions";
import { ORDER_TRANSITIONS, type OrderStatus } from "@/lib/schemas/order";

/**
 * Status buttons for one order. Only transitions allowed from the current status are shown;
 * the server re-validates everything (requireAdmin + canTransition).
 */
export function OrderActions({
  id,
  status,
  canRegenerateReceipt,
}: {
  id: string;
  status: OrderStatus;
  canRegenerateReceipt: boolean;
}) {
  const [state, action, pending] = useActionState<OrderActionState, FormData>(orderAction, {});
  const allowed = ORDER_TRANSITIONS[status];
  const confirm = (msg: string) => (e: React.FormEvent) => {
    if (!window.confirm(msg)) e.preventDefault();
  };

  return (
    <div className="space-y-4">
      <div aria-live="polite">
        {state.message && (
          <p
            role={state.ok ? "status" : "alert"}
            className={`flex items-start gap-2 rounded-lg p-3 text-sm font-medium ${state.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}
          >
            {state.ok ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            ) : (
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            )}
            {state.message}
          </p>
        )}
        {state.warnings?.map((w) => (
          <p
            key={w}
            className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {w}
          </p>
        ))}
      </div>

      {allowed.includes("paid") && (
        <form
          action={action}
          onSubmit={confirm(
            "Mark payment as received? Check the UTR in your bank/UPI app first. This reduces stock and issues the receipt.",
          )}
        >
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="type" value="mark_paid" />
          <Button type="submit" className="w-full" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden />} Mark payment received
          </Button>
        </form>
      )}

      {allowed.includes("packed") && (
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="type" value="mark_packed" />
          <Button type="submit" variant="outline" className="w-full" disabled={pending}>
            Mark packed
          </Button>
        </form>
      )}

      {allowed.includes("shipped") && (
        <form action={action} className="space-y-2 rounded-lg border p-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="type" value="mark_shipped" />
          <p className="text-sm font-medium">Mark shipped</p>
          <label htmlFor={`courier-${id}`} className="sr-only">
            Courier
          </label>
          <input
            id={`courier-${id}`}
            name="courier"
            required
            placeholder="Courier (e.g. Delhivery)"
            className={`${inputClass} h-11`}
          />
          <label htmlFor={`tracking-${id}`} className="sr-only">
            Tracking number
          </label>
          <input
            id={`tracking-${id}`}
            name="trackingNumber"
            required
            placeholder="Tracking number"
            className={`${inputClass} h-11`}
          />
          <Button type="submit" variant="outline" className="w-full" disabled={pending}>
            Save &amp; mark shipped
          </Button>
        </form>
      )}

      {allowed.includes("delivered") && (
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="type" value="mark_delivered" />
          <Button type="submit" variant="outline" className="w-full" disabled={pending}>
            Mark delivered
          </Button>
        </form>
      )}

      {canRegenerateReceipt && (
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="type" value="regenerate_receipt" />
          <Button type="submit" variant="ghost" className="w-full" disabled={pending}>
            Regenerate receipt PDF
          </Button>
        </form>
      )}

      {allowed.includes("cancelled") && (
        <details className="rounded-lg border border-red-200 p-3">
          <summary className="cursor-pointer text-sm font-medium text-destructive">
            Cancel order…
          </summary>
          <form
            action={action}
            onSubmit={confirm(
              "Cancel this order? If it was paid, stock is restored and you must refund the customer.",
            )}
            className="mt-3 space-y-2"
          >
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="type" value="cancel" />
            <label htmlFor={`reason-${id}`} className="text-sm">
              Reason (shown in the order history)
            </label>
            <input
              id={`reason-${id}`}
              name="reason"
              required
              minLength={3}
              className={`${inputClass} h-11`}
            />
            <Button type="submit" variant="destructive" className="w-full" disabled={pending}>
              Cancel order
            </Button>
          </form>
        </details>
      )}

      {allowed.length === 0 && !canRegenerateReceipt && (
        <p className="text-sm text-muted-foreground">No further status changes are possible.</p>
      )}
    </div>
  );
}
