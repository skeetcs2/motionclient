import type { ReactNode } from "react";
import { cn } from "~/lib/cn";

export function SectionHead({ kicker, title, lead, id, className, align = "left", index }: {
  kicker: string; title: string; lead?: ReactNode; id?: string; className?: string; align?: "left" | "center"; index?: string;
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      <p className="kicker flex items-center gap-3">
        {index && <span className="text-fg">{index}</span>}
        {index && <span aria-hidden="true" className="h-px w-6 bg-[var(--line-strong)]" />}
        <span>{kicker}</span>
      </p>
      <h2 id={id} className="mt-4 text-[clamp(2rem,4.4vw,3.25rem)] font-semibold leading-[1.02] tracking-[-0.045em]">{title}</h2>
      {lead && <p className="mt-4 text-[1.05rem] leading-relaxed text-muted">{lead}</p>}
    </div>
  );
}

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-8", className)}>{children}</div>;
}
