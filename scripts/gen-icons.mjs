#!/usr/bin/env node
// Regenerates every raster icon from the SVG sources in assets/:
//   assets/icon.svg            → src-tauri/icons/* (app icon: png, icns, ico, Windows tiles)
//   assets/tray-{on,off}.svg   → src-tauri/icons/tray-{on,off}.png        (macOS template images)
//   assets/tray-*-color.svg    → src-tauri/icons/tray-{on,off}-color.png  (Windows / Linux)
// Uses the renderer built into the Tauri CLI, so nothing else has to be installed.
//   node scripts/gen-icons.mjs
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const icons = join(root, "src-tauri", "icons");
const pnpm = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const tauriIcon = (...args) => execFileSync(pnpm, ["--dir", join(root, "ui"), "exec", "tauri", "icon", ...args], { stdio: "inherit", shell: process.platform === "win32" });

tauriIcon(join(root, "assets", "icon.svg"), "-o", icons);
// this is a desktop app; the CLI also writes mobile sets we do not ship
for (const dir of ["ios", "android"]) rmSync(join(icons, dir), { recursive: true, force: true });

// [source, output, pixel size] — 44 px is the 22 pt menu bar slot at 2x
const TRAY = [
  ["tray-on.svg", "tray-on.png", 44],
  ["tray-off.svg", "tray-off.png", 44],
  ["tray-on-color.svg", "tray-on-color.png", 64],
  ["tray-off-color.svg", "tray-off-color.png", 64],
];
const tmp = mkdtempSync(join(tmpdir(), "aether-icons-"));
try {
  for (const [src, out, size] of TRAY) {
    tauriIcon(join(root, "assets", src), "-o", tmp, "--png", String(size));
    copyFileSync(join(tmp, `${size}x${size}.png`), join(icons, out));
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
console.log("✓ icons regenerated");
