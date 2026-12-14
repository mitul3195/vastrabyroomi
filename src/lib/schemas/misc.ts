import { z } from "zod";
import { cleanText, indianMobile, isoDate, paise } from "./common";

// ---------- Coupons ----------
export const COUPON_TYPES = ["percent", "flat"] as const;

export const couponSchema = z
  .object({
    id: z.string(),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{3,32}$/),
    type: z.enum(COUPON_TYPES),
    /** percent: 1–90; flat: amount in paise. */
    value: z.number().int().positive(),
    minOrderPaise: paise.default(0),
    /** Cap for percent coupons (paise). */
    maxDiscountPaise: paise.optional(),
    expiresAt: isoDate.optional(),
    usageLimit: z.number().int().positive().optional(),
    usedCount: z.number().int().nonnegative().default(0),
    isActive: z.boolean().default(true),
    description: cleanText(200).optional(),
  })
  .refine((c) => c.type !== "percent" || c.value <= 90, {
    path: ["value"],
    message: "Percent coupons must be 90% or less",
  });
export type Coupon = z.infer<typeof couponSchema>;

// ---------- Inquiries (contact form) ----------
export const INQUIRY_TYPES = [
  "product_question",
  "order_status",
  "size_help",
  "returns",
  "bulk_wholesale",
  "other",
] as const;
export const INQUIRY_TYPE_LABELS: Record<(typeof INQUIRY_TYPES)[number], string> = {
  product_question: "Product question",
  order_status: "Order status",
  size_help: "Size help",
  returns: "Returns / exchange",
  bulk_wholesale: "Bulk / wholesale",
  other: "Other",
};

export const inquiryInputSchema = z.object({
  name: cleanText(80, 2, "your name"),
  phone: indianMobile,
  type: z.enum(INQUIRY_TYPES),
  message: cleanText(2000, 5, "a short message"),
  website: z.string().max(0).optional(),
  turnstileToken: z.string().max(4096).optional(),
});
export type InquiryInput = z.infer<typeof inquiryInputSchema>;

export const inquirySchema = inquiryInputSchema
  .omit({ website: true, turnstileToken: true })
  .extend({
    id: z.string(),
    status: z.enum(["open", "resolved"]),
    resolvedBy: z.string().optional(),
    resolvedAt: isoDate.optional(),
    createdAt: isoDate,
  });
export type Inquiry = z.infer<typeof inquirySchema>;

// ---------- Reviews ----------
export const reviewSchema = z.object({
  id: z.string(),
  productId: z.string(),
  authorName: cleanText(60, 2),
  city: cleanText(60).optional(),
  rating: z.number().int().min(1).max(5),
  title: cleanText(120).optional(),
  body: cleanText(2000, 5),
  reviewDate: isoDate,
  /** Sample/demo reviews are shown only in dev and NEVER used in structured data. */
  isSample: z.boolean().default(false),
  isApproved: z.boolean().default(false),
  isVerifiedPurchase: z.boolean().default(false),
});
export type Review = z.infer<typeof reviewSchema>;

// ---------- Admin audit log ----------
export const auditLogEntrySchema = z.object({
  id: z.string(),
  adminId: z.string(),
  action: z.string().max(64),
  entity: z.enum(["order", "product", "coupon", "inquiry", "review"]),
  entityId: z.string(),
  before: z.unknown().optional(),
  after: z.unknown().optional(),
  createdAt: isoDate,
});
export type AuditLogEntry = z.infer<typeof auditLogEntrySchema>;
