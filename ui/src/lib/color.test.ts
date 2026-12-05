import { describe, expect, it } from "vitest";
import { ACCENT_SWATCHES, SURFACE, adjust, contrast, ensureContrast, luminance, mix, parseHex, resolveAccent, toHex } from "./color";

describe("color", () => {
  it("parses and prints hex", () => {
    expect(parseHex("#2f5fd0")).toEqual({ r: 47, g: 95, b: 208 });
    expect(parseHex("fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseHex("nope")).toBeNull();
    expect(toHex({ r: 300, g: -1, b: 15.4 })).toBe("#ff000f");
  });
  it("round-trips through HSL", () => {
    expect(adjust("#2f5fd0", 0)).toBe("#2f5fd0");
    expect(adjust("#ff0000", 120)).toBe("#00ff00");
  });
  it("mixes and measures luminance/contrast", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(luminance("#ffffff")).toBeCloseTo(1);
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
  });
  it("every swatch passes AA on its theme's surface", () => {
    for (const s of ACCENT_SWATCHES) {
      expect(contrast(s.light, SURFACE.light)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(s.dark, SURFACE.dark)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("swaps swatches per theme and fixes custom colours", () => {
    expect(resolveAccent("#6d3fe0", true).accent).toBe("#a78bfa");
    expect(resolveAccent("#a78bfa", false).accent).toBe("#6d3fe0");
    expect(resolveAccent("#C2256F", true).accent).toBe("#ff7ab8");
    const custom = resolveAccent("#ffee00", false).accent;
    expect(contrast(custom, SURFACE.light)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(resolveAccent("#200040", true).accent, SURFACE.dark)).toBeGreaterThanOrEqual(4.5);
    expect(resolveAccent("garbage", false).accent).toBe("#c2256f");
  });
  it("moves accents of the previous design to the new default", () => {
    expect(resolveAccent("#2F5FD0", false).accent).toBe("#c2256f");
    expect(resolveAccent("#8fc29c", true).accent).toBe("#ff7ab8");
  });
  it("picks the ink that reads on the accent fill", () => {
    for (const s of ACCENT_SWATCHES) {
      for (const dark of [false, true]) {
        const { accent, fg } = resolveAccent(s.light, dark);
        expect(contrast(accent, fg)).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(resolveAccent("#ffee00", true).fg).toBe("#0b0a12");
    expect(resolveAccent("#200040", false).fg).toBe("#ffffff");
  });
  it("ensureContrast leaves passing colours alone", () => {
    expect(ensureContrast("#16171a", "#ffffff")).toBe("#16171a");
  });
});
