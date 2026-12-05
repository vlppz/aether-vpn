import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "../../lib/cn";
import { useT } from "../../i18n";
import { useFocusTrap } from "../../hooks/useFocusTrap";
import { IconButton } from "./Button";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/** Centered modal card. */
export function Dialog({ open, onClose, title, children, footer, className }: DialogProps) {
  const t = useT();
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(open, panel, onClose);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center px-3 pt-[var(--bar-h)] pb-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
        >
          <div className="absolute inset-0 bg-[var(--scrim)] backdrop-blur-[6px]" onClick={onClose} aria-hidden />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            tabIndex={-1}
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: "spring", stiffness: 480, damping: 34 }}
            className={cn("float relative flex max-h-full w-full flex-col rounded-[28px] outline-none", className)}
          >
            <div className="flex items-center gap-3 pt-4 pr-3 pl-5">
              <h2 id={titleId} className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">
                {title}
              </h2>
              <IconButton label={t("common.close")} size="sm" onClick={onClose} tooltip={false}>
                <X />
              </IconButton>
            </div>
            <div className="min-h-0 overflow-y-auto px-5 pt-3 pb-5">{children}</div>
            {footer && <div className="flex justify-end gap-2 px-5 pb-5">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
