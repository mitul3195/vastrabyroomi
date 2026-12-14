import { getTranslations } from "next-intl/server";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { brandWhatsAppUrl } from "@/lib/whatsapp";

/** Floating WhatsApp button on every page; sits above the mobile bottom bar. */
export async function WhatsAppFab() {
  const t = await getTranslations("common");
  return (
    <a
      href={brandWhatsAppUrl()}
      data-track="contact_whatsapp_click"
      data-track-params={JSON.stringify({ location: "floating_button" })}
      rel="noopener"
      aria-label={t("chatOnWhatsApp")}
      className="fixed right-4 bottom-[calc(var(--bottom-bar-height)+env(safe-area-inset-bottom)+1rem)] z-40 inline-flex size-14 items-center justify-center rounded-full bg-whatsapp text-white shadow-lg transition hover:scale-105 md:bottom-6"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
