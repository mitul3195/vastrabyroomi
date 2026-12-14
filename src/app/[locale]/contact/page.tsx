import type { Metadata } from "next";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  CreditCard,
  HelpCircle,
  Mail,
  MapPin,
  Package,
  Palette,
  Ruler,
  RotateCcw,
  Truck,
  Users,
} from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo";
import { ContactForm } from "@/components/contact/contact-form";
import { ContentHeader } from "@/components/content/blocks";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { hasPhysicalAddress, isPlaceholder, siteConfig } from "@/config/site";
import { brandWhatsAppUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Contact Us – WhatsApp & Email",
  description:
    "Chat with Vastra By RooMi on WhatsApp for orders, sizing, returns and wholesale. Send a message, see our business hours, email and address.",
  alternates: alternatesFor("/contact"),
};

const brand = siteConfig.name;

const QUICK_TOPICS: { icon: LucideIcon; label: string; hint: string; text: string }[] = [
  {
    icon: Package,
    label: "Track my order",
    hint: "Keep your Order ID ready",
    text: `Hi ${brand}, I'd like to track my order. My Order ID is: `,
  },
  {
    icon: Ruler,
    label: "Help with size",
    hint: "Share your bust measurement",
    text: `Hi ${brand}, I need help choosing my size. My bust measurement is: `,
  },
  {
    icon: Palette,
    label: "Shade matching",
    hint: "For lipstick, kajal or foundation",
    text: `Hi ${brand}, I need help choosing a shade. My skin tone is: `,
  },
  {
    icon: RotateCcw,
    label: "Return / exchange",
    hint: `Within ${siteConfig.policies.returnWindowDays} days of delivery`,
    text: `Hi ${brand}, I'd like to request an exchange. My Order ID is: `,
  },
  {
    icon: Users,
    label: "Bulk / wholesale",
    hint: "Ask about larger quantities",
    text: `Hi ${brand}, I'm interested in a bulk / wholesale order.`,
  },
];

const SELF_HELP: { href: string; icon: LucideIcon; label: string }[] = [
  { href: "/track-order", icon: Package, label: "Track your order" },
  { href: "/size-guide", icon: Ruler, label: "Size guide" },
  { href: "/how-to-pay-with-upi", icon: CreditCard, label: "How to pay with UPI" },
  { href: "/shipping-returns", icon: Truck, label: "Shipping & returns" },
  { href: "/faq", icon: HelpCircle, label: "FAQs" },
];

/** "919109311483" → "+91 91093 11483". */
function displayPhone(digits: string): string {
  return /^91\d{10}$/.test(digits) ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : `+${digits}`;
}

function MethodCard({
  icon: Icon,
  iconClass = "bg-secondary text-primary",
  title,
  children,
}: {
  icon: LucideIcon | typeof WhatsAppIcon;
  iconClass?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full flex-col rounded-2xl border bg-card p-5 md:p-6">
      <span
        className={`inline-flex size-11 items-center justify-center rounded-full ${iconClass}`}
        aria-hidden
      >
        <Icon className="size-5" />
      </span>
      <h2 className="mt-4 font-sans text-base font-semibold">{title}</h2>
      <div className="mt-1 flex flex-1 flex-col text-sm text-muted-foreground">{children}</div>
    </div>
  );
}

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { contact, address, social } = siteConfig;
  const showAddress = hasPhysicalAddress();
  const hasWhatsApp = !isPlaceholder(contact.whatsappNumber);
  const hasEmail = !isPlaceholder(contact.email);
  const fullAddress = `${address.street}, ${address.city}, ${address.state} ${address.postalCode}, India`;
  // Your own Google Maps pin (NEXT_PUBLIC_MAP_URL); otherwise a Maps search for the address.
  const mapsUrl =
    address.mapUrl ??
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`;

  return (
    <div>
      <section className="border-b bg-accent/40">
        <div className="container-page py-10 md:py-14">
          <ContentHeader
            eyebrow="We're here to help"
            title="Contact Us"
            lede="Questions about an order, a size, a shade or a bulk order? Message us on WhatsApp for the fastest reply, or send us a note below."
            crumbs={[
              { name: "Home", href: "/" },
              { name: "Contact", href: "/contact" },
            ]}
          />
        </div>
      </section>

      <div className="container-page space-y-12 py-10 md:space-y-16 md:py-14">
        {/* Ways to reach us */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {hasWhatsApp && (
            <MethodCard
              icon={WhatsAppIcon}
              iconClass="bg-whatsapp/15 text-whatsapp"
              title="WhatsApp (fastest)"
            >
              <p>
                <a
                  href={brandWhatsAppUrl()}
                  rel="noopener"
                  className="text-base font-medium text-foreground hover:text-primary"
                  data-track="contact_whatsapp_click"
                  data-track-params={JSON.stringify({ location: "contact_card_number" })}
                >
                  {displayPhone(contact.whatsappNumber)}
                </a>
              </p>
              <p className="mt-1">The quickest way to reach us during business hours.</p>
              <div className="mt-auto pt-4">
                <Button asChild variant="whatsapp" className="w-full">
                  <a
                    href={brandWhatsAppUrl(`Hi ${brand}, I have an inquiry.`)}
                    rel="noopener"
                    data-track="contact_whatsapp_click"
                    data-track-params={JSON.stringify({ location: "contact_primary" })}
                  >
                    <WhatsAppIcon className="size-5" /> Chat now
                  </a>
                </Button>
              </div>
            </MethodCard>
          )}

          <MethodCard icon={Clock} title="Business hours">
            <p className="text-base font-medium text-foreground">{contact.businessHours}</p>
            <p className="mt-1">Indian Standard Time (IST)</p>
            {hasEmail && (
              <p className="mt-auto flex items-center gap-2 pt-4">
                <Mail className="size-4 shrink-0 text-primary" aria-hidden />
                <a href={`mailto:${contact.email}`} className="text-primary underline">
                  {contact.email}
                </a>
              </p>
            )}
          </MethodCard>

          {showAddress && (
            <MethodCard icon={MapPin} title="Our address">
              <address className="text-base text-foreground not-italic">
                {address.street}
                <br />
                {address.city}, {address.state} {address.postalCode}
                <br />
                India
              </address>
              <div className="mt-auto pt-4">
                <Button asChild variant="outline" className="w-full">
                  <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                    Get directions <ArrowUpRight className="size-4" aria-hidden />
                    <span className="sr-only"> (opens Google Maps in a new tab)</span>
                  </a>
                </Button>
              </div>
            </MethodCard>
          )}
        </div>

        {/* Message form + quick help */}
        <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-10">
          <section
            aria-labelledby="form-title"
            className="rounded-2xl border bg-card p-5 shadow-sm md:p-8"
          >
            <h2 id="form-title" className="text-2xl font-semibold text-primary">
              Send us a message
            </h2>
            <p className="mt-1 mb-6 text-sm text-muted-foreground">
              Fill in the form and we&apos;ll reply on WhatsApp to the number you give.
            </p>
            <ContactForm />
          </section>

          <aside aria-label="Quick help" className="space-y-8">
            <section aria-labelledby="quick-title">
              <h2 id="quick-title" className="text-xl font-semibold">
                Quick help on WhatsApp
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Tap a topic — WhatsApp opens with your message ready to send.
              </p>
              <ul className="mt-4 space-y-2">
                {QUICK_TOPICS.map((t) => (
                  <li key={t.label}>
                    <a
                      href={brandWhatsAppUrl(t.text)}
                      rel="noopener"
                      data-track="contact_whatsapp_click"
                      data-track-params={JSON.stringify({
                        location: "quick_topic",
                        topic: t.label,
                      })}
                      className="group flex min-h-14 items-center gap-3 rounded-xl border bg-background px-4 py-2 transition-colors hover:border-whatsapp"
                    >
                      <t.icon className="size-5 shrink-0 text-whatsapp" aria-hidden />
                      <span className="flex-1">
                        <span className="block text-sm font-medium">{t.label}</span>
                        <span className="block text-xs text-muted-foreground">{t.hint}</span>
                      </span>
                      <ArrowRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="self-title" className="rounded-2xl bg-accent/50 p-5">
              <h2 id="self-title" className="font-sans text-base font-semibold">
                Find answers yourself
              </h2>
              <ul className="mt-3 grid gap-1">
                {SELF_HELP.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm hover:bg-background hover:text-primary"
                    >
                      <l.icon className="size-4 shrink-0 text-primary" aria-hidden />
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
              {!isPlaceholder(social.instagram) && (
                <p className="mt-3 border-t pt-3 text-sm">
                  <a
                    href={social.instagram}
                    target="_blank"
                    rel="me noopener"
                    className="text-primary underline"
                  >
                    Follow us on Instagram
                  </a>
                </p>
              )}
            </section>
          </aside>
        </div>

        {showAddress && address.mapEmbedUrl && (
          <iframe
            title={`Map showing ${brand}`}
            src={address.mapEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="aspect-[16/7] w-full rounded-2xl border"
          />
        )}
      </div>
    </div>
  );
}
