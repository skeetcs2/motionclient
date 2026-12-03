import type { ReactNode } from "react";
import { cn } from "~/lib/cn";
import { useT } from "~/lib/i18n";

export function Panel({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[22px] border hairline p-5 sm:p-6", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-4">
          {title && <h2 className="text-sm font-medium text-muted">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const orderTone: Record<string, string> = {
  pending: "text-warn bg-warn/12",
  awaiting_confirmation: "text-info bg-info/12",
  paid: "text-ok bg-ok/12",
  cancelled: "text-muted bg-[var(--line)]",
  expired: "text-muted bg-[var(--line)]",
  refunded: "text-muted bg-[var(--line)]",
  confirmed: "text-ok bg-ok/12",
  failed: "text-bad bg-bad/12",
  open: "text-warn bg-warn/12",
  in_progress: "text-info bg-info/12",
  resolved: "text-ok bg-ok/12",
  closed: "text-muted bg-[var(--line)]",
};

export function Pill({ status, label }: { status: string; label: string }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", orderTone[status] ?? "bg-[var(--line)] text-muted")}>{label}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-[var(--line-strong)] px-4 py-6 text-center text-sm text-subtle">{children}</p>;
}

/** Remaining-time ring; fraction is computed on the server. */
export function TimeRing({ fraction, label }: { fraction: number; label: string }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 64 64" className="size-20 -rotate-90" role="img" aria-label={label}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--line-strong)" strokeWidth="5" />
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - fraction)} className="transition-[stroke-dashoffset] duration-700 ease-out-soft" />
    </svg>
  );
}

export function SchemaNotice() {
  const t = useT();
  return <p className="rounded-xl border border-warn/30 bg-warn/10 px-4 py-3 text-sm text-warn">{t("dash.schemaMissing")}</p>;
}
