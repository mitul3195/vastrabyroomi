import { describe, expect, it } from "vitest";
import { buildUpiLink, isValidVpa, upiQuery } from "@/lib/upi";
import {
  buildPaymentConfirmationMessage,
  buildReceiptMessage,
  formatIst,
  type MessageOrder,
} from "@/lib/whatsapp-message";

const params = {
  upiId: "vastra@okaxis",
  payeeName: "Vastra By RooMi",
  amountPaise: 1299_50,
  note: "VBR-20261129-001",
};

describe("UPI link builder", () => {
  it("builds the generic upi://pay link with exact amount and order note", () => {
    expect(buildUpiLink(params)).toBe(
      "upi://pay?pa=vastra%40okaxis&pn=Vastra%20By%20RooMi&am=1299.50&cu=INR&tn=VBR-20261129-001",
    );
  });
  it("supports app-specific schemes with the same query", () => {
    const q = upiQuery(params);
    expect(buildUpiLink(params, "gpay")).toBe(`tez://upi/pay?${q}`);
    expect(buildUpiLink(params, "phonepe")).toBe(`phonepe://pay?${q}`);
    expect(buildUpiLink(params, "paytm")).toBe(`paytmmp://pay?${q}`);
    expect(buildUpiLink(params, "bhim")).toBe(`upi://pay?${q}`);
  });
  it("always sends two decimal places", () => {
    expect(buildUpiLink({ ...params, amountPaise: 998_00 })).toContain("am=998.00");
  });
  it("rejects placeholder/invalid VPAs and non-positive amounts", () => {
    expect(isValidVpa("[yourupi@bank]")).toBe(false);
    expect(isValidVpa("shop.name-1@ybl")).toBe(true);
    expect(() => buildUpiLink({ ...params, upiId: "[yourupi@bank]" })).toThrow();
    expect(() => buildUpiLink({ ...params, amountPaise: 0 })).toThrow();
  });
});

const order: MessageOrder = {
  orderId: "VBR-20261129-001",
  customer: {
    name: "Asha Patel",
    phone: "9876543210",
    address: "12 MG Road",
    city: "Ahmedabad",
    state: "Gujarat",
    pincode: "380001",
  },
  items: [
    {
      name: "Cotton Printed Straight Kurti",
      size: "L",
      color: "Mustard Yellow",
      qty: 2,
      lineTotalPaise: 1798_00,
    },
    { name: "Smudge-Proof Intense Kajal", shade: "Jet Black", qty: 1, lineTotalPaise: 299_00 },
  ],
  subtotalPaise: 2097_00,
  discountPaise: 209_70,
  shippingPaise: 0,
  totalPaise: 1887_30,
  couponCode: "WELCOME10",
};

describe("WhatsApp message builder", () => {
  const msg = buildPaymentConfirmationMessage(
    order,
    "412345678901",
    new Date("2026-11-29T09:30:00Z"),
    "Vastra By RooMi",
  );
  it("contains order ID, customer, address, itemised list, totals, UTR and IST time", () => {
    expect(msg).toContain("*Order ID:* VBR-20261129-001");
    expect(msg).toContain("*Name:* Asha Patel");
    expect(msg).toContain("*Phone:* +91 9876543210");
    expect(msg).toContain("12 MG Road, Ahmedabad, Gujarat - 380001");
    expect(msg).toContain("1. Cotton Printed Straight Kurti (Size L, Mustard Yellow) × 2 = ₹1,798");
    expect(msg).toContain("2. Smudge-Proof Intense Kajal (Jet Black) × 1 = ₹299");
    expect(msg).toContain("Discount (WELCOME10): −₹209.70");
    expect(msg).toContain("Shipping: Free");
    expect(msg).toContain("*Total paid: ₹1,887.30*");
    expect(msg).toContain("*UPI UTR:* 412345678901");
    expect(msg).toContain("3:00 pm IST");
  });
  it("omits the discount line when there is none", () => {
    const m = buildPaymentConfirmationMessage(
      { ...order, discountPaise: 0, couponCode: undefined },
      "412345678901",
      new Date(),
      "X",
    );
    expect(m).not.toContain("Discount");
  });
  it("formats IST", () => {
    expect(formatIst(new Date("2026-11-29T18:45:00Z"))).toMatch(/30 Nov 2026.*12:15 am IST/);
  });
  it("builds the receipt message with link", () => {
    const r = buildReceiptMessage(
      order,
      "https://example.com/order/VBR-20261129-001",
      "Vastra By RooMi",
      "5 December 2026",
    );
    expect(r).toContain("₹1,887.30");
    expect(r).toContain("https://example.com/order/VBR-20261129-001");
    expect(r).toContain("Estimated delivery: 5 December 2026");
  });
});
