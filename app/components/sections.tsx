import { Link } from "react-router";
import { m, useReducedMotion } from "motion/react";
import { features, pendingFeatureCount, compatibility, faq } from "~/content/product";
import { ASCII_RECIPE } from "~/content/ascii-recipe";
import { formatDate, formatMoney, useLocale, useT } from "~/lib/i18n";
import { useRootData } from "~/lib/root-data";
import type { Loadable, Plan, Release } from "~/lib/types";
import type { Level } from "~/lib/status.server";
import { FeatureIcon } from "./feature-icon";
import { ArrowRightIcon, ClockIcon, HoverGroup } from "./icons";
import { AsciiArt } from "./ascii-art";
import { ButtonLink } from "./button";
import { Container, SectionHead } from "./section";
import { Reveal } from "./reveal";
import { PricingSelector, PricingUnavailable } from "./pricing";
import { Accordion } from "./accordion";
import { StatusDot } from "./status-badge";
import { cn } from "~/lib/cn";

const HERO_FOCUS: [number, number] = [0.4, 0.45];

export function trialHref(signedIn: boolean) {
  return signedIn ? "/dashboard#trial" : "/register";
}

export function Hero({ status, fromPrice }: { status: Level; fromPrice: number | null }) {
  const t = useT();
  const locale = useLocale();
  const { viewer } = useRootData();
  const reduce = useReducedMotion();
  const rise = (delay: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] as const } };

  const meta = [
    fromPrice !== null ? t("hero.meta.from", { price: formatMoney(fromPrice, "RUB", locale) }) : null,
    t("hero.meta.trial"),
    t("hero.meta.funpay"),
    t("hero.meta.support"),
  ].filter(Boolean) as string[];

  return (
    <section aria-labelledby="hero-title" className="relative isolate flex min-h-[100svh] flex-col overflow-hidden">
      {/* ASCII art: framed to the top 78% and dissolved into the page colour */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-[58%] [mask-image:linear-gradient(to_bottom,transparent_0%,#000_18%,#000_50%,transparent_100%)] sm:h-[88%] sm:[mask-image:linear-gradient(to_bottom,transparent_0%,#000_22%,#000_55%,transparent_100%)]"
      >
        <AsciiArt src="/art/creation-of-adam.jpg" recipe={ASCII_RECIPE} focus={HERO_FOCUS} className="size-full" />
      </div>
      {/* Legibility scrim behind the headline */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[55%] bg-gradient-to-t from-[var(--bg)] via-[color-mix(in_oklch,var(--bg)_70%,transparent)] to-transparent" />

      <Container className="mt-auto pb-10 pt-40 sm:pb-14">
        <m.div {...rise(0.05)}>
          <Link to="/status" className="inline-flex items-center gap-2.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] py-1.5 pl-3 pr-3.5 font-mono text-[0.7rem] uppercase tracking-[0.06em] text-muted backdrop-blur-md transition-colors hover:text-fg">
            <StatusDot level={status} pulse />
            <span>{t("status.pill")} · {t(`status.level.${status}`)}</span>
          </Link>
        </m.div>
        <m.h1
          {...rise(0.12)}
          id="hero-title"
          className="mt-6 text-[clamp(3.6rem,13.5vw,11.5rem)] font-semibold leading-[0.84] tracking-[-0.065em]"
        >
          Motion<span className="text-muted">Client</span>
        </m.h1>
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
          <m.p {...rise(0.2)} className="max-w-[36rem] text-[1.12rem] leading-relaxed text-muted">
            {t("hero.lead")}
          </m.p>
          <m.div {...rise(0.28)} className="flex flex-wrap gap-3">
            <HoverGroup as="span">
              <ButtonLink to="/pricing" size="lg">
                {t("hero.buy")}
                <ArrowRightIcon className="size-4" />
              </ButtonLink>
            </HoverGroup>
            <HoverGroup as="span">
              <ButtonLink to={trialHref(!!viewer)} size="lg" variant="glass">
                <ClockIcon className="size-4" />
                {t("hero.trial")}
              </ButtonLink>
            </HoverGroup>
          </m.div>
        </div>
      </Container>

      <div className="border-t hairline">
        <Container>
          <ul className="grid grid-cols-2 font-mono text-[0.7rem] uppercase tracking-[0.06em] text-subtle sm:grid-cols-4">
            {meta.map((item, i) => (
              <li key={item} className={cn("flex items-center gap-3 py-4", i % 2 === 1 && "pl-4 sm:pl-0", i > 0 && "sm:border-l sm:pl-5 hairline")}>
                <span className="text-fg">{String(i + 1).padStart(2, "0")}</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Container>
      </div>
    </section>
  );
}

export function Features({ index = "01" }: { index?: string }) {
  const t = useT();
  const locale = useLocale();
  return (
    <section aria-labelledby="features-title" className="py-20 sm:py-32">
      <Container>
        <SectionHead id="features-title" index={index} kicker={t("features.kicker")} title={t("features.title")} />
        <ol className="mt-14 grid border-l border-t hairline sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f, i) => (
            <Reveal as="li" key={f.id} delay={i * 0.06} className="border-b border-r hairline">
              <HoverGroup className="group relative flex h-full min-h-44 flex-col justify-between p-6 sm:min-h-60 transition-colors duration-300 hover:bg-[var(--accent-soft)] sm:p-7">
                <div className="flex items-start justify-between">
                  <span className="font-mono text-xs text-subtle tabular">{String(i + 1).padStart(2, "0")}</span>
                  <FeatureIcon name={f.icon} className="size-7 text-fg" />
                </div>
                <div>
                  <h3 className="text-[clamp(1.4rem,2.2vw,1.75rem)] font-semibold tracking-[-0.035em]">{f.name}</h3>
                  {f.description && <p className="mt-2 text-sm leading-relaxed text-muted">{f.description[locale]}</p>}
                </div>
              </HoverGroup>
            </Reveal>
          ))}
          {pendingFeatureCount > 0 && (
            <Reveal as="li" delay={0.25} className="border-b border-r hairline sm:col-span-2 lg:col-span-4">
              <div className="flex items-center justify-between gap-6 p-6 sm:p-7">
                <p className="text-lg font-medium text-muted">{t("features.more", { n: pendingFeatureCount })}</p>
                <span className="font-mono text-sm text-fg tabular">+{String(pendingFeatureCount).padStart(2, "0")}</span>
              </div>
            </Reveal>
          )}
        </ol>
      </Container>
    </section>
  );
}

export function Showcase({ release, index = "02" }: { release: Loadable<Release | null>; index?: string }) {
  const t = useT();
  const locale = useLocale();
  const r = release.state === "ready" ? release.data : null;
  const changelog = r ? (locale === "ru" ? r.changelog_ru : r.changelog_en) : "";
  const specs = [
    { label: t("showcase.version"), value: r ? r.version : t("showcase.notPublished"), muted: !r },
    { label: t("showcase.updated"), value: r ? formatDate(r.published_at, locale) : "—", muted: !r },
    { label: t("showcase.compat"), value: compatibility?.[locale] ?? t("showcase.tbd"), muted: !compatibility },
  ];
  return (
    <section aria-labelledby="showcase-title" className="border-t py-20 hairline sm:py-32">
      <Container>
        <SectionHead id="showcase-title" index={index} kicker={t("showcase.kicker")} title={t("showcase.title")} />
        <Reveal className="mt-14">
          <dl className="grid border-l border-t hairline sm:grid-cols-3">
            {specs.map((s) => (
              <div key={s.label} className="border-b border-r p-6 hairline sm:p-7">
                <dt className="kicker">{s.label}</dt>
                <dd className={s.muted ? "mt-6 text-lg text-muted" : "mt-6 text-3xl font-semibold tracking-tight tabular"}>{s.value}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
        {changelog && (
          <Reveal className="mt-6">
            <div className="border p-6 hairline sm:p-8">
              <h3 className="kicker">{t("showcase.changelog")} · {r?.version}</h3>
              <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted">{changelog}</p>
            </div>
          </Reveal>
        )}
      </Container>
    </section>
  );
}

export function TrialStrip({ className }: { className?: string }) {
  const t = useT();
  const { viewer } = useRootData();
  return (
    <HoverGroup className={cn("ticks flex flex-col gap-5 border p-6 hairline sm:flex-row sm:items-center sm:justify-between sm:p-7", className)}>
      <div className="flex items-start gap-4">
        <ClockIcon className="mt-0.5 size-6 shrink-0" />
        <div>
          <p className="text-lg font-semibold tracking-[-0.02em]">{t("trial.title")}</p>
          <p className="mt-1 text-sm text-muted">{t("trial.lead")}</p>
        </div>
      </div>
      <ButtonLink to={trialHref(!!viewer)} variant="glass" className="shrink-0">
        {t("trial.cta")}
        <ArrowRightIcon className="size-4" />
      </ButtonLink>
    </HoverGroup>
  );
}

export function PricingSection({ plans, compact, index = "03" }: { plans: Loadable<Plan[]>; compact?: boolean; index?: string }) {
  const t = useT();
  const ready = plans.state === "ready" && plans.data.length > 0;
  return (
    <section aria-labelledby="pricing-title" className="relative isolate border-t py-20 hairline sm:py-32">
      <Container>
        <SectionHead id="pricing-title" index={index} kicker={t("pricing.kicker")} title={t("pricing.title")} lead={t("pricing.lead")} />
        <Reveal className="mt-14">
          {ready ? <PricingSelector plans={plans.data} /> : <PricingUnavailable state={plans.state === "ready" ? "unconfigured" : plans.state} />}
        </Reveal>
        {ready && (
          <Reveal className="mt-4" delay={0.1}>
            <TrialStrip />
          </Reveal>
        )}
        {compact && ready && (
          <HoverGroup as="span" className="mt-8 inline-block">
            <Link to="/pricing" className="inline-flex items-center gap-2 text-sm text-muted underline-offset-4 hover:text-fg">
              {t("pricing.all")} <ArrowRightIcon className="size-4" />
            </Link>
          </HoverGroup>
        )}
      </Container>
    </section>
  );
}

export function FaqPreview({ index = "04" }: { index?: string }) {
  const t = useT();
  const locale = useLocale();
  const items = faq.flatMap((g) => g.items).slice(0, 5).map((i) => ({ q: i.q[locale], a: i.a[locale] }));
  return (
    <section aria-labelledby="faq-title" className="border-t py-20 hairline sm:py-32">
      <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div>
          <SectionHead id="faq-title" index={index} kicker={t("faq.kicker")} title={t("faq.title")} />
          <HoverGroup as="span" className="mt-8 inline-block">
            <Link to="/faq" className="inline-flex items-center gap-2 text-sm text-muted hover:text-fg">
              {t("faq.all")} <ArrowRightIcon className="size-4" />
            </Link>
          </HoverGroup>
        </div>
        <Accordion items={items} />
      </Container>
    </section>
  );
}
