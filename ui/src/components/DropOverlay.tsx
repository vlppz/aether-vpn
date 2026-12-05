import { AnimatePresence, motion } from "motion/react";
import { Download } from "lucide-react";
import { useT } from "../i18n";

export function DropOverlay({ visible }: { visible: boolean }) {
  const t = useT();
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="pointer-events-none fixed inset-0 z-[80] grid place-items-center bg-bg/85 p-3 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
        >
          <div className="absolute inset-3 rounded-[30px] border-2 border-dashed border-accent/60" />
          <div className="relative flex flex-col items-center gap-4 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-accent text-accent-fg">
              <Download className="size-7" strokeWidth={1.75} />
            </span>
            <div className="text-[17px] font-medium text-ink" title={t("drop.body")}>
              {t("drop.title")}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
