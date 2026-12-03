import { m, useReducedMotion } from "motion/react";
import { useT } from "~/lib/i18n";
import { ButtonLink } from "./button";
import { LogoMark } from "./logo";

export function NotFound() {
  const t = useT();
  const reduce = useReducedMotion();
  return (
    <main id="main" className="relative grid min-h-[100dvh] place-items-center overflow-hidden px-6">
      <div className="light-field" aria-hidden="true"><span /><span /><span /></div>
      <div className="relative text-center">
        <div className="relative mx-auto w-fit">
          <p aria-hidden="true" className="select-none text-[clamp(8rem,28vw,17rem)] font-semibold leading-none tracking-[-0.07em] text-fg/90">
            404
          </p>
          {/* Glass lens drifting over the numerals: refracts the "0" behind it */}
          <m.div
            aria-hidden="true"
            className="glass glass-lens absolute left-1/2 top-1/2 size-[clamp(6rem,17vw,10.5rem)] -translate-x-1/2 -translate-y-1/2 rounded-full [--g-blur:10px]"
            initial={reduce ? false : { scale: 0.6, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1, x: ["-50%", "-38%", "-62%", "-50%"], y: ["-50%", "-58%", "-44%", "-50%"] }}
            transition={reduce ? { duration: 0 } : { scale: { duration: 0.7, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.5 }, x: { duration: 14, repeat: Infinity, ease: "easeInOut" }, y: { duration: 14, repeat: Infinity, ease: "easeInOut" } }}
          >
            <div className="grid size-full place-items-center"><LogoMark className="size-9 opacity-70" /></div>
          </m.div>
        </div>
        <h1 className="mt-6 text-2xl font-semibold sm:text-3xl">{t("nf.title")}</h1>
        <p className="mt-2 text-muted">{t("nf.body")}</p>
        <ButtonLink to="/" className="mt-8">{t("nf.home")}</ButtonLink>
      </div>
    </main>
  );
}
