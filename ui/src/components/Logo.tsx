import { useId } from "react";

/**
 * Aether mark: the limb of the eclipse, a ring of light that swells on the
 * side the light comes from. Pink that only leans towards violet; `mono` draws
 * it in currentColor instead.
 * Same geometry as assets/icon.svg and the tray icons.
 */
export function Logo({ size = 18, className, mono }: { size?: number; className?: string; mono?: boolean }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden>
      {!mono && (
        <defs>
          {/* the vector runs well past the mark, so only the first half of the blend is ever seen */}
          <linearGradient id={id} x1="26" y1="6" x2="-14" y2="46" gradientUnits="userSpaceOnUse">
            <stop stopColor="var(--grad-b)" />
            <stop offset="1" stopColor="var(--grad-a)" />
          </linearGradient>
        </defs>
      )}
      <path fill={mono ? "currentColor" : `url(#${id})`} fillRule="evenodd" d="M16 2a14 14 0 1 0 0 28 14 14 0 0 0 0-28Zm-1 3.4a11.4 11.4 0 1 1 0 22.8 11.4 11.4 0 0 1 0-22.8Z" />
    </svg>
  );
}
