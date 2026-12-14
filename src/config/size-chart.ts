import type { Size } from "@/lib/schemas/product";

/**
 * Body measurements in inches. SAMPLE values based on common Indian ready-to-wear sizing —
 * verify against your actual garment specs before launch.
 */
export const sizeChart: {
  size: Size;
  bust: number;
  waist: number;
  hip: number;
  shoulder: number;
}[] = [
  { size: "S", bust: 34, waist: 28, hip: 37, shoulder: 14 },
  { size: "M", bust: 36, waist: 30, hip: 39, shoulder: 14.5 },
  { size: "L", bust: 38, waist: 32, hip: 41, shoulder: 15 },
  { size: "XL", bust: 40, waist: 34, hip: 43, shoulder: 15.5 },
  { size: "XXL", bust: 42, waist: 36, hip: 45, shoulder: 16 },
  { size: "3XL", bust: 44, waist: 38, hip: 47, shoulder: 16.5 },
  { size: "4XL", bust: 46, waist: 40, hip: 49, shoulder: 17 },
  { size: "5XL", bust: 48, waist: 42, hip: 51, shoulder: 17.5 },
  { size: "6XL", bust: 50, waist: 44, hip: 53, shoulder: 18 },
];

export const sizeChartNote =
  "Garments include 2–3 inches of ease at the bust. If you are between sizes, choose the larger size for a relaxed fit.";
