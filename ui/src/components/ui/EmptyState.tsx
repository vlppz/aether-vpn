import type { ReactNode } from "react";

export function EmptyState({ art, title, children }: { art?: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mx-auto flex animate-[fade-in_.3s_ease-out] flex-col items-center px-6 py-10 text-center">
      {art && <div className="mb-4 grid size-14 place-items-center rounded-full bg-fill text-ink-3 [&_svg]:size-6">{art}</div>}
      <h3 className="text-[14px] font-medium text-ink-2">{title}</h3>
      {children && <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{children}</div>}
    </div>
  );
}
