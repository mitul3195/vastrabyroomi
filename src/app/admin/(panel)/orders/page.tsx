import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from "lucide-react";
import { OrdersTable } from "@/components/admin/orders-table";
import { FilterTabs, PageHeader } from "@/components/admin/ui";
import { inputClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { isWhatsAppOrdering } from "@/config/site";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/schemas/order";
import { istStartOfDay } from "@/server/admin/dashboard";
import { requireAdmin } from "@/server/auth/admin";
import { getRepositories } from "@/server/repositories";
import { hashPhone } from "@/server/security/crypto";

export const metadata: Metadata = { title: "Orders" };

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const PAGE_SIZE = 25;

function istDate(value: string | undefined, endOfDay = false): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  const start = Date.UTC(y, m - 1, d) - IST_OFFSET_MS;
  return new Date(endOfDay ? start + 86_400_000 - 1 : start);
}

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const status = (ORDER_STATUSES as readonly string[]).includes(str("status"))
    ? (str("status") as OrderStatus)
    : undefined;
  const q = str("q");
  const page = Math.max(1, Number(str("page")) || 1);
  const digits = q.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  const isPhone = /^[6-9]\d{9}$/.test(digits) && !/^vbr/i.test(q);

  const repos = getRepositories();
  const [result, counts] = await Promise.all([
    repos.orders.list({
      status,
      from: istDate(str("from")),
      to: istDate(str("to"), true),
      orderIdPrefix: q && !isPhone ? q.toUpperCase() : undefined,
      phoneHash: isPhone ? hashPhone(digits) : undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    repos.orders.countByStatus(),
  ]);

  const qs = (p: number, over: Record<string, string | undefined> = {}) => {
    const u = new URLSearchParams();
    for (const k of ["status", "q", "from", "to"]) {
      const v = k in over ? over[k] : str(k);
      if (v) u.set(k, v);
    }
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return `/admin/orders${s ? `?${s}` : ""}`;
  };
  const todayIso = new Date(istStartOfDay(0).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
  const shownStatuses = ORDER_STATUSES.filter(
    (s) => !(isWhatsAppOrdering() && s === "payment_submitted" && counts[s] === 0),
  );
  const totalAll = ORDER_STATUSES.reduce((sum, s) => sum + counts[s], 0);
  const hasExtraFilters = Boolean(q || str("from") || str("to"));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sales"
        title="Orders"
        description={
          isWhatsAppOrdering()
            ? "New orders arrive here when customers place them. Confirm on WhatsApp, then mark them paid, packed and shipped."
            : "Verify UPI payments, then pack and ship paid orders."
        }
      />

      <FilterTabs
        label="Order status"
        tabs={[
          { href: qs(1, { status: undefined }), label: "All", count: totalAll, active: !status },
          ...shownStatuses.map((s) => ({
            href: qs(1, { status: s }),
            label: ORDER_STATUS_LABELS[s],
            count: counts[s],
            active: status === s,
          })),
        ]}
      />

      <form
        method="get"
        role="search"
        className="grid grid-cols-2 gap-3 rounded-2xl border bg-card p-4 shadow-sm lg:grid-cols-[1.6fr_1fr_1fr_auto]"
      >
        {status && <input type="hidden" name="status" value={status} />}
        <div className="col-span-2 flex flex-col gap-1 lg:col-span-1">
          <label htmlFor="o-q" className="text-xs font-medium text-muted-foreground">
            Order ID or phone
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <input
              id="o-q"
              name="q"
              defaultValue={q}
              placeholder="VBR-2026… or 98765…"
              className={`${inputClass} h-11 pl-9`}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="o-from" className="text-xs font-medium text-muted-foreground">
            From
          </label>
          <input
            id="o-from"
            name="from"
            type="date"
            max={todayIso}
            defaultValue={str("from")}
            className={`${inputClass} h-11 min-w-0 text-sm`}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="o-to" className="text-xs font-medium text-muted-foreground">
            To
          </label>
          <input
            id="o-to"
            name="to"
            type="date"
            max={todayIso}
            defaultValue={str("to")}
            className={`${inputClass} h-11 min-w-0 text-sm`}
          />
        </div>
        <div className="col-span-2 flex items-end gap-2 lg:col-span-1">
          <Button type="submit" className="h-11">
            <SlidersHorizontal className="size-4" aria-hidden /> Filter
          </Button>
          {hasExtraFilters && (
            <Button asChild variant="ghost" className="h-11">
              <Link href={qs(1, { q: undefined, from: undefined, to: undefined })}>Clear</Link>
            </Button>
          )}
        </div>
      </form>

      <p className="text-sm text-muted-foreground" role="status">
        Showing <strong className="text-foreground">{result.items.length}</strong> of {result.total}{" "}
        {result.total === 1 ? "order" : "orders"}
        {status && ` · ${ORDER_STATUS_LABELS[status]}`}
        {result.totalPages > 1 && ` · page ${result.page} of ${result.totalPages}`}
      </p>
      <OrdersTable orders={result.items} caption="Orders matching the filters" />

      {result.totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-2">
          {result.page > 1 ? (
            <Button asChild variant="outline" size="sm">
              <Link href={qs(result.page - 1)}>
                <ChevronLeft className="size-4" aria-hidden /> Previous
              </Link>
            </Button>
          ) : (
            <span />
          )}
          {result.page < result.totalPages && (
            <Button asChild variant="outline" size="sm">
              <Link href={qs(result.page + 1)}>
                Next <ChevronRight className="size-4" aria-hidden />
              </Link>
            </Button>
          )}
        </nav>
      )}
    </div>
  );
}
