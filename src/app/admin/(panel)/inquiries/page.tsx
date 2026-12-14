import type { Metadata } from "next";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Inbox,
  Phone,
  RotateCcw,
} from "lucide-react";
import { Avatar, EmptyState, FilterTabs, PageHeader } from "@/components/admin/ui";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import { INQUIRY_TYPE_LABELS } from "@/lib/schemas/misc";
import { buildWaMeUrl } from "@/lib/whatsapp";
import { formatIst } from "@/lib/whatsapp-message";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/server/auth/admin";
import { getRepositories } from "@/server/repositories";
import { resolveInquiryAction } from "../../actions";

export const metadata: Metadata = { title: "Inquiries" };

const TABS = [
  { value: "open", label: "Open" },
  { value: "resolved", label: "Resolved" },
  { value: "all", label: "All" },
] as const;

export default async function AdminInquiriesPage({ searchParams }: PageProps<"/admin/inquiries">) {
  await requireAdmin();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.value === sp.status)?.value ?? "open";
  const page = Math.max(1, Number(sp.page) || 1);
  const repos = getRepositories();
  const [result, openCount, resolvedCount] = await Promise.all([
    repos.inquiries.list({ status: tab === "all" ? undefined : tab, page, pageSize: 25 }),
    repos.inquiries.list({ status: "open", pageSize: 1 }).then((r) => r.total),
    repos.inquiries.list({ status: "resolved", pageSize: 1 }).then((r) => r.total),
  ]);
  const counts = { open: openCount, resolved: resolvedCount, all: openCount + resolvedCount };
  const pageHref = (p: number) => `/admin/inquiries?status=${tab}${p > 1 ? `&page=${p}` : ""}`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Customers"
        title="Inquiries"
        description="Messages from the website's contact form. Reply on WhatsApp, then mark them resolved."
      />

      <FilterTabs
        label="Inquiry status"
        tabs={TABS.map((t) => ({
          href: `/admin/inquiries?status=${t.value}`,
          label: t.label,
          count: counts[t.value],
          active: t.value === tab,
        }))}
      />

      {result.items.length === 0 ? (
        <EmptyState
          icon={tab === "open" ? CheckCircle2 : Inbox}
          title={
            tab === "open"
              ? "No open inquiries — all caught up!"
              : `No ${tab === "all" ? "" : tab} inquiries`
          }
          text="Contact-form messages from your website appear here."
        />
      ) : (
        <ul className="grid gap-4 xl:grid-cols-2">
          {result.items.map((i) => {
            const resolved = i.status === "resolved";
            return (
              <li
                key={i.id}
                className={cn(
                  "flex flex-col rounded-2xl border bg-card shadow-sm",
                  !resolved && "border-l-4 border-l-gold",
                )}
              >
                <div className="flex items-start gap-3 p-5 pb-0">
                  <Avatar name={i.name} className="size-11 text-sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{i.name}</p>
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium">
                        {INQUIRY_TYPE_LABELS[i.type]}
                      </span>
                      {resolved && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-900">
                          <CheckCircle2 className="size-3" aria-hidden /> Resolved
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <a
                        href={`tel:+91${i.phone}`}
                        className="inline-flex items-center gap-1 hover:text-primary"
                      >
                        <Phone className="size-3" aria-hidden /> +91 {i.phone}
                      </a>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" aria-hidden /> {formatIst(new Date(i.createdAt))}
                      </span>
                      {resolved && i.resolvedAt && (
                        <span>Resolved {formatIst(new Date(i.resolvedAt))}</span>
                      )}
                    </p>
                  </div>
                </div>

                <blockquote className="mx-5 mt-4 flex-1 rounded-xl bg-accent/50 p-4 text-sm leading-relaxed whitespace-pre-wrap">
                  {i.message}
                </blockquote>

                <div className="flex flex-wrap justify-end gap-2 p-5">
                  <form action={resolveInquiryAction}>
                    <input type="hidden" name="id" value={i.id} />
                    {resolved && <input type="hidden" name="reopen" value="1" />}
                    <Button type="submit" variant="outline" size="sm">
                      {resolved ? (
                        <>
                          <RotateCcw className="size-4" aria-hidden /> Reopen
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="size-4" aria-hidden /> Mark resolved
                        </>
                      )}
                    </Button>
                  </form>
                  <Button asChild variant="whatsapp" size="sm">
                    <a
                      href={buildWaMeUrl(
                        `91${i.phone}`,
                        `Hi ${i.name}, this is ${siteConfig.name} replying to your message.`,
                      )}
                      target="_blank"
                      rel="noopener"
                    >
                      <WhatsAppIcon className="size-4" /> Reply on WhatsApp
                    </a>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {result.totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-2">
          {result.page > 1 ? (
            <Button asChild variant="outline" size="sm">
              <Link href={pageHref(result.page - 1)}>
                <ChevronLeft className="size-4" aria-hidden /> Previous
              </Link>
            </Button>
          ) : (
            <span />
          )}
          {result.page < result.totalPages && (
            <Button asChild variant="outline" size="sm">
              <Link href={pageHref(result.page + 1)}>
                Next <ChevronRight className="size-4" aria-hidden />
              </Link>
            </Button>
          )}
        </nav>
      )}
    </div>
  );
}
