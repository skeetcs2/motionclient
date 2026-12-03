import { cn } from "~/lib/cn";
import { useT } from "~/lib/i18n";
import type { Level } from "~/lib/status.server";

const tone: Record<Level, string> = {
  operational: "bg-ok",
  degraded: "bg-warn",
  partial_outage: "bg-warn",
  major_outage: "bg-bad",
  maintenance: "bg-info",
  unknown: "bg-neutral",
};

export function StatusDot({ level, pulse, className }: { level: Level; pulse?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative inline-flex size-2 shrink-0 rounded-full", tone[level], className)}>
      {pulse && level === "operational" && (
        <span className={cn("absolute inset-0 rounded-full motion-safe:animate-[pulse-dot_2.4s_ease-in-out_infinite]", tone[level])} />
      )}
    </span>
  );
}

export function StatusLabel({ level, className }: { level: Level; className?: string }) {
  const t = useT();
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <StatusDot level={level} />
      {t(`status.level.${level}`)}
    </span>
  );
}
