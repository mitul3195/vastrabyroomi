import type { Coupon, Review } from "@/lib/schemas/misc";

/**
 * SAMPLE reviews — flagged `isSample: true`. They may be displayed in development but are never
 * used for aggregateRating/review structured data. Delete them once you have real reviews.
 */
export const seedReviews: Review[] = [
  {
    id: "rev-sample-1",
    productId: "prod-kurti-01",
    authorName: "Sample Customer A",
    city: "[city]",
    rating: 5,
    title: "Comfortable for office",
    body: "SAMPLE REVIEW — the cotton is soft and the print looks exactly like the photos. Fits true to size.",
    reviewDate: "2026-11-01T12:00:00+05:30",
    isSample: true,
    isApproved: true,
    isVerifiedPurchase: false,
  },
  {
    id: "rev-sample-2",
    productId: "prod-set-01",
    authorName: "Sample Customer B",
    rating: 4,
    title: "Lovely set",
    body: "SAMPLE REVIEW — beautiful colours and the dupatta is very soft. Pants run slightly long.",
    reviewDate: "2026-11-10T12:00:00+05:30",
    isSample: true,
    isApproved: true,
    isVerifiedPurchase: false,
  },
  {
    id: "rev-sample-3",
    productId: "prod-cos-01",
    authorName: "Sample Customer C",
    rating: 5,
    title: "Perfect everyday nude",
    body: "SAMPLE REVIEW — Rosewood Nude is a great daily shade and lasts through lunch.",
    reviewDate: "2026-11-18T12:00:00+05:30",
    isSample: true,
    isApproved: true,
    isVerifiedPurchase: false,
  },
];

export const seedCoupons: Coupon[] = [
  {
    id: "coupon-welcome10",
    code: "WELCOME10",
    type: "percent",
    value: 10,
    minOrderPaise: 999_00,
    maxDiscountPaise: 300_00,
    usedCount: 0,
    isActive: true,
    description: "10% off your first order above ₹999 (up to ₹300).",
  },
  {
    id: "coupon-flat200",
    code: "FLAT200",
    type: "flat",
    value: 200_00,
    minOrderPaise: 2499_00,
    usedCount: 0,
    isActive: true,
    description: "₹200 off orders above ₹2,499.",
  },
];
