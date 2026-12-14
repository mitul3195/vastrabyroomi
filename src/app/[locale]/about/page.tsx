import type { Metadata } from "next";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  BadgeCheck,
  FileText,
  HeartHandshake,
  MapPin,
  MessageCircle,
  PackageCheck,
  Repeat,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Truck,
} from "lucide-react";
import { setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo";
import { ContentHeader, CONTENT_UPDATED } from "@/components/content/blocks";
import { KeyFacts } from "@/components/common/key-facts";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { aboutContent, brandDescriptions, brandFacts, publish } from "@/content/brand";
import { Link } from "@/i18n/navigation";
import { categories, hasPhysicalAddress, isWhatsAppOrdering, siteConfig } from "@/config/site";

const wa = isWhatsAppOrdering();
import { formatINR } from "@/lib/format";
import { brandWhatsAppUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "About Vastra By RooMi",
  description:
    "Vastra By RooMi is an Indian ethnic wear and beauty brand: kurtis, kurta sets, short kurtas and cosmetics, with UPI payment and WhatsApp support.",
  alternates: alternatesFor("/about"),
};

const sectionTitle = "text-2xl font-semibold text-primary md:text-3xl";
const eyebrow = "text-xs font-medium tracking-[0.2em] text-gold-text uppercase";

function IconBadge({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const story = aboutContent.story.map(publish).filter((s): s is string => !!s);
  const sourcing = publish(aboutContent.sourcing);
  const quality = publish(aboutContent.quality);
  const p = siteConfig.policies;
  const { address } = siteConfig;
  const located = hasPhysicalAddress() ? `${address.city}, ${address.state}` : "India";

  const glance = [
    { icon: ShoppingBag, value: "4", label: "Collections" },
    { icon: Sparkles, value: "S–6XL", label: "Sizes (34–50″ bust)" },
    {
      icon: PackageCheck,
      value: `${p.dispatchDays.min}–${p.dispatchDays.max} days`,
      label: "Dispatch",
    },
    { icon: Truck, value: "Pan-India", label: "Delivery" },
  ];

  const promises: { icon: LucideIcon; title: string; text: string }[] = [
    {
      icon: FileText,
      title: "Honest product details",
      text: "Exact fabric, measurements, care steps and full ingredient lists on every product.",
    },
    {
      icon: ShieldCheck,
      title: "Safe UPI payment",
      text: wa
        ? "Pay by any UPI app once we confirm your order on WhatsApp. We never ask for card details, OTPs or PINs."
        : "Pay with any UPI app. We never ask for card details, OTPs or passwords.",
    },
    {
      icon: BadgeCheck,
      title: quality ? "Checked before packing" : "PDF receipt for every order",
      text:
        quality ??
        "Every paid order gets a downloadable receipt with your items and payment reference.",
    },
    {
      icon: Truck,
      title: "Quick dispatch",
      text: `Packed within ${p.dispatchDays.max} business days, delivered in ${p.deliveryDays.min}–${p.deliveryDays.max} days across India.`,
    },
    {
      icon: Repeat,
      title: "Easy size exchange",
      text: `Wrong size? Exchange unworn apparel within ${p.returnWindowDays} days of delivery.`,
    },
    {
      icon: HeartHandshake,
      title: "Real people to help",
      text: `Sizing, shade matching and order help on WhatsApp, ${siteConfig.contact.businessHours}.`,
    },
  ];

  const steps = [
    {
      icon: ShoppingBag,
      title: "Choose",
      text: "Pick your style, size or shade and add it to your cart.",
    },
    ...(wa
      ? [
          {
            icon: MessageCircle,
            title: "Send on WhatsApp",
            text: "Place your order, then send it to us on WhatsApp with one tap.",
          },
          {
            icon: Smartphone,
            title: "Pay by UPI",
            text: "We confirm stock and size, share our UPI details, and you pay from any UPI app.",
          },
        ]
      : [
          {
            icon: Smartphone,
            title: "Pay by UPI",
            text: "Pay the exact amount with Google Pay, PhonePe, Paytm or any UPI app.",
          },
          {
            icon: MessageCircle,
            title: "Confirm",
            text: "Get your order confirmation and receipt on WhatsApp.",
          },
        ]),
    {
      icon: PackageCheck,
      title: "Receive",
      text: "We pack, ship and share tracking until it reaches your door.",
    },
  ];

  const storyParas = story.length ? story : brandDescriptions.long.split("\n\n");

  return (
    <div>
      {/* Intro */}
      <section className="border-b bg-accent/40">
        <div className="container-page grid gap-10 py-10 md:py-14 lg:grid-cols-[1.4fr_1fr] lg:items-end">
          <div>
            <ContentHeader
              eyebrow={siteConfig.tagline}
              title={`About ${siteConfig.name}`}
              lede={brandDescriptions.short}
              crumbs={[
                { name: "Home", href: "/" },
                { name: "About", href: "/about" },
              ]}
              updated={CONTENT_UPDATED}
            />
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/shop">
                  Shop the collection <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <a href={brandWhatsAppUrl()} rel="noopener">
                  <WhatsAppIcon className="size-5" /> Chat with us
                </a>
              </Button>
            </div>
          </div>

          <div
            aria-label="At a glance"
            role="group"
            className="rounded-2xl border bg-background p-5 shadow-sm"
          >
            <p className={eyebrow}>At a glance</p>
            <ul className="mt-4 grid grid-cols-2 gap-4">
              {glance.map((g) => (
                <li key={g.label} className="flex items-center gap-3">
                  <IconBadge icon={g.icon} />
                  <span>
                    <span className="block font-heading text-lg leading-tight font-semibold">
                      {g.value}
                    </span>
                    <span className="block text-xs text-muted-foreground">{g.label}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex items-center gap-1.5 border-t pt-3 text-sm text-muted-foreground">
              <MapPin className="size-4 shrink-0 text-primary" aria-hidden /> Based in {located}
            </p>
          </div>
        </div>
      </section>

      <div className="container-page space-y-16 py-12 md:space-y-20 md:py-16">
        {/* Story */}
        <section aria-labelledby="story" className="grid gap-6 md:grid-cols-[1fr_2fr] md:gap-12">
          <div>
            <p className={eyebrow}>Who we are</p>
            <h2 id="story" className={`mt-2 ${sectionTitle}`}>
              Our story
            </h2>
          </div>
          <div className="max-w-prose space-y-4 text-base leading-relaxed text-muted-foreground md:text-lg">
            {storyParas.map((para) => (
              <p key={para.slice(0, 40)}>{para}</p>
            ))}
            {sourcing && (
              <p>
                <strong className="font-medium text-foreground">
                  Where our products come from:{" "}
                </strong>
                {sourcing}
              </p>
            )}
          </div>
        </section>

        {/* Collections */}
        <section aria-labelledby="offer">
          <p className={eyebrow}>Collections</p>
          <h2 id="offer" className={`mt-2 ${sectionTitle}`}>
            What we offer
          </h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/shop/${c.slug}`}
                  className="group flex h-full flex-col rounded-xl border bg-card p-5 transition-colors hover:border-primary"
                >
                  <span className="text-xs font-medium text-muted-foreground uppercase">
                    {c.slug === "cosmetics" ? "Beauty" : "Ethnic wear"}
                  </span>
                  <span className="mt-1 font-heading text-xl font-semibold text-foreground">
                    {c.name}
                  </span>
                  <span className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {c.shortDescription}
                  </span>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">
                    Shop {c.name.toLowerCase()}
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Promises */}
        <section aria-labelledby="promise">
          <p className={eyebrow}>Our promise</p>
          <h2 id="promise" className={`mt-2 ${sectionTitle}`}>
            Why shop with us
          </h2>
          <ul className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {promises.map((item) => (
              <li key={item.title} className="flex gap-4">
                <IconBadge icon={item.icon} />
                <div>
                  <h3 className="font-sans text-base font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-muted-foreground">
            Shipping is free on orders of {formatINR(p.freeShippingThresholdPaise)} and above. Full
            details:{" "}
            <Link href="/shipping-returns" className="text-primary underline">
              shipping &amp; returns
            </Link>
            .
          </p>
        </section>

        {/* How it works */}
        <section aria-labelledby="how" className="rounded-2xl bg-accent/40 p-6 md:p-10">
          <p className={eyebrow}>Simple ordering</p>
          <h2 id="how" className={`mt-2 ${sectionTitle}`}>
            How ordering works
          </h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-9 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                    {i + 1}
                  </span>
                  <h3 className="font-sans text-base font-semibold">{s.title}</h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
          <Link
            href="/how-to-order"
            className="mt-6 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Read the full ordering guide <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>

        {/* Facts (also the quotable source for answer engines) */}
        <KeyFacts title="Brand facts" facts={brandFacts} />

        {/* Closing CTA */}
        <section
          aria-labelledby="talk"
          className="flex flex-col items-start gap-5 rounded-2xl bg-primary p-6 text-primary-foreground md:flex-row md:items-center md:justify-between md:p-10"
        >
          <div>
            <h2 id="talk" className="text-2xl font-semibold md:text-3xl">
              Have a question?
            </h2>
            <p className="mt-2 max-w-xl text-primary-foreground/85">
              Need help with a size, a shade or an order? Our team replies on WhatsApp during{" "}
              {siteConfig.contact.businessHours}.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" variant="whatsapp">
              <a href={brandWhatsAppUrl()} rel="noopener">
                <WhatsAppIcon className="size-5" /> Chat on WhatsApp
              </a>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary"
            >
              <Link href="/contact">Contact us</Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
