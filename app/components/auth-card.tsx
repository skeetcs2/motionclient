import type { ReactNode } from "react";
import { LogoMark } from "./logo";

export function AuthCard({ title, lead, children, footer }: { title: string; lead?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="relative isolate grid min-h-[100dvh] place-items-center overflow-hidden px-4 pb-16 pt-28">
      <div className="light-field" aria-hidden="true"><span /><span /></div>
      <div className="w-full max-w-[26rem]">
        <div className="glass glass-strong rounded-[28px] p-6 sm:p-9">
          <div className="relative z-[2]">
            <LogoMark className="size-9" />
            <h1 className="mt-6 text-[1.75rem] font-semibold tracking-[-0.03em]">{title}</h1>
            {lead && <p className="mt-2 text-sm leading-relaxed text-muted">{lead}</p>}
            <div className="mt-7">{children}</div>
          </div>
        </div>
        {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
      </div>
    </section>
  );
}
