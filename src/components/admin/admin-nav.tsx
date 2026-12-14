"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, LayoutDashboard, Package, ShoppingBag, Tag } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, badge: undefined },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag, badge: "orders" },
  { href: "/admin/inquiries", label: "Inquiries", icon: Inbox, badge: "inquiries" },
  { href: "/admin/products", label: "Products", icon: Package, badge: undefined },
  { href: "/admin/coupons", label: "Coupons", icon: Tag, badge: undefined },
] as const;

export type NavBadges = { orders: number; inquiries: number };

const isActive = (pathname: string, href: string) =>
  href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

/** Desktop sidebar links (on the maroon sidebar). */
export function SidebarNav({ badges }: { badges: NavBadges }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin">
      <ul className="space-y-1">
        {NAV.map((n) => {
          const active = isActive(pathname, n.href);
          const count = n.badge ? badges[n.badge] : 0;
          return (
            <li key={n.href}>
              <Link
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition",
                  active
                    ? "bg-primary-foreground text-primary shadow-sm"
                    : "text-primary-foreground/80 hover:bg-primary-foreground/10 hover:text-primary-foreground",
                )}
              >
                <n.icon className="size-5" aria-hidden />
                <span className="flex-1">{n.label}</span>
                {count > 0 && (
                  <span
                    className={cn(
                      "min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums",
                      active ? "bg-primary text-primary-foreground" : "bg-gold text-foreground",
                    )}
                  >
                    {count}
                    <span className="sr-only"> new</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Mobile: horizontally scrolling pill tabs under the top bar. */
export function MobileNav({ badges }: { badges: NavBadges }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="overflow-x-auto px-4 pb-3">
      <ul className="flex w-max gap-2">
        {NAV.map((n) => {
          const active = isActive(pathname, n.href);
          const count = n.badge ? badges[n.badge] : 0;
          return (
            <li key={n.href}>
              <Link
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-foreground",
                )}
              >
                <n.icon className="size-4" aria-hidden />
                {n.label}
                {count > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-xs font-semibold tabular-nums",
                      active ? "bg-primary-foreground/20" : "bg-gold/30",
                    )}
                  >
                    {count}
                    <span className="sr-only"> new</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
