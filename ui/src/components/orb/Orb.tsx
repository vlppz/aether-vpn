import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import type { ConnectionState } from "../../lib/types";
import { onPaletteChange, readPalette } from "../../lib/palette";
import { ORB_RADIUS, OrbEngine, type OrbLook } from "./engine";
import "./orb.css";

// The connect control, as in Prism (see engine.ts and orb.css): how each state
// looks, and the hold that charges the orb until it bursts. Prism also lays a
// power glyph over the sphere; ours has none.

// Asleep, a comet on the rim while connecting, fully awake. Prism has no
// "disconnecting": its orb simply falls asleep, so ours does too. A failed
// attempt leaves the sleeping ring faintly warm.
const ASLEEP: OrbLook = { energy: 0.28, spin: 0, warm: 0 };
const LOOK: Record<ConnectionState, OrbLook> = {
  disconnected: ASLEEP,
  connecting: { energy: 0.42, spin: 1, warm: 0 },
  disconnecting: ASLEEP,
  connected: { energy: 1, spin: 0, warm: 0 },
  error: { energy: 0.22, spin: 0, warm: 0.85 },
};

/** How long a press must last to count as a hold, and how long the charge then takes. */
const HOLD_MS = 280;
const CHARGE_MS = 1500;
/** The burst toggles the connection once its flash has read. */
const FIRE_MS = 350;

const flag = (on: boolean) => (on ? "" : undefined);

interface Props {
  state: ConnectionState;
  onToggle: () => void;
  label: string;
  /** a press does nothing for the moment */
  disabled?: boolean;
  /** nothing to connect to yet: a burst toggles nothing */
  empty?: boolean;
  /** stop drawing while something covers the orb */
  paused?: boolean;
  /** diameter of the sphere, px */
  size?: number;
}

/**
 * The orb on a canvas, the light it throws on the wall behind it, and an
 * invisible <button> exactly over the sphere, so click, Enter and Space all
 * come for free. A short press toggles; a held one charges, bursts, and toggles.
 */
export function Orb({ state, onToggle, label, disabled = false, empty = false, paused = false, size = 256 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<OrbEngine | null>(null);
  /** the next look is the first one this engine shows: no easing into it */
  const fresh = useRef(true);
  const [noGl, setNoGl] = useState(false);
  const [light, setLight] = useState(() => !readPalette().dark);
  const [shocks, setShocks] = useState<number[]>([]);
  const hold = useRef<{ timer: number; charging: boolean; fired: boolean } | null>(null);
  const fire = useRef(0);
  /** the click that ends a hold is not a tap */
  const swallow = useRef(false);
  /** what the timers act on when they go off */
  const live = useRef({ onToggle, empty, disabled });
  useEffect(() => {
    live.current = { onToggle, empty, disabled };
  });

  const off = state !== "connecting" && state !== "connected";
  const canvasSide = Math.round(size / ORB_RADIUS);

  useEffect(() => onPaletteChange(() => setLight(!readPalette().dark)), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const made = OrbEngine.create(canvas);
    if (!made) {
      setNoGl(true);
      return;
    }
    engine.current = made;
    fresh.current = true;
    made.theme(!readPalette().dark, true);
    return () => {
      made.destroy();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    const e = engine.current;
    if (!e) return;
    if (fresh.current) e.snap(LOOK[state]);
    else e.set(LOOK[state]);
    fresh.current = false;
  }, [state]);

  useEffect(() => engine.current?.theme(light), [light]);
  useEffect(() => engine.current?.hold(paused), [paused]);

  /** The pointer lifted or wandered off: a charge not yet full drains away. */
  function holdEnd() {
    const h = hold.current;
    if (!h) return;
    clearTimeout(h.timer);
    if (h.charging) engine.current?.charge(false);
    hold.current = null;
  }

  function burst() {
    const h = hold.current;
    if (!h) return;
    h.charging = false;
    h.fired = true;
    engine.current?.burst();
    // the charge is spent on the tunnel (with nothing to connect to, the burst is all)
    fire.current = window.setTimeout(() => {
      if (!live.current.empty && !live.current.disabled) live.current.onToggle();
    }, FIRE_MS);
    // the shockwave leaves the canvas and crosses the whole window
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setShocks((s) => [...s, performance.now()]);
  }

  function beginCharge() {
    const h = hold.current;
    if (!h) return;
    h.charging = true;
    engine.current?.charge(true, CHARGE_MS / 1000);
    h.timer = window.setTimeout(burst, CHARGE_MS);
  }

  function holdStart() {
    holdEnd();
    hold.current = { timer: window.setTimeout(beginCharge, HOLD_MS), charging: false, fired: false };
  }

  function tap() {
    if (disabled) return;
    if (!empty) engine.current?.ripple();
    // the pointer is still resting on the orb: let what the click set in motion show
    engine.current?.hover(false);
    onToggle();
  }

  // the window lost focus mid-hold: no release will come, so let the charge go
  const cancel = useRef(() => {});
  useEffect(() => {
    cancel.current = () => {
      engine.current?.press(false);
      holdEnd();
    };
  });
  useEffect(() => {
    const onBlur = () => cancel.current();
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("blur", onBlur);
      clearTimeout(hold.current?.timer);
      clearTimeout(fire.current);
    };
  }, []);

  return (
    <div
      className="orb"
      style={{ "--orb": `${size}px` } as CSSProperties}
      data-state={off ? "off" : state}
      data-failed={flag(state === "error")}
      data-light={flag(light)}
      data-nogl={flag(noGl)}
    >
      <div aria-hidden className="orb-wall" />
      <canvas ref={canvasRef} aria-hidden className="orb-canvas" style={{ width: canvasSide, height: canvasSide }} />
      <button
        type="button"
        className="orb-power"
        aria-label={label}
        aria-pressed={state === "connected"}
        aria-disabled={disabled || undefined}
        onClick={() => {
          if (swallow.current) swallow.current = false;
          else tap();
        }}
        onPointerEnter={() => engine.current?.hover(true)}
        onPointerLeave={() => {
          engine.current?.hover(false);
          engine.current?.press(false);
          holdEnd();
        }}
        onPointerDown={(e) => {
          swallow.current = false;
          engine.current?.press(true);
          if (e.isPrimary && e.button === 0 && !disabled) holdStart();
        }}
        onPointerUp={() => {
          engine.current?.press(false);
          // a short press is the tap; a hold that charged is not
          const h = hold.current;
          if (h && (h.charging || h.fired)) swallow.current = true;
          holdEnd();
        }}
        onPointerCancel={() => {
          engine.current?.press(false);
          holdEnd();
        }}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) engine.current?.hover(true);
        }}
        onBlur={(e) => engine.current?.hover(e.currentTarget.matches(":hover"))}
      />
      {shocks.map((id) => (
        <Fragment key={id}>
          <div aria-hidden className="orb-shock-glow" />
          <div aria-hidden className="orb-shock" />
          <div aria-hidden className="orb-shock orb-shock-late" onAnimationEnd={() => setShocks((s) => s.filter((x) => x !== id))} />
        </Fragment>
      ))}
    </div>
  );
}
