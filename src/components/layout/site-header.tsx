import { Search, ShoppingBag } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Logo } from "./logo";
import { DesktopNav } from "./desktop-nav";
import { MobileNav } from "./mobile-nav";
import { CartCount } from "@/components/cart/cart-count";

const iconLink = "inline-flex size-11 items-center justify-center rounded-full hover:bg-secondary";

export async function SiteHeader() {
  const t = await getTranslations("common");

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="relative container-page flex h-16 items-center justify-between gap-4 md:h-20">
        <div className="flex items-center gap-1">
          <MobileNav labels={{ open: t("openMenu"), close: t("closeMenu"), menu: t("menu") }} />
          <Logo />
        </div>

        <DesktopNav />

        <div className="flex items-center gap-1">
          <Link href="/search" className={iconLink} aria-label={t("search")}>
            <Search className="size-5" aria-hidden />
          </Link>
          <Link href="/cart" className={`${iconLink} relative`}>
            <ShoppingBag className="size-5" aria-hidden />
            <span className="sr-only">{t("cart")}</span>
            <CartCount />
          </Link>
        </div>
      </div>
    </header>
  );
}
