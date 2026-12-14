import "server-only";
import { LOW_STOCK_THRESHOLD } from "@/lib/schemas/product";
import type { Order, OrderStatus } from "@/lib/schemas/order";
import { getRepositories } from "../repositories";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const PAID: OrderStatus[] = ["paid", "packed", "shipped", "delivered"];

/** Midnight IST (as a UTC Date) `daysAgo` days before today. */
export function istStartOfDay(daysAgo = 0, now = new Date()): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  return new Date(
    Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - daysAgo) - IST_OFFSET_MS,
  );
}

function revenue(orders: Order[], since: Date): number {
  return orders
    .filter((o) => PAID.includes(o.status) && o.paidAt && o.paidAt >= since.toISOString())
    .reduce((sum, o) => sum + o.totalPaise, 0);
}

export async function getDashboard(now = new Date()) {
  const repos = getRepositories();
  const today = istStartOfDay(0, now);
  const d7 = istStartOfDay(6, now);
  const d30 = istStartOfDay(29, now);

  // Small shop: the last 60 days of orders fit comfortably in one page.
  const [recent, allCounts, products] = await Promise.all([
    repos.orders.list({ from: istStartOfDay(59, now), pageSize: 1000 }),
    repos.orders.countByStatus(),
    repos.products.listAll({ includeHidden: true }),
  ]);
  const orders = recent.items;

  const lowStock = products
    .flatMap((p) =>
      p.variants
        .filter((v) => v.stock <= LOW_STOCK_THRESHOLD)
        .map((v) => ({
          productId: p.id,
          productName: p.name,
          sku: v.sku,
          label: [
            v.size,
            p.colors.find((c) => c.slug === v.color)?.name,
            p.shades.find((s) => s.slug === v.shade)?.name,
          ]
            .filter(Boolean)
            .join(" · "),
          stock: v.stock,
          hidden: !p.isVisible,
        })),
    )
    .sort((a, b) => a.stock - b.stock);

  // Paid revenue per IST day for the last 14 days (oldest first) — dashboard chart.
  const dailyRevenue = Array.from({ length: 14 }, (_, i) => {
    const start = istStartOfDay(13 - i, now);
    const end = new Date(start.getTime() + 86_400_000);
    const paise = orders
      .filter(
        (o) =>
          PAID.includes(o.status) &&
          o.paidAt &&
          o.paidAt >= start.toISOString() &&
          o.paidAt < end.toISOString(),
      )
      .reduce((sum, o) => sum + o.totalPaise, 0);
    return { date: new Date(start.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10), paise };
  });

  const openInquiries = await repos.inquiries
    .list({ status: "open", pageSize: 1 })
    .then((r) => r.total)
    .catch(() => 0);

  return {
    dailyRevenue,
    statusCounts: allCounts,
    openInquiries,
    products: {
      total: products.length,
      visible: products.filter((p) => p.isVisible).length,
    },
    ordersToday: orders.filter((o) => o.createdAt >= today.toISOString()).length,
    pendingVerification: allCounts.payment_submitted,
    awaitingPayment: allCounts.pending_payment,
    toShip: allCounts.paid + allCounts.packed,
    revenue: { today: revenue(orders, today), d7: revenue(orders, d7), d30: revenue(orders, d30) },
    lowStock,
    recentOrders: orders.slice(0, 8),
  };
}
