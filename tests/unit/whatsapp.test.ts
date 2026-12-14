import { describe, expect, it } from "vitest";
import { buildWaMeUrl, normaliseWhatsAppNumber } from "@/lib/whatsapp";

describe("buildWaMeUrl", () => {
  it("strips non-digits from the number", () => {
    expect(normaliseWhatsAppNumber("+91 98765-43210")).toBe("919876543210");
  });
  it("encodes text including newlines and rupee symbol", () => {
    const url = buildWaMeUrl("919876543210", "Order VBR-1\nTotal: ₹1,299");
    expect(url).toBe("https://wa.me/919876543210?text=Order%20VBR-1%0ATotal%3A%20%E2%82%B91%2C299");
  });
  it("omits text param when no text", () => {
    expect(buildWaMeUrl("919876543210")).toBe("https://wa.me/919876543210");
  });
});
