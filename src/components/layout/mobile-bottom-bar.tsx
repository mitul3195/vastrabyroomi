import { Home, ShoppingBag, Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { brandWhatsAppUrl } from "@/lib/whatsapp";
import { CartCount } from "@/components/cart/cart-count";

const itemClass =
  "flex min-h-[var(--bottom-bar-height)] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium";

/** Sticky bottom bar on mobile: Home, Shop, Cart, WhatsApp. */
export async function MobileBottomBar() {
  const t = await getTranslations("common");
  return (
    <nav
      aria-label="Quick links"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="flex">
        <li className="flex flex-1">
          <Link href="/" className={itemClass}>
            <Home className="size-5" aria-hidden />
            {t("home")}
          </Link>
        </li>
        <li className="flex flex-1">
          <Link href="/shop" className={itemClass}>
            <Store className="size-5" aria-hidden />
            {t("shop")}
          </Link>
        </li>
        <li className="flex flex-1">
          <Link href="/cart" className={itemClass}>
            <span className="relative">
              <ShoppingBag className="size-5" aria-hidden />
              <CartCount className="-top-2 -right-3" />
            </span>
            {t("cart")}
          </Link>
        </li>
        <li className="flex flex-1">
          <a
            href={brandWhatsAppUrl()}
            data-track="contact_whatsapp_click"
            data-track-params={JSON.stringify({ location: "bottom_bar" })}
            className={`${itemClass} text-whatsapp`}
            rel="noopener"
          >
            <WhatsAppIcon className="size-5" />
            {t("whatsapp")}
          </a>
        </li>
      </ul>
    </nav>
  );
}
