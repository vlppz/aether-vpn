import { forwardRef, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

/** Borderless filled field; focus shows as an accent ring. */
const field =
  "bg-fill text-ink placeholder:text-ink-3 outline-none transition-shadow duration-150 " +
  "focus:shadow-[inset_0_0_0_1.5px_var(--accent)] focus-visible:outline-none";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: ReactNode;
  trailing?: ReactNode;
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ icon, trailing, invalid, className, ...rest }, ref) {
  return (
    <div className={cn("relative flex items-center", className)}>
      {icon && <span className="pointer-events-none absolute left-3.5 text-ink-3 [&>svg]:size-3.5">{icon}</span>}
      <input
        ref={ref}
        spellCheck={false}
        autoComplete="off"
        className={cn(field, "h-9 w-full rounded-full text-[13px]", icon ? "pl-9" : "pl-4", trailing ? "pr-10" : "pr-4", invalid && "shadow-[inset_0_0_0_1.5px_var(--danger)]")}
        {...rest}
      />
      {trailing && <span className="absolute right-1.5 flex items-center">{trailing}</span>}
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...rest },
  ref,
) {
  return <textarea ref={ref} spellCheck={false} className={cn(field, "w-full resize-none rounded-[20px] px-4 py-3 text-[13px] leading-relaxed", className)} {...rest} />;
});

interface NumberInputProps {
  value: number;
  onCommit: (value: number) => void;
  min: number;
  max: number;
  label: string;
  className?: string;
}

/** Number field that only commits valid values on blur / Enter. */
export function NumberInput({ value, onCommit, min, max, label, className }: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? String(value);
  const n = Number(text);
  const valid = text !== "" && Number.isInteger(n) && n >= min && n <= max;
  const commit = () => {
    if (draft !== null && valid && n !== value) onCommit(n);
    setDraft(null);
  };
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      value={text}
      onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, ""))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") setDraft(null);
      }}
      aria-invalid={!valid}
      className={cn(field, "tabular h-9 w-24 rounded-full px-4 text-right text-[13px]", !valid && "shadow-[inset_0_0_0_1.5px_var(--danger)]", className)}
    />
  );
}

interface TextCommitProps extends Omit<InputProps, "value" | "onChange"> {
  value: string;
  onCommit: (value: string) => void;
}

/** Text field that keeps a local draft and commits on blur / Enter. */
export function CommitInput({ value, onCommit, ...rest }: TextCommitProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <Input
      {...rest}
      value={draft ?? value}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft !== null && draft !== value) onCommit(draft);
        setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") setDraft(null);
      }}
    />
  );
}
