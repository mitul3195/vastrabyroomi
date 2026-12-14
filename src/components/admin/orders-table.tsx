import Link from "next/link";
import { ChevronRight, ShoppingBag } from "lucide-react";
import { isWhatsAppOrdering } from "@/config/site";
import { formatINR } from "@/lib/format";
import type { Order } from "@/lib/schemas/order";
import { cn } from "@/lib/utils";
import { formatIst } from "@/lib/whatsapp-message";
import { StatusBadge } from "./status-badge";
import { Avatar, EmptyState, table } from "./ui";

/**
 * Orders list. `bare` renders without its own card (when placed inside a Panel).
 * The UTR column only appears in online-payment mode (WhatsApp ordering has no UTR on the site).
 */
export function OrdersTable({
  orders,
  caption,
  bare = false,
}: {
  orders: Order[];
  caption: string;
  bare?: boolean;
}) {
  const showUtr = !isWhatsAppOrdering();
  if (!orders.length)
    return bare ? (
      <p className="p-6 text-sm text-muted-foreground">No orders yet.</p>
    ) : (
      <EmptyState
        icon={ShoppingBag}
        title="No orders found"
        text="Try a different status, date range or search."
      />
    );

  return (
    <>
      <ul className={cn("space-y-3 md:hidden", bare && "p-3")}>
        {orders.map((o) => {
          const qty = o.items.reduce((s, i) => s + i.qty, 0);
          return (
            <li key={o.id}>
              <Link
                href={`/admin/orders/${o.id}`}
                className="block rounded-2xl border bg-card p-4 shadow-sm transition-colors active:bg-accent/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[0.8rem] font-semibold text-primary">
                      {o.orderId}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatIst(new Date(o.createdAt))}
                    </p>
                  </div>
                  <StatusBadge status={o.status} />
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <Avatar name={o.customer.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{o.customer.name}</p>
                    <p className="text-xs whitespace-nowrap text-muted-foreground">
                      +91 {o.customer.phone}
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums">{formatINR(o.totalPaise)}</p>
                </div>
                <p className="mt-3 truncate border-t pt-3 text-xs text-muted-foreground">
                  {o.items[0]?.name}
                  {" · "}
                  {qty} {qty === 1 ? "item" : "items"}
                  {o.items.length > 1 && ` · +${o.items.length - 1} more`}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className={cn("hidden md:block", bare ? "overflow-x-auto" : table.wrap)}>
        <table className={table.table}>
          <caption className="sr-only">{caption}</caption>
          <thead className={table.thead}>
            <tr>
              <th scope="col" className={table.th}>
                Order
              </th>
              <th scope="col" className={table.th}>
                Customer
              </th>
              <th scope="col" className={cn(table.th, "hidden md:table-cell")}>
                Items
              </th>
              <th scope="col" className={cn(table.th, "text-right")}>
                Total
              </th>
              {showUtr && (
                <th scope="col" className={cn(table.th, "hidden lg:table-cell")}>
                  UTR
                </th>
              )}
              <th scope="col" className={table.th}>
                Status
              </th>
              <th scope="col" className="w-8">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {orders.map((o) => {
              const qty = o.items.reduce((s, i) => s + i.qty, 0);
              return (
                <tr key={o.id} className={cn(table.row, "group")}>
                  <th scope="row" className={cn(table.td, "text-left font-normal")}>
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="font-mono text-[0.8rem] font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      {o.orderId}
                    </Link>
                    <span className="block text-xs whitespace-nowrap text-muted-foreground">
                      {formatIst(new Date(o.createdAt))}
                    </span>
                  </th>
                  <td className={table.td}>
                    <div className="flex items-center gap-3">
                      <Avatar name={o.customer.name} />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{o.customer.name}</p>
                        <p className="text-xs whitespace-nowrap text-muted-foreground">
                          +91 {o.customer.phone}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={cn(table.td, "hidden max-w-56 md:table-cell")}>
                    <p className="truncate">{o.items[0]?.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {qty} {qty === 1 ? "item" : "items"}
                      {o.items.length > 1 && ` · +${o.items.length - 1} more`}
                    </p>
                  </td>
                  <td className={cn(table.td, "text-right font-semibold tabular-nums")}>
                    {formatINR(o.totalPaise)}
                  </td>
                  {showUtr && (
                    <td className={cn(table.td, "hidden font-mono text-xs lg:table-cell")}>
                      {o.utr ?? "—"}
                    </td>
                  )}
                  <td className={table.td}>
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="pr-3">
                    <ChevronRight
                      className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary"
                      aria-hidden
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
