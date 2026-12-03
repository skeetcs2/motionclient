import type { ReactNode } from "react";
import { Container } from "./section";

export function PageHead({ kicker, title, lead, children }: { kicker?: string; title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden pb-10 pt-32 sm:pt-40">
      <Container>
        {kicker && <p className="kicker">{kicker}</p>}
        <h1 className="mt-3 max-w-3xl text-[clamp(2.4rem,6vw,4.2rem)] font-semibold leading-[1.02] tracking-[-0.045em]">{title}</h1>
        {lead && <p className="mt-5 max-w-2xl text-[1.08rem] leading-relaxed text-muted">{lead}</p>}
        {children}
      </Container>
    </section>
  );
}
