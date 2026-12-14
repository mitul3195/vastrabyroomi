import type { Metadata, Viewport } from "next";
import { playfair, poppins } from "../fonts";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "Admin · Vastra By RooMi", template: "%s · Admin · Vastra By RooMi" },
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = { themeColor: "#7a1e34", width: "device-width", initialScale: 1 };

/** Separate root layout for the admin area (no storefront chrome, not localised). */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${playfair.variable} ${poppins.variable}`}>
      <body className="!pb-0">{children}</body>
    </html>
  );
}
