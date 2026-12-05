import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

interface Props {
  label: ReactNode;
  /** longer explanation; kept out of sight as a hover tooltip */
  hint?: string;
  children: ReactNode;
  /** put the control on its own line (wide text fields) */
  stacked?: boolean;
  className?: string;
}

export function SettingRow({ label, hint, children, stacked, className }: Props) {
  return (
    <div title={hint} className={cn("flex gap-3 py-2.5", stacked ? "flex-col" : "min-h-[52px] items-center", className)}>
      <div className="min-w-0 flex-1 truncate text-[13.5px] text-ink">{label}</div>
      <div className={cn("flex items-center gap-2", stacked ? "w-full [&>*]:w-full" : "shrink-0")}>{children}</div>
    </div>
  );
}

/** A caption and a borderless filled block of rows. */
export function Group({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      {(title || actions) && (
        <div className="mb-2 flex min-h-7 items-center gap-2 px-4">
          <h3 className="label flex-1">{title}</h3>
          {actions}
        </div>
      )}
      <div className="card divide-y divide-line px-4">{children}</div>
    </section>
  );
}
