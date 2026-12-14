import { describe, expect, it } from "vitest";
import { absoluteUrl, hasPhysicalAddress, isPlaceholder, siteConfig } from "@/config/site";

describe("site config", () => {
  it("detects placeholders", () => {
    expect(isPlaceholder("[yourupi@bank]")).toBe(true);
    expect(isPlaceholder("")).toBe(true);
    expect(isPlaceholder("shop@okaxis")).toBe(false);
  });
  it("keeps the exact brand spelling", () => {
    expect(siteConfig.name).toBe("Vastra By RooMi");
  });
  it("builds absolute URLs without double slashes", () => {
    expect(absoluteUrl("/shop")).toBe(`${siteConfig.url}/shop`);
    expect(absoluteUrl("shop")).toBe(`${siteConfig.url}/shop`);
  });
  it("does not claim a physical address while NAP is placeholder", () => {
    expect(hasPhysicalAddress()).toBe(false);
  });
});
