import { z } from "zod";

/** Integer paise (₹1 = 100). Upper bound guards against absurd values (₹10 lakh). */
export const paise = z.number().int().nonnegative().max(10_00_000_00);

export const slug = z
  .string()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

export const isoDate = z.iso.datetime({ offset: true });

/** Indian mobile number → normalised to 10 digits (accepts +91, 0 prefix, spaces, dashes). */
export const indianMobile = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"));

/** Strip control characters and trim. Used on all free-text inputs before storage. */
export function cleanText(max: number, min = 0, label?: string) {
  return z
    .string()
    .transform((v) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
    .pipe(
      z
        .string()
        .min(min, label ? `Please enter ${label}` : undefined)
        .max(max, label ? `Please keep ${label} under ${max} characters` : undefined),
    );
}

export const faqItemSchema = z.object({
  question: cleanText(200, 5),
  answer: cleanText(1500, 5),
});
export type FaqItem = z.infer<typeof faqItemSchema>;

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};
