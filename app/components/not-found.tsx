import { useT } from "~/lib/i18n";
import { ButtonLink } from "./button";
import { ArrowRightIcon, HoverGroup } from "./icons";

export function NotFound() {
  const t = useT();
  return (
    <main id="main" className="relative grid min-h-[100dvh] place-items-center overflow-hidden px-6">
      <div aria-hidden="true" className="dot-grid absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_center,#000_10%,transparent_65%)]" />
      <div className="relative text-center">
        <p className="kicker">Error · 404</p>
        <p aria-hidden="true" className="mt-4 select-none font-mono text-[clamp(7rem,26vw,15rem)] font-medium leading-none tracking-[-0.08em]">
          404<span className="motion-safe:animate-[blink_1.1s_steps(1)_infinite]">_</span>
        </p>
        <h1 className="mt-6 text-2xl font-semibold sm:text-3xl">{t("nf.title")}</h1>
        <p className="mt-2 text-muted">{t("nf.body")}</p>
        <HoverGroup as="span" className="mt-8 inline-block">
          <ButtonLink to="/">{t("nf.home")} <ArrowRightIcon className="size-4" /></ButtonLink>
        </HoverGroup>
      </div>
    </main>
  );
}
