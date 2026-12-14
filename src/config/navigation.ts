import { categories, type CategorySlug } from "./site";

export type NavLink = { href: string; label: string; description?: string };
export type NavGroup = { label: string; items: NavLink[] };

const categoryLink = (slug: CategorySlug): NavLink => {
  const c = categories.find((x) => x.slug === slug)!;
  return { href: `/shop/${c.slug}`, label: c.name, description: c.shortDescription };
};

/** Category links (footer "Shop" column). */
export const mainNav = categories.map((c) => ({ href: `/shop/${c.slug}`, label: c.name }));

/** The "Shop" dropdown: ethnic wear and beauty, plus a link to everything. */
export const shopMenu = {
  groups: [
    {
      label: "Ethnic Wear",
      items: [categoryLink("kurtis"), categoryLink("kurta-sets"), categoryLink("short-kurtas")],
    },
    { label: "Beauty", items: [categoryLink("cosmetics")] },
  ] satisfies NavGroup[],
  all: { href: "/shop", label: "Shop all products" } satisfies NavLink,
};

/** Top-level header items. `shop: true` renders the Shop dropdown in that position. */
export const primaryNav: ({ shop: true; label: string } | NavLink)[] = [
  { href: "/", label: "Home" },
  { shop: true, label: "Shop" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

/** Which top-level item is "current" for a pathname (locale prefix already stripped). */
export function activeNavKey(pathname: string): string | null {
  if (pathname === "/") return "/";
  if (/^\/(shop|product)(\/|$)/.test(pathname)) return "shop";
  if (pathname.startsWith("/about")) return "/about";
  if (pathname.startsWith("/contact")) return "/contact";
  return null;
}

export const footerNav = {
  shop: [{ href: "/shop", label: "All products" }, ...mainNav],
  help: [
    { href: "/how-to-order", label: "How to order" },
    { href: "/how-to-pay-with-upi", label: "How to pay with UPI" },
    { href: "/track-order", label: "Track your order" },
    { href: "/size-guide", label: "Size guide" },
    { href: "/shade-guide", label: "Shade guide" },
    { href: "/shipping-returns", label: "Shipping & returns" },
    { href: "/faq", label: "FAQ" },
  ],
  company: [
    { href: "/about", label: "About us" },
    { href: "/contact", label: "Contact" },
    { href: "/blog", label: "Blog" },
    { href: "/fabric-guide", label: "Fabric guide" },
    { href: "/press-and-citations", label: "Press & brand facts" },
    { href: "/privacy-policy", label: "Privacy policy" },
    { href: "/terms", label: "Terms & conditions" },
  ],
} as const;
