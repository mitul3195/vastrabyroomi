"use server";

import { revalidatePath } from "next/cache";
import { isPlaceholder, siteConfig } from "@/config/site";
import { INQUIRY_TYPE_LABELS, INQUIRY_TYPES, inquiryInputSchema } from "@/lib/schemas/misc";
import { buildWaMeUrl } from "@/lib/whatsapp";
import { buildInquiryMessage } from "@/lib/whatsapp-message";
import { getRepositories } from "@/server/repositories";
import { rateLimitByIp, retryMessage } from "@/server/security/rate-limit";
import { verifyTurnstile } from "@/server/security/turnstile";

export type InquiryValues = { name: string; phone: string; type: string; message: string };
export type InquiryState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Partial<Record<keyof InquiryValues, string>>;
  /** Echoed back so a failed submit doesn't wipe the form. */
  values?: InquiryValues;
  whatsappUrl?: string | null;
  whatsappText?: string;
};

/** Save the inquiry first (so nothing is lost), then hand the customer a pre-filled WhatsApp link. */
export async function submitInquiryAction(
  _prev: InquiryState,
  formData: FormData,
): Promise<InquiryState> {
  const str = (k: string) => String(formData.get(k) ?? "");
  const values: InquiryValues = {
    name: str("name"),
    phone: str("phone"),
    type: str("type"),
    message: str("message"),
  };
  const parsed = inquiryInputSchema.safeParse({
    ...values,
    type: (INQUIRY_TYPES as readonly string[]).includes(values.type) ? values.type : undefined,
    website: str("website") || undefined,
    turnstileToken: formData.get("cf-turnstile-response")?.toString(),
  });
  if (!parsed.success) {
    const fieldErrors: InquiryState["fieldErrors"] = {};
    for (const i of parsed.error.issues) {
      const k = String(i.path[0]) as keyof InquiryValues;
      if (k in values) fieldErrors[k] ??= k === "type" ? "Choose a topic" : i.message;
    }
    return { ok: false, message: "Please check the highlighted fields.", fieldErrors, values };
  }

  const limit = await rateLimitByIp("inquiry");
  if (!limit.ok) return { ok: false, message: retryMessage(limit), values };
  if (!(await verifyTurnstile(parsed.data.turnstileToken))) {
    return { ok: false, message: "Please complete the verification check and try again.", values };
  }

  const { website: _w, turnstileToken: _t, ...data } = parsed.data;
  await getRepositories().inquiries.create({ ...data, status: "open" });
  revalidatePath("/admin/inquiries");

  const whatsappText = buildInquiryMessage(
    {
      name: data.name,
      phone: data.phone,
      typeLabel: INQUIRY_TYPE_LABELS[data.type],
      message: data.message,
    },
    siteConfig.name,
  );
  return {
    ok: true,
    message:
      "Thank you! Your message is saved. We usually reply on WhatsApp within business hours.",
    whatsappText,
    whatsappUrl: isPlaceholder(siteConfig.contact.whatsappNumber)
      ? null
      : buildWaMeUrl(siteConfig.contact.whatsappNumber, whatsappText),
  };
}
