import { cn } from "../../lib/cn";

interface Props {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
  size?: "sm" | "md";
}

export function Switch({ checked, onChange, label, disabled, size = "md" }: Props) {
  const sm = size === "sm";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200 disabled:opacity-40",
        sm ? "h-5 w-9" : "h-6 w-[42px]",
        checked ? "bg-accent" : "bg-line-strong",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute left-[3px] rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.35)] transition-transform duration-200 ease-out",
          sm ? "size-3.5" : "size-[18px]",
          checked && (sm ? "translate-x-4" : "translate-x-[18px]"),
        )}
      />
    </button>
  );
}
