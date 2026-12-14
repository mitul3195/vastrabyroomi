import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  IndianRupee,
  Inbox,
  MessageCircle,
  Package,
  PackageCheck,
  Plus,
  ShoppingBag,
  Tag,
  Truck,
} from "lucide-react";
import { OrdersTable } from "@/components/admin/orders-table";
import { StatusBadge } from "@/components/admin/status-badge";
import { EmptyState, PageHeader, Panel, StatCard, table } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { isWhatsAppOrdering } from "@/config/site";
import { formatINR } from "@/lib/format";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/schemas/order";
import { cn } from "@/lib/utils";
import { getDashboard } from "@/server/admin/dashboard";
import { requireAdmin } from "@/server/auth/admin";

export const metadata: Metadata = { title: "Dashboard" };

/** Greeting by IST hour. */
function greeting(now = new Date()): string {
  const h = Number(
    new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Asia/Kolkata",
    }).format(now),
  );
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const BAR_STATUSES: OrderStatus[] = ORDER_STATUSES.filter(
  (s) => !(isWhatsAppOrdering() && s === "payment_submitted"),
);
const BAR_TONE: Record<OrderStatus, string> = {
  pending_payment: "bg-gold",
  payment_submitted: "bg-amber-400",
  paid: "bg-emerald-500",
  packed: "bg-sky-500",
  shipped: "bg-indigo-500",
  delivered: "bg-emerald-700",
  cancelled: "bg-red-400",
};

export default async function AdminDashboard() {
  const admin = await requireAdmin();
  const d = await getDashboard();
  const wa = isWhatsAppOrdering();
  const firstName = (admin.name || "").split(/\s+/)[0];
  const today = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date());

  const maxDay = Math.max(1, ...d.dailyRevenue.map((x) => x.paise));
  const total14 = d.dailyRevenue.reduce((s, x) => s + x.paise, 0);
  const totalOrders = BAR_STATUSES.reduce((s, k) => s + d.statusCounts[k], 0);
  const toConfirm = wa ? d.awaitingPayment : d.pendingVerification;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={today}
        title={
          <>
            <span className="sr-only">Dashboard — </span>
            {greeting()}
            {firstName && firstName !== "Admin" ? `, ${firstName}` : ""} <span aria-hidden>👋</span>
          </>
        }
        description={
          toConfirm > 0
            ? `You have ${toConfirm} ${wa ? "new order" : "payment"}${toConfirm === 1 ? "" : "s"} waiting for you.`
            : "You're all caught up. Here's how the store is doing."
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/admin/coupons/new">
                <Tag className="size-4" aria-hidden /> New coupon
              </Link>
            </Button>
            <Button asChild>
              <Link href="/admin/products/new">
                <Plus className="size-4" aria-hidden /> Add product
              </Link>
            </Button>
          </>
        }
      />
      {/* ───── Key numbers ───── */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          icon={ClipboardList}
          label={wa ? "New orders to confirm" : "Payments to verify"}
          value={toConfirm}
          hint={wa ? "Confirm on WhatsApp, then mark paid" : "Check the UTR, then mark paid"}
          href={`/admin/orders?status=${wa ? "pending_payment" : "payment_submitted"}`}
          tone="gold"
          highlight={toConfirm > 0}
        />
        <StatCard
          icon={PackageCheck}
          label="To pack & ship"
          value={d.toShip}
          hint="Paid and packed orders"
          href="/admin/orders?status=paid"
          tone="blue"
        />
        <StatCard
          icon={ShoppingBag}
          label="Orders today"
          value={d.ordersToday}
          hint={`${totalOrders} ${totalOrders === 1 ? "order" : "orders"} in total`}
          href="/admin/orders"
          tone="primary"
        />
        <StatCard
          icon={Inbox}
          label="Open inquiries"
          value={d.openInquiries}
          hint="Messages from the contact form"
          href="/admin/inquiries"
          tone="green"
          highlight={d.openInquiries > 0}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        {/* ───── Revenue ───── */}
        <Panel
          id="revenue-title"
          title="Sales"
          description="Paid orders by the day payment was received (IST)"
        >
          <dl className="grid grid-cols-3 gap-3">
            {[
              { label: "Today", value: d.revenue.today },
              { label: "Last 7 days", value: d.revenue.d7 },
              { label: "Last 30 days", value: d.revenue.d30 },
            ].map((r) => (
              <div key={r.label} className="rounded-xl bg-accent/50 px-4 py-3">
                <dt className="text-xs text-muted-foreground">{r.label}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums md:text-xl">
                  {formatINR(r.value)}
                </dd>
              </div>
            ))}
          </dl>

          <figure className="mt-6">
            <figcaption className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
              <span>Last 14 days</span>
              <span className="tabular-nums">{formatINR(total14)}</span>
            </figcaption>
            {total14 === 0 && (
              <p className="mb-2 rounded-lg bg-muted/50 px-3 py-2 text-center text-xs text-muted-foreground">
                No paid orders in the last 14 days yet — sales appear here once you mark orders
                paid.
              </p>
            )}
            <ol
              className="flex h-40 items-end gap-1.5 border-b border-dashed pb-px"
              aria-label="Daily sales, last 14 days"
            >
              {d.dailyRevenue.map((day, i) => {
                const pct = Math.round((day.paise / maxDay) * 100);
                const label = new Intl.DateTimeFormat("en-IN", {
                  day: "numeric",
                  month: "short",
                  timeZone: "UTC",
                }).format(new Date(`${day.date}T00:00:00Z`));
                const isToday = i === d.dailyRevenue.length - 1;
                return (
                  <li key={day.date} className="group relative flex h-full flex-1 items-end">
                    <span className="sr-only">
                      {label}: {formatINR(day.paise)}
                    </span>
                    <span
                      aria-hidden
                      className={cn(
                        "w-full rounded-t-md transition-colors",
                        day.paise > 0
                          ? isToday
                            ? "bg-primary"
                            : "bg-primary/60 group-hover:bg-primary"
                          : "bg-muted",
                      )}
                      style={{ height: `${Math.max(day.paise > 0 ? 6 : 3, pct)}%` }}
                    />
                    <span
                      aria-hidden
                      className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-[0.7rem] whitespace-nowrap text-background group-hover:block"
                    >
                      {label} · {formatINR(day.paise)}
                    </span>
                  </li>
                );
              })}
            </ol>
            <div
              aria-hidden
              className="mt-2 flex justify-between text-[0.7rem] text-muted-foreground"
            >
              <span>
                {new Intl.DateTimeFormat("en-IN", {
                  day: "numeric",
                  month: "short",
                  timeZone: "UTC",
                }).format(new Date(`${d.dailyRevenue[0]!.date}T00:00:00Z`))}
              </span>
              <span>Today</span>
            </div>
          </figure>
        </Panel>

        {/* ───── Orders by status ───── */}
        <Panel
          id="status-title"
          title="Orders by status"
          action={
            <Link
              href="/admin/orders"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary"
            >
              View all <ArrowRight className="size-4" aria-hidden />
            </Link>
          }
        >
          <ul className="space-y-3.5">
            {BAR_STATUSES.map((s) => {
              const n = d.statusCounts[s];
              const pct = totalOrders ? Math.round((n / totalOrders) * 100) : 0;
              return (
                <li key={s}>
                  <Link href={`/admin/orders?status=${s}`} className="group block">
                    <div className="flex items-center justify-between text-sm">
                      <StatusBadge status={s} />
                      <span className="font-semibold tabular-nums group-hover:text-primary">
                        {n}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full", BAR_TONE[s])}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      {/* ───── Recent orders ───── */}
      <Panel
        id="recent"
        title="Recent orders"
        bodyClassName="p-0"
        action={
          <Link
            href="/admin/orders"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary"
          >
            All orders <ArrowRight className="size-4" aria-hidden />
          </Link>
        }
      >
        <OrdersTable orders={d.recentOrders} caption="Most recent orders" bare />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ───── Quick actions ───── */}
        <Panel id="quick-title" title="Quick actions">
          <ul className="grid grid-cols-2 gap-3">
            {[
              { href: "/admin/products/new", icon: Plus, label: "Add product" },
              { href: "/admin/coupons/new", icon: Tag, label: "New coupon" },
              { href: "/admin/inquiries", icon: MessageCircle, label: "Reply to inquiries" },
              { href: "/admin/orders?status=paid", icon: Truck, label: "Ship orders" },
            ].map((a) => (
              <li key={a.href}>
                <Link
                  href={a.href}
                  className="flex min-h-20 flex-col justify-between gap-2 rounded-xl border p-3 text-sm font-medium transition hover:border-primary/50 hover:bg-accent/40"
                >
                  <a.icon className="size-5 text-primary" aria-hidden />
                  {a.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <Package className="size-4" aria-hidden />
            {d.products.visible} of {d.products.total} products visible in the store
          </p>
        </Panel>

        {/* ───── Low stock ───── */}
        <Panel
          id="low-stock"
          title={
            <span className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-gold-text" aria-hidden />
              Low stock ({d.lowStock.length})
            </span>
          }
          description="Variants with 3 or fewer left"
          bodyClassName="p-0"
        >
          {d.lowStock.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={CheckCircle2}
                title="Stock looks healthy"
                text="Every variant has more than 3 in stock."
              />
            </div>
          ) : (
            <div className="max-h-80 overflow-auto">
              <table className={table.table}>
                <caption className="sr-only">Variants with 3 or fewer in stock</caption>
                <thead className={cn(table.thead, "sticky top-0 bg-card")}>
                  <tr>
                    <th scope="col" className={table.th}>
                      Product
                    </th>
                    <th scope="col" className={cn(table.th, "text-right")}>
                      Stock
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {d.lowStock.map((v) => (
                    <tr key={v.sku} className={table.row}>
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/products/${v.productId}`}
                          className="font-medium hover:text-primary"
                        >
                          {v.productName}
                        </Link>
                        {v.hidden && (
                          <span className="ml-1 text-xs text-muted-foreground">(hidden)</span>
                        )}
                        <span className="block text-xs text-muted-foreground">
                          {v.label || v.sku}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap tabular-nums",
                            v.stock === 0
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-900",
                          )}
                        >
                          {v.stock === 0 ? "Sold out" : `${v.stock} left`}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <IndianRupee className="size-3.5" aria-hidden />
        Sales count orders by the date their payment was received (IST).
      </p>
    </div>
  );
}
