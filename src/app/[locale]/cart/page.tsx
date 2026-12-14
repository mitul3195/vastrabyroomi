import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { CartView } from "@/components/cart/cart-view";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Your Cart",
  robots: { index: false, follow: true },
  alternates: { canonical: "/cart" },
};

export default async function CartPage({ params }: PageProps<"/[locale]/cart">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="container-page py-8 md:py-12">
      <h1 className="mb-6 text-3xl font-semibold text-primary md:text-4xl">Your cart</h1>
      <CartView freeShippingThresholdPaise={siteConfig.policies.freeShippingThresholdPaise} />
    </div>
  );
}
