import type { ReactNode } from "react";
import { cn } from "~/lib/cn";

export function SectionHead({ kicker, title, lead, id, className, align = "left" }: {
  kicker: string; title: string; lead?: ReactNode; id?: string; className?: string; align?: "left" | "center";
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      <p className="kicker">{kicker}</p>
      <h2 id={id} className="mt-3 text-[clamp(1.9rem,4vw,2.9rem)] font-semibold leading-[1.08]">{title}</h2>
      {lead && <p className="mt-4 text-[1.05rem] leading-relaxed text-muted">{lead}</p>}
    </div>
  );
}

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-8", className)}>{children}</div>;
}
