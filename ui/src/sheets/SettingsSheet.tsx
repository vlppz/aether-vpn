import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronRight, Cpu, Globe, Info, Network, Pipette, Route, ScrollText, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import type { CoreSettings, Language, RoutingPreset, Settings, Theme, TunnelMode } from "../lib/types";
import { ACCENT_SWATCHES, resolveAccent } from "../lib/color";
import { api, openExternal } from "../lib/api";
import { isTauri } from "../lib/env";
import { cn } from "../lib/cn";
import { setUi, useApp, type SettingsRoute } from "../store";
import { attempt, setMode, setPreset, updateSettings } from "../store/actions";
import { useT, type Key } from "../i18n";
import { useIsDark } from "../hooks/useTheme";
import { Logo } from "../components/Logo";
import { Sheet } from "../components/ui/Sheet";
import { Group, SettingRow } from "../components/ui/SettingRow";
import { Switch } from "../components/ui/Switch";
import { Segmented } from "../components/ui/Segmented";
import { Select } from "../components/ui/Select";
import { CommitInput, NumberInput } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { RoutingScreen } from "./RoutingScreen";
import { LogsScreen } from "./LogsScreen";

const set = (mut: (s: Settings) => void, delay = 0) => updateSettings(mut, delay);
const core = (mut: (c: CoreSettings) => void, delay = 0) => updateSettings((s) => mut(s.core), delay);

const SECTIONS: { route: Exclude<SettingsRoute, "root">; title: Key; icon: LucideIcon }[] = [
  { route: "routing", title: "routing.title", icon: Route },
  { route: "general", title: "settings.general", icon: SlidersHorizontal },
  { route: "connection", title: "settings.connection", icon: Network },
  { route: "dns", title: "settings.dns", icon: Globe },
  { route: "core", title: "settings.core", icon: Cpu },
  { route: "logs", title: "logs.title", icon: ScrollText },
  { route: "about", title: "settings.about", icon: Info },
];

const SCREENS: Record<Exclude<SettingsRoute, "root">, () => React.JSX.Element> = {
  routing: RoutingScreen,
  general: General,
  connection: Connection,
  dns: Dns,
  core: Core,
  logs: LogsScreen,
  about: About,
};

/** Opened by the gear in the dock. A menu, and one pushed screen per section. */
export function SettingsSheet() {
  const t = useT();
  const open = useApp((s) => s.sheet === "settings");
  const route = useApp((s) => s.settingsRoute);
  const section = SECTIONS.find((x) => x.route === route);
  const Screen = route === "root" ? Root : SCREENS[route];

  return (
    <Sheet
      open={open}
      onClose={() => setUi({ sheet: null })}
      label={t("settings.title")}
      title={section ? t(section.title) : t("settings.title")}
      onBack={route === "root" ? undefined : () => setUi({ settingsRoute: "root" })}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={route}
          className="flex min-h-0 flex-1 flex-col"
          initial={{ opacity: 0, x: route === "root" ? -14 : 14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
        >
          <Screen />
        </motion.div>
      </AnimatePresence>
    </Sheet>
  );
}

/** Scrollable body shared by the form-like screens. */
function Scroll({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 pt-1 pb-5">{children}</div>;
}

function Toggle({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <SettingRow label={label} hint={hint}>
      <Switch label={label} checked={value} onChange={onChange} />
    </SettingRow>
  );
}

function Root() {
  const t = useT();
  const mode = useApp((s) => s.settings.core.mode);
  const preset = useApp((s) => s.settings.core.routing.preset);
  const busy = useApp((s) => s.status.state === "connecting" || s.status.state === "disconnecting");
  const rules = useApp((s) => s.settings.core.routing.rules.length);
  const logs = useApp((s) => s.logs.length);

  return (
    <Scroll>
      <div className="flex flex-col gap-2">
        <div className="label px-4">{t("home.modeLabel")}</div>
        <Segmented<TunnelMode>
          block
          label={t("home.modeLabel")}
          value={mode}
          onChange={(m) => void setMode(m)}
          disabled={busy}
          options={[
            { value: "proxy", label: t("mode.proxy") },
            { value: "tun", label: t("mode.tun") },
          ]}
        />
      </div>
      <div className="flex flex-col gap-2">
        <div className="label px-4">{t("home.presetLabel")}</div>
        <Segmented<RoutingPreset>
          block
          label={t("home.presetLabel")}
          value={preset}
          onChange={setPreset}
          options={(["global", "smart", "direct"] as const).map((p) => ({ value: p, label: t(`preset.${p}`), title: t(`preset.${p}Desc`) }))}
        />
      </div>
      <nav className="card p-1.5">
        {SECTIONS.map(({ route, title, icon: Icon }) => (
          <button
            key={route}
            type="button"
            onClick={() => setUi({ settingsRoute: route })}
            className="group flex h-12 w-full items-center gap-3 rounded-[16px] pr-3 pl-2 text-left transition-colors hover:bg-hover"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-fill text-ink-2 transition-colors group-hover:text-ink">
              <Icon className="size-4" strokeWidth={1.75} />
            </span>
            <span className="min-w-0 flex-1 truncate text-[13.5px] text-ink">{t(title)}</span>
            {route === "routing" && rules > 0 && <span className="tabular text-[11.5px] text-ink-3">{rules}</span>}
            {route === "logs" && logs > 0 && <span className="tabular text-[11.5px] text-ink-3">{logs.toLocaleString()}</span>}
            <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
          </button>
        ))}
      </nav>
    </Scroll>
  );
}

function General() {
  const t = useT();
  const s = useApp((st) => st.settings);
  return (
    <Scroll>
      <Group>
        <SettingRow label={t("settings.language")}>
          <Segmented<Language>
            size="sm"
            label={t("settings.language")}
            value={s.language}
            onChange={(v) => set((x) => void (x.language = v))}
            options={[
              { value: "en", label: "English" },
              { value: "ru", label: "Русский" },
            ]}
          />
        </SettingRow>
        <SettingRow label={t("settings.theme")}>
          <Segmented<Theme>
            size="sm"
            label={t("settings.theme")}
            value={s.theme}
            onChange={(v) => set((x) => void (x.theme = v))}
            options={[
              { value: "system", label: t("theme.system") },
              { value: "light", label: t("theme.light") },
              { value: "dark", label: t("theme.dark") },
            ]}
          />
        </SettingRow>
        <SettingRow label={t("settings.accent")}>
          <AccentPicker value={s.accent} />
        </SettingRow>
      </Group>
      <Group>
        <Toggle label={t("settings.launchAtLogin")} hint={t("settings.launchAtLoginDesc")} value={s.launchAtLogin} onChange={(v) => set((x) => void (x.launchAtLogin = v))} />
        <Toggle label={t("settings.startMinimized")} hint={t("settings.startMinimizedDesc")} value={s.startMinimized} onChange={(v) => set((x) => void (x.startMinimized = v))} />
        <Toggle label={t("settings.autoConnect")} hint={t("settings.autoConnectDesc")} value={s.autoConnect} onChange={(v) => set((x) => void (x.autoConnect = v))} />
        <Toggle label={t("settings.closeToTray")} hint={t("settings.closeToTrayDesc")} value={s.closeToTray} onChange={(v) => set((x) => void (x.closeToTray = v))} />
      </Group>
    </Scroll>
  );
}

function Connection() {
  const t = useT();
  const s = useApp((st) => st.settings);
  const platform = useApp((st) => st.platform);
  return (
    <Scroll>
      <Group>
        <Toggle label={t("settings.setSystemProxy")} hint={t("settings.setSystemProxyDesc")} value={s.setSystemProxy} onChange={(v) => set((x) => void (x.setSystemProxy = v))} />
        <SettingRow label={t("settings.socksPort")} hint={t("settings.portDesc")}>
          <NumberInput label={t("settings.socksPort")} value={s.core.socksPort} min={1} max={65535} onCommit={(n) => core((c) => void (c.socksPort = n))} />
        </SettingRow>
        <SettingRow label={t("settings.httpPort")} hint={t("settings.portDesc")}>
          <NumberInput label={t("settings.httpPort")} value={s.core.httpPort} min={1} max={65535} onCommit={(n) => core((c) => void (c.httpPort = n))} />
        </SettingRow>
        <Toggle label={t("settings.allowLan")} hint={t("settings.allowLanDesc")} value={s.core.allowLan} onChange={(v) => core((c) => void (c.allowLan = v))} />
        <Toggle label={t("settings.sniffing")} hint={t("settings.sniffingDesc")} value={s.core.sniffing} onChange={(v) => core((c) => void (c.sniffing = v))} />
      </Group>
      <Group title={t("settings.tun")}>
        <SettingRow label={t("settings.tunName")} hint={t("settings.tunNameDesc")}>
          <CommitInput className="w-36" aria-label={t("settings.tunName")} value={s.core.tun.name} onCommit={(v) => v.trim() && core((c) => void (c.tun.name = v.trim()))} />
        </SettingRow>
        <SettingRow label={t("settings.mtu")} hint={t("settings.mtuDesc")}>
          <NumberInput label={t("settings.mtu")} value={s.core.tun.mtu} min={576} max={9000} onCommit={(n) => core((c) => void (c.tun.mtu = n))} />
        </SettingRow>
        <Toggle label={t("settings.ipv6")} hint={t("settings.ipv6Desc")} value={s.core.tun.ipv6} onChange={(v) => core((c) => void (c.tun.ipv6 = v))} />
        {platform === "macos" && (
          <SettingRow label={t("settings.service")} hint={t("settings.serviceDesc")}>
            <Button
              size="sm"
              variant="danger"
              onClick={() =>
                void attempt(async () => {
                  await api.uninstallVpnService();
                  toast.success(t("settings.serviceRemoved"));
                })
              }
            >
              {t("settings.serviceUninstall")}
            </Button>
          </SettingRow>
        )}
      </Group>
    </Scroll>
  );
}

function Dns() {
  const t = useT();
  const dns = useApp((st) => st.settings.core.dns);
  return (
    <Scroll>
      <Group>
        <SettingRow stacked label={t("settings.dnsRemote")} hint={t("settings.dnsRemoteDesc")}>
          <CommitInput aria-label={t("settings.dnsRemote")} value={dns.remote} onCommit={(v) => core((c) => void (c.dns.remote = v.trim()))} />
        </SettingRow>
        <SettingRow stacked label={t("settings.dnsDirect")} hint={t("settings.dnsDirectDesc")}>
          <CommitInput aria-label={t("settings.dnsDirect")} value={dns.direct} onCommit={(v) => core((c) => void (c.dns.direct = v.trim()))} />
        </SettingRow>
        <Toggle label={t("settings.dnsTunDirect")} hint={t("settings.dnsTunDirectDesc")} value={dns.tunDirect} onChange={(v) => core((c) => void (c.dns.tunDirect = v))} />
      </Group>
    </Scroll>
  );
}

function Core() {
  const t = useT();
  const s = useApp((st) => st.settings);
  return (
    <Scroll>
      <Group>
        <SettingRow label={t("settings.logLevel")} hint={t("settings.logLevelDesc")}>
          <Select<CoreSettings["logLevel"]>
            label={t("settings.logLevel")}
            value={s.core.logLevel}
            onChange={(v) => core((c) => void (c.logLevel = v))}
            options={(["debug", "info", "warning", "error", "none"] as const).map((v) => ({ value: v, label: t(`level.${v}`) }))}
          />
        </SettingRow>
        <Toggle label={t("settings.accessLog")} hint={t("settings.accessLogDesc")} value={s.core.accessLog} onChange={(v) => core((c) => void (c.accessLog = v))} />
        <SettingRow stacked label={t("settings.userAgent")} hint={t("settings.userAgentDesc")}>
          <CommitInput
            aria-label={t("settings.userAgent")}
            placeholder={t("settings.userAgentPlaceholder")}
            value={s.userAgent ?? ""}
            onCommit={(v) => set((x) => void (x.userAgent = v.trim() || null))}
          />
        </SettingRow>
      </Group>
    </Scroll>
  );
}

function About() {
  const t = useT();
  const platform = useApp((st) => st.platform);
  const appVersion = useApp((st) => st.appVersion);
  const coreVersion = useApp((st) => st.coreVersion);
  const value = "tabular text-[12.5px] text-ink-2";
  return (
    <Scroll>
      <div className="flex flex-col items-center gap-3 pt-4 pb-2">
        <Logo size={64} />
        <div className="text-[20px] font-medium tracking-[-0.01em] text-ink">Aether</div>
      </div>
      <Group>
        <SettingRow label={t("about.version")}>
          <span className={value}>{appVersion || "—"}</span>
        </SettingRow>
        <SettingRow label={t("about.core")}>
          <span className={cn(value, !coreVersion && "text-danger")}>{coreVersion ?? t("about.notFound")}</span>
        </SettingRow>
        <SettingRow label={t("about.backend")}>
          <span className={value}>
            {isTauri ? t("about.native") : t("about.mock")} · {platform}
          </span>
        </SettingRow>
      </Group>
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => void openExternal("https://github.com/XTLS/Xray-core")}>{t("about.project")}</Button>
        <Button variant="danger" onClick={() => void attempt(() => api.quitApp())}>
          {t("about.quit")}
        </Button>
      </div>
    </Scroll>
  );
}

function AccentPicker({ value }: { value: string }) {
  const t = useT();
  const dark = useIsDark();
  const resolved = resolveAccent(value, dark).accent;
  const custom = !ACCENT_SWATCHES.some((c) => (dark ? c.dark : c.light) === resolved);
  const ring = "shadow-[0_0_0_2px_var(--surface),0_0_0_3.5px_var(--ink)]";
  return (
    <div className="flex items-center gap-2.5" role="radiogroup" aria-label={t("settings.accent")}>
      {ACCENT_SWATCHES.map((c) => {
        const color = dark ? c.dark : c.light;
        const active = color === resolved;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={t(`accent.${c.id}`)}
            title={t(`accent.${c.id}`)}
            onClick={() => updateSettings((s) => void (s.accent = c.light), 0)}
            className={cn("grid size-6 place-items-center rounded-full transition-shadow", active && ring)}
            style={{ background: color }}
          >
            {active && <Check className="size-3" strokeWidth={3} style={{ color: resolveAccent(c.light, dark).fg }} />}
          </button>
        );
      })}
      <label
        title={t("settings.accentCustom")}
        className={cn("relative grid size-6 cursor-pointer place-items-center rounded-full", custom ? ring : "bg-fill text-ink-2 transition-colors hover:bg-line-strong hover:text-ink")}
        style={custom ? { background: resolved } : undefined}
      >
        <input
          type="color"
          aria-label={t("settings.accentCustom")}
          value={custom ? value : resolved}
          onChange={(e) => updateSettings((s) => void (s.accent = e.target.value), 250)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
        {custom ? <Check className="size-3" strokeWidth={3} style={{ color: resolveAccent(value, dark).fg }} /> : <Pipette className="size-3" aria-hidden />}
      </label>
    </div>
  );
}
