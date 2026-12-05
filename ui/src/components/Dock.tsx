import { ChevronsUpDown, Plus, Settings2 } from "lucide-react";
import { stripFlag } from "../lib/flags";
import { goTo, selectSelectedServer, useApp } from "../store";
import { useT } from "../i18n";
import { Flag } from "./ui/Flag";
import { IconButton } from "./ui/Button";

/** The footer — the one outlined block in the app: the server "blob" and settings. */
export function Dock() {
  const t = useT();
  const server = useApp(selectSelectedServer);
  const empty = useApp((s) => s.servers.length === 0);
  return (
    <footer className="relative z-10 flex h-[62px] w-full shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-bg/40 p-1.5 backdrop-blur-md">
      <button
        type="button"
        onClick={() => goTo("servers")}
        aria-label={t("home.change")}
        className="group flex h-full min-w-0 flex-1 items-center gap-3 rounded-full bg-fill pr-3.5 pl-4 text-left transition-colors hover:bg-line-strong"
      >
        {server ? (
          <>
            <Flag code={server.country} size={20} />
            <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-ink">{stripFlag(server.name)}</span>
          </>
        ) : (
          <>
            <Plus className="size-4 shrink-0 text-ink-3" />
            <span className="min-w-0 flex-1 truncate text-[14px] text-ink-2">{empty ? t("servers.import") : t("home.change")}</span>
          </>
        )}
        <ChevronsUpDown className="size-4 shrink-0 text-ink-3 transition-colors group-hover:text-ink" aria-hidden />
      </button>
      <IconButton label={t("nav.settings")} size="lg" onClick={() => goTo("settings")} tooltip={false}>
        <Settings2 />
      </IconButton>
    </footer>
  );
}
