import { describe, expect, it } from "vitest";
import { discountPercent, formatINR, paiseToRupeeString } from "@/lib/format";

describe("formatINR", () => {
  it("uses Indian digit grouping and the rupee symbol", () => {
    expect(formatINR(124_999_00)).toBe("₹1,24,999");
  });
  it("shows paise only when non-zero", () => {
    expect(formatINR(1299_50)).toBe("₹1,299.50");
    expect(formatINR(0)).toBe("₹0");
  });
  it("rejects non-integer paise", () => {
    expect(() => formatINR(12.5)).toThrow();
  });
});

describe("paiseToRupeeString", () => {
  it("formats for UPI am= parameter", () => {
    expect(paiseToRupeeString(1299_00)).toBe("1299.00");
    expect(paiseToRupeeString(5)).toBe("0.05");
  });
  it("rejects negatives", () => {
    expect(() => paiseToRupeeString(-1)).toThrow();
  });
});

describe("discountPercent", () => {
  it("rounds down", () => {
    expect(discountPercent(1999_00, 1499_00)).toBe(25);
    expect(discountPercent(1000_00, 1000_00)).toBe(0);
  });
});
