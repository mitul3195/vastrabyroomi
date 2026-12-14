import { isPlaceholder, siteConfig } from "@/config/site";

/** Keep digits only; wa.me requires the full international number without "+" or spaces. */
export function normaliseWhatsAppNumber(number: string): string {
  return number.replace(/\D/g, "");
}

/** Build a click-to-chat link. `text` is URL-encoded (emoji and newlines are preserved). */
export function buildWaMeUrl(number: string, text?: string): string {
  const digits = normaliseWhatsAppNumber(number);
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/** Link to the brand's WhatsApp, or the contact page while the number is still a placeholder. */
export function brandWhatsAppUrl(text = `Hi ${siteConfig.name}, I have an inquiry.`): string {
  if (isPlaceholder(siteConfig.contact.whatsappNumber)) return "/contact";
  return buildWaMeUrl(siteConfig.contact.whatsappNumber, text);
}
