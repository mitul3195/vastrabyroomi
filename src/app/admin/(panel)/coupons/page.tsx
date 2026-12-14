import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, CheckCircle2, ChevronRight, Plus, Tag, TicketPercent } from "lucide-react";
import { Chip, EmptyState, PageHeader, table } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { formatDate, formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/server/auth/admin";
import { getRepositories } from "@/server/repositories";

export const metadata: Metadata = { title: "Coupons" };

type CouponStatus = "Active" | "Inactive" | "Expired" | "Used up";
const STATUS_TONE: Record<CouponStatus, string> = {
  Active: "bg-emerald-100 text-emerald-900",
  Inactive: "bg-secondary text-muted-foreground",
  Expired: "bg-red-100 text-red-800",
  "Used up": "bg-amber-100 text-amber-900",
};
const DOT: Record<CouponStatus, string> = {
  Active: "bg-emerald-600",
  Inactive: "bg-muted-foreground",
  Expired: "bg-red-600",
  "Used up": "bg-amber-600",
};

export default async function AdminCouponsPage({ searchParams }: PageProps<"/admin/coupons">) {
  await requireAdmin();
  const sp = await searchParams;
  const coupons = (await getRepositories().coupons.list()).sort((a, b) =>
    a.code.localeCompare(b.code),
  );
  const now = new Date().toISOString();
  const rows = coupons.map((c) => {
    const expired = c.expiresAt !== undefined && c.expiresAt <= now;
    const exhausted = c.usageLimit !== undefined && c.usedCount >= c.usageLimit;
    const status: CouponStatus = !c.isActive
      ? "Inactive"
      : expired
        ? "Expired"
        : exhausted
          ? "Used up"
          : "Active";
    return { c, status };
  });
  const active = rows.filter((r) => r.status === "Active").length;
  const totalUses = coupons.reduce((s, c) => s + c.usedCount, 0);

  const newButton = (
    <Button asChild>
      <Link href="/admin/coupons/new">
        <Plus className="size-4" aria-hidden /> New coupon
      </Link>
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Marketing"
        title="Coupons"
        description="Discount codes customers enter at checkout — percentage or flat amount, with optional minimum order, expiry and usage limit."
        actions={newButton}
      />

      <div className="flex flex-wrap gap-2" aria-label="Coupon summary">
        <Chip tone="neutral">
          <Tag className="size-3.5" aria-hidden /> {coupons.length} coupons
        </Chip>
        <Chip tone="green">
          <CheckCircle2 className="size-3.5" aria-hidden /> {active} active
        </Chip>
        <Chip tone="gold">
          <TicketPercent className="size-3.5" aria-hidden /> Used {totalUses}{" "}
          {totalUses === 1 ? "time" : "times"}
        </Chip>
      </div>

      {(sp.saved === "1" || sp.deleted === "1") && (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-900"
        >
          {sp.saved === "1" ? "Coupon saved." : "Coupon deleted."}
        </p>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon={TicketPercent}
          title="No coupons yet"
          text="Create a welcome or festive discount code to share with customers."
          action={newButton}
        />
      ) : (
        <div className={table.wrap}>
          <table className={table.table}>
            <caption className="sr-only">Coupons</caption>
            <thead className={table.thead}>
              <tr>
                <th scope="col" className={table.th}>
                  Code
                </th>
                <th scope="col" className={table.th}>
                  Discount
                </th>
                <th scope="col" className={cn(table.th, "hidden md:table-cell")}>
                  Min order
                </th>
                <th scope="col" className={cn(table.th, "hidden md:table-cell")}>
                  Expires
                </th>
                <th scope="col" className={table.th}>
                  Used
                </th>
                <th scope="col" className={table.th}>
                  Status
                </th>
                <th scope="col" className="w-8">
                  <span className="sr-only">Edit</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map(({ c, status }) => {
                const usedPct =
                  c.usageLimit !== undefined && c.usageLimit > 0
                    ? Math.min(100, Math.round((c.usedCount / c.usageLimit) * 100))
                    : null;
                return (
                  <tr key={c.id} className={cn(table.row, "group")}>
                    <th scope="row" className={cn(table.td, "text-left font-normal")}>
                      <Link
                        href={`/admin/coupons/${c.id}`}
                        className="inline-flex items-center rounded-lg border border-dashed border-primary/50 bg-primary/5 px-2.5 py-1 font-mono text-sm font-semibold tracking-wide text-primary hover:bg-primary/10"
                      >
                        {c.code}
                      </Link>
                      {c.description && (
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {c.description}
                        </span>
                      )}
                    </th>
                    <td className={table.td}>
                      <span className="text-base font-semibold">
                        {c.type === "percent" ? `${c.value}% off` : `${formatINR(c.value)} off`}
                      </span>
                      {c.maxDiscountPaise !== undefined && (
                        <span className="block text-xs text-muted-foreground">
                          up to {formatINR(c.maxDiscountPaise)}
                        </span>
                      )}
                    </td>
                    <td className={cn(table.td, "hidden md:table-cell")}>
                      {c.minOrderPaise ? formatINR(c.minOrderPaise) : "—"}
                    </td>
                    <td className={cn(table.td, "hidden md:table-cell")}>
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <CalendarClock className="size-3.5" aria-hidden />
                        {c.expiresAt ? formatDate(c.expiresAt) : "Never"}
                      </span>
                    </td>
                    <td className={cn(table.td, "min-w-28")}>
                      <span className="tabular-nums">
                        {c.usedCount}
                        {c.usageLimit !== undefined && (
                          <span className="text-muted-foreground"> / {c.usageLimit}</span>
                        )}
                      </span>
                      {usedPct !== null && (
                        <span
                          aria-hidden
                          className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"
                        >
                          <span
                            className={cn(
                              "block h-full rounded-full",
                              usedPct >= 100 ? "bg-amber-500" : "bg-primary/70",
                            )}
                            style={{ width: `${usedPct}%` }}
                          />
                        </span>
                      )}
                    </td>
                    <td className={table.td}>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
                          STATUS_TONE[status],
                        )}
                      >
                        <span aria-hidden className={cn("size-1.5 rounded-full", DOT[status])} />
                        {status}
                      </span>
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
      )}
    </div>
  );
}
