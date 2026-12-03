import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "~/lib/cn";
import { useT, type MessageKey } from "~/lib/i18n";

type FieldProps = {
  label: string;
  name: string;
  error?: MessageKey;
  hint?: string;
  className?: string;
};

export function Field({ label, name, error, hint, className, ...input }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const t = useT();
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <input id={id} name={name} className="field" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-subtle">{hint}</p>}
      {error && <p id={`${id}-err`} className="text-xs font-medium text-bad" role="alert">{t(error)}</p>}
    </div>
  );
}

export function TextArea({ label, name, error, hint, className, ...input }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const t = useT();
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <textarea id={id} name={name} className="field min-h-32 resize-y leading-relaxed" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-subtle">{hint}</p>}
      {error && <p id={`${id}-err`} className="text-xs font-medium text-bad" role="alert">{t(error)}</p>}
    </div>
  );
}

export function FormAlert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-4 py-3 text-sm",
        tone === "error" && "border-bad/30 bg-bad/10 text-bad",
        tone === "success" && "border-ok/30 bg-ok/10 text-ok",
        tone === "info" && "border-[var(--line-strong)] bg-[var(--accent-soft)] text-fg",
      )}
    >
      {children}
    </div>
  );
}
