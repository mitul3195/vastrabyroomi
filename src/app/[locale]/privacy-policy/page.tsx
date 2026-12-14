import type { Metadata } from "next";
import { alternatesFor } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import { ContentHeader, CONTENT_UPDATED, DataTable } from "@/components/content/blocks";
import { Link } from "@/i18n/navigation";
import { isPlaceholder, siteConfig } from "@/config/site";
import { brandWhatsAppUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Vastra By RooMi collects, uses and protects your personal data under India's Digital Personal Data Protection Act, 2023, and how to exercise your rights.",
  alternates: alternatesFor("/privacy-policy"),
};

/**
 * Plain-language privacy notice aligned with the basics of India's DPDP Act 2023 (notice, purpose,
 * consent/legitimate use, data principal rights, grievance redressal). Have it reviewed by a lawyer.
 */
export default async function PrivacyPage({ params }: PageProps<"/[locale]/privacy-policy">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const email = isPlaceholder(siteConfig.contact.email) ? null : siteConfig.contact.email;
  const s = "mt-3 leading-relaxed text-muted-foreground";
  const h = "mt-10 text-2xl font-semibold";

  return (
    <div className="container-page py-8 md:py-12">
      <ContentHeader
        title="Privacy policy"
        lede={`${siteConfig.name} collects only the information needed to deliver your order and support you. We never ask for card details or passwords, and we don't sell your data.`}
        crumbs={[
          { name: "Home", href: "/" },
          { name: "Privacy policy", href: "/privacy-policy" },
        ]}
        updated={CONTENT_UPDATED}
      />
      <article className="mt-8 max-w-3xl">
        <p className={s}>
          This notice explains how {siteConfig.name} (&ldquo;we&rdquo;, &ldquo;us&rdquo;) processes
          your personal data when you use {siteConfig.url.replace(/^https?:\/\//, "")}, in line with
          India&apos;s Digital Personal Data Protection Act, 2023 (DPDP Act). We are the &ldquo;Data
          Fiduciary&rdquo; for this data.
        </p>

        <h2 className={h}>What we collect and why</h2>
        <div className="mt-4">
          <DataTable
            caption="Personal data we collect and why"
            head={["Data", "When", "Why"]}
            rows={[
              [
                "Name, mobile number, delivery address, pincode, city, state, order notes",
                "At checkout",
                "To deliver your order and contact you about it",
              ],
              [
                "UPI transaction ID (UTR) and optional payment screenshot",
                "After you pay",
                "To verify your payment and prevent fraud",
              ],
              [
                "Items ordered and order history",
                "When you order",
                "To fulfil, support and account for your order",
              ],
              ["Name, mobile number and message", "Contact form", "To reply to your question"],
              [
                "A one-way hash of your IP address",
                "When you submit forms",
                "Abuse and spam prevention (rate limiting)",
              ],
              [
                "Analytics data (pages viewed, device type)",
                "Only if you accept analytics cookies",
                "To understand and improve the website",
              ],
            ]}
          />
        </div>
        <p className={s}>
          We do <strong>not</strong> collect card numbers, bank passwords, UPI PINs or government ID
          numbers. Never share your UPI PIN with anyone — including us.
        </p>

        <h2 className={h}>Legal basis</h2>
        <p className={s}>
          We process order and contact data because you give it to us voluntarily to buy from us or
          ask a question — a legitimate use under the DPDP Act — and analytics data only with your
          consent. You can withdraw consent for analytics at any time by clearing your cookie choice
          in your browser.
        </p>

        <h2 className={h}>Cookies and local storage</h2>
        <ul className="mt-3 list-disc space-y-2 pl-6 text-muted-foreground">
          <li>
            <strong>Cart</strong> (your browser&apos;s local storage) — remembers what&apos;s in
            your cart. Never sent to us until you check out.
          </li>
          <li>
            <strong>Order access</strong> (essential cookie) — lets you view the orders you placed
            or verified, for 30 days.
          </li>
          <li>
            <strong>Analytics</strong> (optional) — loaded only after you accept the cookie notice.
          </li>
        </ul>

        <h2 className={h}>Who we share data with</h2>
        <p className={s}>
          Only with service providers that help us run the shop, under confidentiality obligations:
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-6 text-muted-foreground">
          <li>
            Website hosting and database/storage providers (e.g. Vercel, Appwrite) that store data
            on our behalf.
          </li>
          <li>Courier partners — your name, phone and address, to deliver your parcel.</li>
          <li>
            WhatsApp (Meta) — when you choose to message us on WhatsApp, under WhatsApp&apos;s own
            privacy policy.
          </li>
          <li>
            Google Analytics — only if you consent; and Cloudflare Turnstile — to block bots on
            forms, if enabled.
          </li>
          <li>Authorities — when required by Indian law.</li>
        </ul>
        <p className={s}>We do not sell or rent your personal data.</p>

        <h2 className={h}>How long we keep it</h2>
        <p className={s}>
          Order, payment and receipt records are kept for as long as Indian tax and accounting laws
          require. Contact-form messages are kept for up to 12 months after they are resolved.
          Payment screenshots are deleted once no longer needed for verification or dispute
          handling. Rate-limit data expires within minutes.
        </p>

        <h2 className={h}>Your rights</h2>
        <p className={s}>Under the DPDP Act you can:</p>
        <ul className="mt-3 list-disc space-y-2 pl-6 text-muted-foreground">
          <li>ask for a summary of the personal data we hold about you and how it is used;</li>
          <li>ask us to correct, complete or update it;</li>
          <li>
            ask us to erase it where we no longer need it (records we must keep by law are
            retained);
          </li>
          <li>withdraw consent you gave (for example, analytics);</li>
          <li>
            nominate another person to exercise your rights in case of death or incapacity; and
          </li>
          <li>
            raise a grievance with us and, if unresolved, with the Data Protection Board of India.
          </li>
        </ul>

        <h2 className={h}>Security</h2>
        <p className={s}>
          Data is sent over HTTPS, stored with access restricted to our admin team, and payment
          screenshots and receipts are kept in private storage. Phone numbers used for order lookup
          are stored as salted hashes. No system is perfectly secure; if we learn of a breach
          affecting you, we will inform you and the Data Protection Board as required.
        </p>

        <h2 className={h}>Children</h2>
        <p className={s}>
          Our shop is meant for adults. We don&apos;t knowingly process personal data of anyone
          under 18 without verifiable consent from a parent or guardian.
        </p>

        <h2 className={h}>Contact and grievances</h2>
        <p className={s}>
          To exercise your rights or raise a concern, contact our grievance officer
          {email && (
            <>
              {" "}
              at{" "}
              <a href={`mailto:${email}`} className="text-primary underline">
                {email}
              </a>
            </>
          )}{" "}
          or message us on{" "}
          <a
            href={brandWhatsAppUrl("Hi, I have a privacy request.")}
            className="text-primary underline"
          >
            WhatsApp
          </a>
          . We aim to respond within 7 days. See also our{" "}
          <Link href="/terms" className="text-primary underline">
            terms
          </Link>
          .
        </p>

        <h2 className={h}>Changes</h2>
        <p className={s}>
          We may update this policy; the &ldquo;last updated&rdquo; date above shows the latest
          version.
        </p>
      </article>
    </div>
  );
}
