import { AnimatePresence, m } from "motion/react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "~/lib/cn";

export function Accordion({ items, className }: { items: { q: string; a: ReactNode }[]; className?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const base = useId();
  return (
    <div className={cn("divide-y divide-[var(--line)] border-y hairline", className)}>
      {items.map((it, i) => {
        const isOpen = open === i;
        const btn = `${base}-b${i}`, panel = `${base}-p${i}`;
        return (
          <div key={i}>
            <h3>
              <button
                id={btn}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panel}
                onClick={() => setOpen(isOpen ? null : i)}
                className="group flex w-full items-center justify-between gap-6 py-5 text-left text-[1.02rem] font-medium transition-colors hover:text-accent"
              >
                <span>{it.q}</span>
                <span className={cn("relative grid size-7 shrink-0 place-items-center rounded-full border hairline transition-transform duration-300 ease-out-soft", isOpen && "rotate-45 border-[var(--line-strong)]")} aria-hidden="true">
                  <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M8 3v10M3 8h10" /></svg>
                </span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <m.div
                  id={panel}
                  role="region"
                  aria-labelledby={btn}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="max-w-[62ch] pb-6 pr-10 leading-relaxed text-muted">{it.a}</div>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
