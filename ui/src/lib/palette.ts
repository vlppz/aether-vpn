// Theme colours for canvas drawing (the graph; the orb only asks whether the
// theme is dark), read from the CSS tokens in index.css so there is one source
// of truth.
import { parseHex, type RGB } from "./color";

export interface Palette {
  dark: boolean;
  /** violet, pink, blue */
  a: RGB;
  b: RGB;
  c: RGB;
  danger: RGB;
  ink: RGB;
  bg: RGB;
  surface: RGB;
}

const FALLBACK: RGB = { r: 128, g: 128, b: 128 };

export function readPalette(): Palette {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const v = (name: string) => parseHex(cs.getPropertyValue(name).trim()) ?? FALLBACK;
  return {
    dark: root.dataset.theme === "dark",
    a: v("--grad-a"),
    b: v("--grad-b"),
    c: v("--grad-c"),
    danger: v("--danger"),
    ink: v("--ink"),
    bg: v("--bg"),
    surface: v("--raised"),
  };
}

/** Calls back when the theme (or anything else set on <html>) changes. */
export function onPaletteChange(cb: () => void): () => void {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "style"] });
  return () => mo.disconnect();
}

export const rgba = (c: RGB, alpha = 1) => `rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${alpha})`;

export function lerpRgb(x: RGB, y: RGB, t: number): RGB {
  return { r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t };
}
