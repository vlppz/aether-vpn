import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, X } from "lucide-react";
import { useT } from "../../i18n";
import { IconButton } from "./Button";
import { useFocusTrap } from "../../hooks/useFocusTrap";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** accessible name */
  label: string;
  /** shown in the header; pass `header` instead for custom content such as tabs */
  title?: ReactNode;
  header?: ReactNode;
  /** shows a back arrow in place of nothing on the left */
  onBack?: () => void;
  actions?: ReactNode;
  children: ReactNode;
}

/**
 * A panel that slides up over the main screen and fills the window below the
 * title strip, which stays free for the traffic lights and for dragging.
 */
export function Sheet({ open, onClose, label, title, header, onBack, actions, children }: SheetProps) {
  const t = useT();
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(open, panel, onClose);

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-40">
          <motion.div
            className="absolute inset-0 bg-[var(--scrim)]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={title ? undefined : label}
            aria-labelledby={title ? titleId : undefined}
            tabIndex={-1}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%", transition: { type: "tween", duration: 0.2, ease: "easeIn" } }}
            transition={{ type: "spring", stiffness: 420, damping: 40, mass: 0.9 }}
            className="absolute inset-x-0 top-[var(--bar-h)] bottom-0 flex flex-col rounded-t-[30px] bg-surface shadow-[0_-18px_50px_rgb(0_0_0/0.45),inset_0_1px_0_var(--line)] outline-none"
          >
            <div className="flex h-[58px] shrink-0 items-center gap-1 px-3">
              {onBack && (
                <IconButton label={t("common.back")} onClick={onBack} tooltip={false}>
                  <ChevronLeft />
                </IconButton>
              )}
              <div className="flex min-w-0 flex-1 items-center">
                {header ?? (
                  <h2 id={titleId} className={onBack ? "truncate pl-1 text-[15px] font-medium text-ink" : "truncate pl-3 text-[15px] font-medium text-ink"}>
                    {title}
                  </h2>
                )}
              </div>
              {actions}
              <IconButton label={t("common.close")} onClick={onClose} tooltip={false}>
                <X />
              </IconButton>
            </div>
            <div className="flex min-h-0 flex-1 flex-col">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
