import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { footerNav } from "@/config/navigation";
import { hasPhysicalAddress, isPlaceholder, siteConfig } from "@/config/site";
import { brandWhatsAppUrl } from "@/lib/whatsapp";
import { LogoBadge } from "./logo";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const { address, contact, social, legal } = siteConfig;
  const year = new Date().getFullYear();

  const columns = [
    { title: t("shop"), links: footerNav.shop },
    { title: t("help"), links: footerNav.help },
    { title: t("company"), links: footerNav.company },
  ];

  const socials = [
    { label: "Instagram", href: social.instagram },
    { label: "Facebook", href: social.facebook },
  ].filter((s) => !isPlaceholder(s.href));

  return (
    <footer className="mt-16 border-t bg-secondary/60">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        {/* NAP block: must match schema.org Organization/Store data exactly. */}
        <div>
          <LogoBadge size={96} className="mb-3 size-24" />
          <p className="font-heading text-xl font-semibold text-primary">{siteConfig.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">{siteConfig.tagline}</p>
          <address className="mt-4 space-y-1 text-sm not-italic">
            {hasPhysicalAddress() && (
              <p>
                {address.street}, {address.city}, {address.state} {address.postalCode}
              </p>
            )}
            {!isPlaceholder(contact.email) && (
              <p>
                <a href={`mailto:${contact.email}`} className="underline-offset-4 hover:underline">
                  {contact.email}
                </a>
              </p>
            )}
            <p>
              <a href={brandWhatsAppUrl()} className="underline-offset-4 hover:underline">
                WhatsApp
                {!isPlaceholder(contact.whatsappNumber) && `: +${contact.whatsappNumber}`}
              </a>
            </p>
            <p>
              <span className="font-medium">{t("hours")}:</span> {contact.businessHours}
            </p>
          </address>
          {socials.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium">{t("followUs")}</p>
              <ul className="mt-1 flex gap-4 text-sm">
                {socials.map((s) => (
                  <li key={s.label}>
                    <a href={s.href} rel="me noopener" target="_blank" className="hover:underline">
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="font-sans text-sm font-semibold tracking-wider uppercase">
              {col.title}
            </h2>
            <ul className="mt-3 space-y-1 text-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="inline-flex min-h-9 items-center hover:text-primary hover:underline"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t">
        <div className="container-page flex flex-col gap-1 py-4 text-xs text-muted-foreground md:flex-row md:justify-between">
          <p>
            © {year} {siteConfig.name}. {t("rights")}
          </p>
          {legal.gstNumber && (
            <p>
              {t("gst")}: {legal.gstNumber}
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
