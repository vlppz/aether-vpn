import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Activity, ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "../lib/cn";
import { formatBytes, formatDuration, splitSpeed } from "../lib/format";
import { countryName } from "../lib/flags";
import { useApp } from "../store";
import { testRealDelay, toggleConnection } from "../store/actions";
import { useNow } from "../hooks/useNow";
import { useWindowActive } from "../hooks/useWindowActive";
import { useLang, useT } from "../i18n";
import { Orb } from "../components/orb/Orb";
import { TrafficSpark } from "../components/TrafficSpark";
import { Dock } from "../components/Dock";
import { Flag } from "../components/ui/Flag";

/** The whole app at a glance: state, timer, the orb, the last minute, the dock. */
export function Main() {
  const t = useT();
  const state = useApp((s) => s.status.state);
  const covered = useApp((s) => s.sheet !== null);
  const empty = useApp((s) => s.selectedId === null);
  const label = state === "connected" ? t("orb.disconnect") : state === "connecting" ? t("orb.cancel") : t("orb.connect");
  const toggle = useCallback(() => void toggleConnection(), []);

  return (
    <main className="relative flex h-full flex-col items-center overflow-clip px-4 pt-[var(--bar-h)] pb-4">
      <Status />
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        <Orb state={state} onToggle={toggle} label={label} disabled={state === "disconnecting"} empty={empty} paused={covered} />
      </div>
      <Telemetry />
      <Dock />
    </main>
  );
}

function Status() {
  const t = useT();
  const lang = useLang();
  const status = useApp((s) => s.status);
  const connected = status.state === "connected";
  const busy = status.state === "connecting" || status.state === "disconnecting";
  const error = status.state === "error";
  const windowActive = useWindowActive();
  const now = useNow(1000, connected && windowActive);
  const place = [status.exitCity, countryName(status.exitCountry, lang)].filter(Boolean).join(", ");

  return (
    <section className="relative z-10 flex shrink-0 flex-col items-center pt-1 text-center">
      <div className="flex h-5 items-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.h1
            key={status.state}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className={cn(
              "text-[14px] font-medium",
              connected ? "text-ink" : error ? "text-danger" : busy ? "animate-[breathe_1.4s_ease-in-out_infinite] text-ink-2" : "text-ink-3",
            )}
          >
            {t(`state.${status.state}`)}
          </motion.h1>
        </AnimatePresence>
      </div>
      <div className={cn("tabular mt-1.5 text-[40px] leading-none font-semibold tracking-[-0.02em] transition-colors duration-500", connected ? "text-ink" : "text-ink-3/45")}>
        {formatDuration(connected && status.since ? now - status.since : 0)}
      </div>
      <div className="mt-2.5 flex h-5 max-w-full items-center text-[12px]">
        {error ? (
          <span data-selectable className="max-w-[340px] truncate text-danger" title={status.error}>
            {status.error}
          </span>
        ) : connected && status.exitIp ? (
          <span className="flex animate-[fade-in_.3s_ease-out] items-center gap-2 text-ink-3" title={place || t("home.exitIp")}>
            <Flag code={status.exitCountry} size={14} />
            <span data-selectable className="text-ink-2">
              {status.exitIp}
            </span>
          </span>
        ) : connected ? (
          <span className="animate-[breathe_1.4s_ease-in-out_infinite] text-ink-3" aria-label={t("home.detectingIp")}>
            ···
          </span>
        ) : null}
      </div>
    </section>
  );
}

function Telemetry() {
  const t = useT();
  const traffic = useApp((s) => s.traffic);
  const ping = useApp((s) => s.ping);
  const tick = useApp((s) => s.lastTick);
  const connected = useApp((s) => s.status.state === "connected");
  const [probing, setProbing] = useState(false);
  const down = splitSpeed(tick?.down ?? 0);
  const up = splitSpeed(tick?.up ?? 0);
  const lastPing = ping.length ? ping[ping.length - 1].ms : undefined;

  return (
    <section className="relative z-10 w-full shrink-0 pb-3">
      <div className="-mx-4 h-[58px]">
        <TrafficSpark traffic={traffic} ping={ping} active={connected} />
      </div>
      {/* the leaving row keeps its last figures while it fades, so nothing snaps to a dash */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={connected ? "live" : "idle"}
          className="mt-2 grid grid-cols-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: connected ? 1 : 0.4 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
        >
          <Stat icon={<ArrowDown className="text-pink" />} label={t("home.download")} value={connected ? down.value : "—"} unit={connected ? down.unit : ""} sub={connected ? formatBytes(tick?.totalDown ?? 0) : ""} />
          <Stat icon={<ArrowUp className="text-blue" />} label={t("home.upload")} value={connected ? up.value : "—"} unit={connected ? up.unit : ""} sub={connected ? formatBytes(tick?.totalUp ?? 0) : ""} />
          <Stat
            icon={<Activity className="text-violet" />}
            label={t("home.realDelay")}
            value={!connected || lastPing === undefined ? "—" : lastPing === null ? "×" : String(lastPing)}
            unit={connected && typeof lastPing === "number" ? "ms" : ""}
            busy={probing}
            onClick={
              connected
                ? async () => {
                    setProbing(true);
                    await testRealDelay();
                    setProbing(false);
                  }
                : undefined
            }
          />
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

interface StatProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  unit: string;
  /** secondary figure (session total), shown in the tooltip */
  sub?: string;
  busy?: boolean;
  onClick?: () => void;
}

function Stat({ icon, label, value, unit, sub, busy, onClick }: StatProps) {
  const body = (
    <>
      <span className="flex items-baseline gap-1.5">
        <span className={cn("self-center [&>svg]:size-3.5 [&>svg]:stroke-[2.5]", busy && "animate-[breathe_.8s_ease-in-out_infinite]")} aria-hidden>
          {icon}
        </span>
        <span className="tabular text-[17px] leading-none font-medium text-ink">{value}</span>
        {unit && <span className="text-[11px] text-ink-3">{unit}</span>}
      </span>
    </>
  );
  const hint = sub ? `${label} · ${sub}` : label;
  const cls = "flex min-w-0 flex-col items-center rounded-full py-2";
  return onClick ? (
    <button type="button" onClick={onClick} disabled={busy} aria-label={label} title={hint} className={cn(cls, "transition-colors hover:bg-fill")}>
      {body}
    </button>
  ) : (
    <div className={cls} title={hint}>
      {body}
    </div>
  );
}
