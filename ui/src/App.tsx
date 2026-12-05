import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { RefreshCw } from "lucide-react";
import { useApp } from "./store";
import { bootstrap } from "./store/actions";
import { useThemeEffect, useIsDark } from "./hooks/useTheme";
import { useGlobalShortcuts } from "./hooks/useGlobalShortcuts";
import { useDropImport } from "./hooks/useDropImport";
import { useT } from "./i18n";
import { WindowBar } from "./components/WindowBar";
import { CommandPalette } from "./components/CommandPalette";
import { ImportDialog } from "./components/ImportDialog";
import { DropOverlay } from "./components/DropOverlay";
import { Logo } from "./components/Logo";
import { Button } from "./components/ui/Button";
import { Main } from "./screens/Main";
import { ServersSheet } from "./sheets/ServersSheet";
import { SettingsSheet } from "./sheets/SettingsSheet";

/**
 * One small window: the main screen, and two sheets that slide over it
 * (servers & subscriptions from the dock's blob, settings from its gear).
 */
export default function App() {
  const ready = useApp((s) => s.ready);
  const dark = useIsDark();
  const dragging = useDropImport();
  useThemeEffect();
  useGlobalShortcuts();

  useEffect(() => {
    void bootstrap();
  }, []);

  return (
    <MotionConfig reducedMotion="user" transition={{ type: "tween", duration: 0.16, ease: "easeOut" }}>
      <WindowBar />
      {ready ? <Main /> : <Splash />}
      <ServersSheet />
      <SettingsSheet />
      <CommandPalette />
      <ImportDialog />
      <DropOverlay visible={dragging} />
      <Toaster
        theme={dark ? "dark" : "light"}
        position="top-center"
        offset={{ top: 50 }}
        mobileOffset={{ top: 50, left: 12, right: 12 }}
        gap={8}
        visibleToasts={2}
        toastOptions={{
          style: {
            background: "var(--raised)",
            color: "var(--ink)",
            fontSize: "13px",
          },
        }}
      />
    </MotionConfig>
  );
}

function Splash() {
  const t = useT();
  const bootError = useApp((s) => s.bootError);
  return (
    <div className="grid h-full place-items-center px-6">
      <div className="flex animate-[fade-in_.4s_ease-out] flex-col items-center gap-5 text-center text-ink">
        <Logo size={56} className={bootError ? undefined : "animate-[breathe_1.6s_ease-in-out_infinite]"} />
        {bootError && (
          <>
            <div className="text-[13.5px] text-ink-2">{t("boot.error")}</div>
            <code data-selectable className="max-w-full rounded-[16px] bg-fill px-4 py-2.5 font-mono text-[12px] break-words text-danger">
              {bootError}
            </code>
            <Button variant="primary" icon={<RefreshCw />} onClick={() => void bootstrap()}>
              {t("common.retry")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
