import { ChevronDown } from "lucide-react";
import { cn } from "../../lib/cn";

interface Props<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
  size?: "sm" | "md";
}

/** Styled native <select> — keyboard and screen-reader friendly for free. */
export function Select<T extends string>({ value, options, onChange, label, className, size = "md" }: Props<T>) {
  return (
    <div className={cn("relative inline-flex", className)}>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className={cn(
          "w-full appearance-none rounded-full bg-fill pr-8 pl-4 text-ink outline-none transition-shadow focus-visible:shadow-[inset_0_0_0_1.5px_var(--accent)] focus-visible:outline-none",
          size === "sm" ? "h-8 text-[12.5px]" : "h-9 text-[13px]",
        )}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-ink-3" aria-hidden />
    </div>
  );
}
