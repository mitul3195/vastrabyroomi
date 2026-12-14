import { describe, expect, it } from "vitest";
import { formatOrderId, istDateStamp, isValidOrderId, orderCounterKey } from "@/lib/order-id";

describe("order IDs", () => {
  it("formats VBR-YYYYMMDD-### with zero padding", () => {
    expect(formatOrderId(7, new Date("2026-11-29T06:00:00Z"))).toBe("VBR-20261129-007");
    expect(formatOrderId(1234, new Date("2026-11-29T06:00:00Z"))).toBe("VBR-20261129-1234");
  });
  it("uses the India date, not UTC (after 18:30 UTC it is already the next day in IST)", () => {
    expect(istDateStamp(new Date("2026-11-29T18:29:00Z"))).toBe("20261129");
    expect(istDateStamp(new Date("2026-11-29T18:31:00Z"))).toBe("20261130");
    expect(orderCounterKey(new Date("2026-12-31T19:00:00Z"))).toBe("order-20270101");
  });
  it("rejects non-positive sequences", () => {
    expect(() => formatOrderId(0, new Date())).toThrow();
    expect(() => formatOrderId(1.5, new Date())).toThrow();
  });
  it("validates IDs case-insensitively", () => {
    expect(isValidOrderId("vbr-20261129-001")).toBe(true);
    expect(isValidOrderId("VBR-2026112-001")).toBe(false);
    expect(isValidOrderId("ABC-20261129-001")).toBe(false);
  });
});
