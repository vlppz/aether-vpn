import { useEffect, useRef } from "react";
import type { RGB } from "../lib/color";
import { onPaletteChange, readPalette, rgba } from "../lib/palette";
import { isWindowActive, onWindowActiveChange } from "../lib/windowActive";
import type { PingSample, TrafficSample } from "../store/reducers";

interface Props {
  traffic: TrafficSample[];
  ping: PingSample[];
  active: boolean;
}

const WINDOW = 60_000;
/** render one tick behind real time so new points slide in instead of popping */
const DELAY = 1_100;
/** floor of the speed scale, so an idle link does not draw its noise as mountains */
const MIN_SPEED = 64 * 1024;
const MIN_PING = 120;
/** Never faster than this, even on 120 Hz displays. */
const MAX_FPS = 30;
const IDLE_FRAME_MS = 250;
/** how long the plot takes to settle onto the baseline after a disconnect */
const LEAVE_MS = 750;
const PAD_TOP = 6;
const PAD_BOTTOM = 3;

interface Pt {
  x: number;
  y: number;
}

/** Monotone cubic (Fritsch–Carlson) path — smooth without overshooting below zero. */
function tracePath(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  const n = pts.length;
  if (n === 0) return;
  ctx.moveTo(pts[0].x, pts[0].y);
  if (n < 3) {
    for (let i = 1; i < n; i++) ctx.lineTo(pts[i].x, pts[i].y);
    return;
  }
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x;
    m[i] = dx[i] === 0 ? 0 : (pts[i + 1].y - pts[i].y) / dx[i];
  }
  const tan: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) tan[i] = 0;
    else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      tan[i] = (w1 + w2) / (w1 / m[i - 1] + w2 / m[i]);
    }
  }
  tan[n - 1] = m[n - 2];
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    ctx.bezierCurveTo(pts[i].x + h, pts[i].y + tan[i] * h, pts[i + 1].x - h, pts[i + 1].y - tan[i + 1] * h, pts[i + 1].x, pts[i + 1].y);
  }
}

function niceCeil(v: number): number {
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * exp;
}

/**
 * The last minute of the connection as three bare lines: download (pink) and
 * upload (blue) share a speed scale, ping (violet, with a dot per probe) has
 * its own. No axes or labels — the numbers underneath carry the values.
 *
 * Canvas + rAF; scrolls continuously between 1 Hz ticks, redraws only when the
 * plot has moved a device pixel, and stops entirely while the window is in the
 * background.
 *
 * The store empties its buffers the moment a connection ends, so the component
 * keeps the last data it drew and lets the lines sink to the baseline and fade
 * instead of vanishing.
 */
export function TrafficSpark({ traffic, ping, active }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const data = useRef({ traffic, ping, active });

  useEffect(() => {
    data.current = { traffic, ping, active };
  }, [traffic, ping, active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let raf = 0;
    let speedMax = MIN_SPEED;
    let pingMax = MIN_PING;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let pal = readPalette();
    /** what was last drawn while connected, and when the connection ended */
    let held: { traffic: TrafficSample[]; ping: PingSample[] } | null = null;
    let leftAt = 0;
    let frozenRight = 0;
    let leaving = false;

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const draw = () => {
      const on = data.current.active;
      const now = Date.now();
      if (on) {
        held = { traffic: data.current.traffic, ping: data.current.ping };
        leftAt = 0;
      } else if (held && !leftAt) {
        leftAt = now;
        frozenRight = now - DELAY;
      }
      // 0 while connected … 1 when the plot has fully settled
      const gone = on ? 0 : held ? Math.min(1, (now - leftAt) / LEAVE_MS) : 1;
      if (gone >= 1) held = null;
      leaving = !on && held !== null;
      const s = held?.traffic ?? [];
      const pings = held?.ping ?? [];
      const right = on ? now - DELAY : frozenRight;
      const left = right - WINDOW;
      // ease-in: the lines hold for a beat, then drop
      const stand = 1 - gone * gone * (3 - 2 * gone);
      const plotH = h - PAD_TOP - PAD_BOTTOM;
      const floor = PAD_TOP + plotH;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // the resting line everything grows out of
      ctx.strokeStyle = rgba(pal.ink, pal.dark ? 0.1 : 0.12);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, Math.round(floor) + 0.5);
      ctx.lineTo(w, Math.round(floor) + 0.5);
      ctx.stroke();
      if (!held) return;

      if (on) {
        // the scales follow the data only while it is live
        let peak = 0;
        for (const p of s) if (p.t >= left - 2000) peak = Math.max(peak, p.down, p.up);
        speedMax += (niceCeil(Math.max(MIN_SPEED, peak * 1.2)) - speedMax) * 0.08;
        let slow = 0;
        for (const p of pings) if (p.ms !== null && p.t >= left - 6000) slow = Math.max(slow, p.ms);
        pingMax += (niceCeil(Math.max(MIN_PING, slow * 1.5)) - pingMax) * 0.08;
      }

      const toX = (t: number) => ((t - left) / WINDOW) * w;
      const speedY = (v: number) => floor - (Math.min(v, speedMax * 1.05) / speedMax) * plotH * stand;
      const pingY = (ms: number) => floor - (Math.min(ms, pingMax) / pingMax) * plotH * 0.86 * stand;
      ctx.globalAlpha = 1 - gone;

      const series = (key: "up" | "down", color: RGB) => {
        const vis = s.filter((p, i) => p.t >= left - 1500 || (s[i + 1] && s[i + 1].t >= left));
        if (vis.length < 2) return;
        const pts = vis.map((p) => ({ x: toX(p.t), y: speedY(p[key]) }));
        ctx.beginPath();
        tracePath(ctx, pts);
        ctx.lineTo(pts[pts.length - 1].x, floor);
        ctx.lineTo(pts[0].x, floor);
        ctx.closePath();
        const area = ctx.createLinearGradient(0, PAD_TOP, 0, floor);
        area.addColorStop(0, rgba(color, pal.dark ? 0.3 : 0.2));
        area.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = area;
        ctx.fill();
        ctx.beginPath();
        tracePath(ctx, pts);
        ctx.strokeStyle = rgba(color);
        ctx.lineWidth = 1.6;
        ctx.lineJoin = "round";
        ctx.stroke();
      };
      series("up", pal.c);
      series("down", pal.b);

      // ping: one run per stretch of successful probes, so a failed probe leaves a gap
      const runs: Pt[][] = [];
      let run: Pt[] = [];
      for (const p of pings) {
        if (p.t < left - 6000) continue;
        if (p.ms === null) {
          if (run.length) runs.push(run);
          run = [];
        } else run.push({ x: toX(p.t), y: pingY(p.ms) });
      }
      if (run.length) {
        // the latest value holds until the next probe arrives
        const lastPt = run[run.length - 1];
        if (lastPt.x < w) run.push({ x: w, y: lastPt.y });
        runs.push(run);
      }
      ctx.strokeStyle = rgba(pal.a, 0.95);
      ctx.fillStyle = rgba(pal.a);
      ctx.lineWidth = 1.2;
      for (const pts of runs) {
        ctx.beginPath();
        tracePath(ctx, pts);
        ctx.stroke();
        for (const pt of pts) {
          if (pt.x >= w) continue;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    let last = 0;
    const loop = (t: number) => {
      if (!isWindowActive()) {
        raf = 0; // stop entirely; resumed by the focus listener below
        return;
      }
      raf = requestAnimationFrame(loop);
      // time for the plot to scroll one device pixel
      const pixelMs = WINDOW / Math.max(1, w * dpr);
      // every frame while the plot is leaving; a slow tick once only the baseline is left
      const budget = leaving ? 0 : data.current.active ? Math.max(1000 / MAX_FPS, pixelMs) : IDLE_FRAME_MS;
      // small tolerance so a 60 Hz display lands on every second frame
      if (t - last < budget - 4) return;
      last = t;
      draw();
    };
    const start = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    start();
    const offActive = onWindowActiveChange((on) => on && start());
    const offPalette = onPaletteChange(() => {
      pal = readPalette();
      draw();
    });
    return () => {
      offActive();
      offPalette();
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  // the plot fades out at both ends instead of being cut by the window edge
  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="block size-full"
      style={{ maskImage: "linear-gradient(90deg, transparent, #000 14%, #000 90%, transparent)", WebkitMaskImage: "linear-gradient(90deg, transparent, #000 14%, #000 90%, transparent)" }}
    />
  );
}
