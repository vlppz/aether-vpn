import { create } from "zustand";
import { defaultSettings } from "../lib/defaults";
import type { ConnectionStatus, LogLine, Platform, ServerView, Settings, Subscription, TrafficTick } from "../lib/types";
import type { PingSample, TrafficSample } from "./reducers";

/** The two panels that slide over the main screen. */
export type Sheet = "servers" | "settings";
export type ServersTab = "servers" | "subscriptions";
/** Screens of the settings sheet; "root" is its menu. */
export type SettingsRoute = "root" | "routing" | "general" | "connection" | "dns" | "core" | "logs" | "about";

export interface AppState {
  ready: boolean;
  bootError: string | null;

  // mirrored from the backend snapshot
  servers: ServerView[];
  subscriptions: Subscription[];
  selectedId: string | null;
  settings: Settings;
  platform: Platform;
  appVersion: string;
  coreVersion: string | null;

  status: ConnectionStatus;
  traffic: TrafficSample[];
  lastTick: TrafficTick | null;
  /** live real delay of the active tunnel */
  ping: PingSample[];
  logs: LogLine[];
  /** server ids with a ping in flight */
  pinging: Record<string, true>;
  /** subscription ids being refreshed */
  refreshing: Record<string, true>;

  // UI-only
  sheet: Sheet | null;
  serversTab: ServersTab;
  settingsRoute: SettingsRoute;
  paletteOpen: boolean;
  importOpen: boolean;
}

function guessPlatform(): Platform {
  // `?platform=windows` previews another platform's chrome in the browser demo
  const forced = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("platform");
  if (forced === "macos" || forced === "windows" || forced === "linux") return forced;
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  if (/Mac/i.test(ua)) return "macos";
  if (/Win/i.test(ua)) return "windows";
  return "linux";
}

export const useApp = create<AppState>()(() => ({
  ready: false,
  bootError: null,
  servers: [],
  subscriptions: [],
  selectedId: null,
  settings: defaultSettings(),
  platform: guessPlatform(),
  appVersion: "",
  coreVersion: null,
  status: { state: "disconnected", mode: "proxy" },
  traffic: [],
  lastTick: null,
  ping: [],
  logs: [],
  pinging: {},
  refreshing: {},
  sheet: null,
  serversTab: "servers",
  settingsRoute: "root",
  paletteOpen: false,
  importOpen: false,
}));

export const setUi = (patch: Partial<Pick<AppState, "sheet" | "serversTab" | "settingsRoute" | "paletteOpen" | "importOpen">>) =>
  useApp.setState(patch);

/** Places a shortcut or the command palette can jump to, in ⌘1–⌘6 order. */
export const DESTINATIONS = ["home", "servers", "subscriptions", "routing", "logs", "settings"] as const;
export type Destination = (typeof DESTINATIONS)[number];

export function goTo(dest: Destination): void {
  if (dest === "home") setUi({ sheet: null });
  else if (dest === "servers" || dest === "subscriptions") setUi({ sheet: "servers", serversTab: dest });
  else setUi({ sheet: "settings", settingsRoute: dest === "settings" ? "root" : dest });
}

export const selectSelectedServer = (s: AppState): ServerView | undefined =>
  s.servers.find((x) => x.id === s.selectedId);

export function isDark(theme: Settings["theme"]): boolean {
  if (theme === "system") return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
  return theme === "dark";
}
