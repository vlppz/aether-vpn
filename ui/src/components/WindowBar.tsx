import { Minus, X } from "lucide-react";
import { windowControls } from "../lib/api";
import { useApp } from "../store";
import { useT } from "../i18n";

/**
 * The strip at the top of the window: always on top, always draggable.
 * macOS draws its own traffic lights here; elsewhere the window has no frame,
 * so the two controls a fixed-size window needs are drawn on the right.
 */
export function WindowBar() {
  const t = useT();
  const mac = useApp((s) => s.platform === "macos");
  return (
    <header data-tauri-drag-region className="fixed inset-x-0 top-0 z-[90] flex h-[var(--bar-h)] items-center justify-end gap-1 px-3">
      {!mac && (
        <>
          <WinButton label={t("titlebar.minimize")} onClick={() => void windowControls.minimize()}>
            <Minus className="size-3.5" strokeWidth={2} />
          </WinButton>
          <WinButton label={t("titlebar.close")} onClick={() => void windowControls.close()} danger>
            <X className="size-3.5" strokeWidth={2} />
          </WinButton>
        </>
      )}
    </header>
  );
}

function WinButton({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid size-7 place-items-center rounded-full bg-fill text-ink-3 transition-colors ${danger ? "hover:bg-danger hover:text-white" : "hover:bg-line-strong hover:text-ink"}`}
    >
      {children}
    </button>
  );
}
