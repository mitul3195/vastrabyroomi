import Image from "next/image";
import Link from "next/link";
import { ExternalLink, LogOut } from "lucide-react";
import { MobileNav, SidebarNav, type NavBadges } from "@/components/admin/admin-nav";
import { Avatar } from "@/components/admin/ui";
import { isWhatsAppOrdering, siteConfig } from "@/config/site";
import { requireAdmin } from "@/server/auth/admin";
import { getRepositories } from "@/server/repositories";
import { logoutAction } from "../actions";

export const dynamic = "force-dynamic";

/** Counts for the sidebar badges (new orders to handle, open inquiries). Never blocks the page. */
async function navBadges(): Promise<NavBadges> {
  try {
    const repos = getRepositories();
    const [counts, inquiries] = await Promise.all([
      repos.orders.countByStatus(),
      repos.inquiries.list({ status: "open", pageSize: 1 }),
    ]);
    return {
      orders: isWhatsAppOrdering()
        ? counts.pending_payment + counts.payment_submitted
        : counts.payment_submitted,
      inquiries: inquiries.total,
    };
  } catch {
    return { orders: 0, inquiries: 0 };
  }
}

function SignOut({ className }: { className: string }) {
  return (
    <form action={logoutAction}>
      <button type="submit" className={className}>
        <LogOut className="size-4" aria-hidden />
        Sign out
      </button>
    </form>
  );
}

/** Every page below is server-gated: requireAdmin() validates the session + admins team. */
export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const badges = await navBadges();

  return (
    <div className="min-h-dvh bg-secondary/30 lg:grid lg:grid-cols-[16.5rem_1fr]">
      <a
        href="#admin-main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      {/* ───── Desktop sidebar ───── */}
      <aside className="sticky top-0 hidden h-dvh flex-col bg-gradient-to-b from-primary to-primary-hover text-primary-foreground lg:flex">
        <Link href="/admin" className="flex items-center gap-3 px-5 pt-6 pb-8">
          <span className="relative size-11 overflow-hidden rounded-full bg-background ring-2 ring-gold/60">
            <Image src="/logo.png" alt="" fill sizes="44px" className="object-cover" />
          </span>
          <span>
            <span className="block font-heading text-lg leading-tight font-semibold">
              {siteConfig.name}
            </span>
            <span className="block text-[0.65rem] tracking-[0.2em] text-primary-foreground/70 uppercase">
              Store admin
            </span>
          </span>
        </Link>
        <div className="flex-1 overflow-y-auto px-3">
          <p className="px-3 pb-2 text-[0.65rem] font-semibold tracking-[0.2em] text-primary-foreground/50 uppercase">
            Manage
          </p>
          <SidebarNav badges={badges} />
        </div>
        <div className="space-y-1 border-t border-primary-foreground/10 p-3">
          <a
            href="/"
            target="_blank"
            rel="noopener"
            className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm text-primary-foreground/80 hover:bg-primary-foreground/10 hover:text-primary-foreground"
          >
            <ExternalLink className="size-4" aria-hidden />
            View store
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
          <div className="flex items-center gap-3 rounded-xl bg-primary-foreground/10 p-3">
            <Avatar
              name={admin.name || admin.email}
              className="bg-primary-foreground text-primary"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{admin.name || "Admin"}</p>
              <p className="truncate text-xs text-primary-foreground/70">{admin.email}</p>
            </div>
          </div>
          <SignOut className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-primary-foreground/80 hover:bg-primary-foreground/10 hover:text-primary-foreground" />
        </div>
      </aside>

      <div className="min-w-0">
        {/* ───── Mobile / tablet top bar ───── */}
        <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <Link href="/admin" className="flex items-center gap-2.5">
              <span className="relative size-9 overflow-hidden rounded-full ring-2 ring-gold/50">
                <Image src="/logo.png" alt="" fill sizes="36px" className="object-cover" />
              </span>
              <span className="font-heading text-base font-semibold text-primary">RooMi Admin</span>
            </Link>
            <div className="flex items-center gap-1">
              <a
                href="/"
                target="_blank"
                rel="noopener"
                aria-label="View store (opens in a new tab)"
                className="inline-flex size-11 items-center justify-center rounded-full hover:bg-secondary"
              >
                <ExternalLink className="size-5" aria-hidden />
              </a>
              <SignOut className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm hover:bg-secondary" />
            </div>
          </div>
          <MobileNav badges={badges} />
        </header>

        <main id="admin-main" className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
