import { Link } from "react-router";
import { m, useReducedMotion } from "motion/react";
import { features, pendingFeatureCount, compatibility, faq } from "~/content/product";
import { formatDate, useLocale, useT } from "~/lib/i18n";
import type { Loadable, Plan, Release } from "~/lib/types";
import type { Level } from "~/lib/status.server";
import { FeatureIcon } from "./feature-icon";
import { ClientMockup } from "./client-mockup";
import { ButtonLink } from "./button";
import { Container, SectionHead } from "./section";
import { Reveal } from "./reveal";
import { PricingSelector, PricingUnavailable } from "./pricing";
import { Accordion } from "./accordion";
import { StatusDot } from "./status-badge";

export function Hero({ status }: { status: Level }) {
  const t = useT();
  const reduce = useReducedMotion();
  const rise = (delay: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const } };
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden pb-20 pt-32 sm:pt-40 lg:pb-28">
      <div className="light-field" aria-hidden="true"><span /><span /><span /></div>
      <Container className="grid items-center gap-14 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
        <div>
          <m.div {...rise(0)}>
            <Link to="/status" className="glass glass-thin inline-flex items-center gap-2.5 rounded-full py-1.5 pl-3 pr-3.5 text-xs text-muted transition-colors hover:text-fg">
              <StatusDot level={status} pulse />
              <span className="relative z-[2]">{t("status.pill")}: {t(`status.level.${status}`)}</span>
              <svg viewBox="0 0 16 16" className="relative z-[2] size-3" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 4 4 4-4 4" /></svg>
            </Link>
          </m.div>
          <m.p {...rise(0.06)} className="kicker mt-8">{t("hero.eyebrow")}</m.p>
          <m.h1 {...rise(0.1)} id="hero-title" className="mt-3 text-[clamp(3.1rem,9vw,6.4rem)] font-semibold leading-[0.92] tracking-[-0.055em]">
            Motion<span className="text-muted">Client</span>
          </m.h1>
          <m.p {...rise(0.18)} className="mt-6 max-w-[34rem] text-[1.1rem] leading-relaxed text-muted">
            {t("hero.lead")}
          </m.p>
          <m.div {...rise(0.26)} className="mt-9 flex flex-wrap gap-3">
            <ButtonLink to="/pricing" size="lg">{t("hero.buy")}</ButtonLink>
            <ButtonLink to="/product" size="lg" variant="glass"><span className="relative z-[2]">{t("hero.explore")}</span></ButtonLink>
          </m.div>
        </div>
        <m.div
          initial={reduce ? false : { opacity: 0, y: 30, rotateX: 8 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformPerspective: 1200 }}
        >
          <ClientMockup caption={t("hero.mockup")} />
        </m.div>
      </Container>
    </section>
  );
}

export function Features() {
  const t = useT();
  const locale = useLocale();
  return (
    <section aria-labelledby="features-title" className="py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHead id="features-title" kicker={t("features.kicker")} title={t("features.title")} />
        </div>
        <ol className="border-t hairline">
          {features.map((f, i) => (
            <Reveal as="li" key={f.id} delay={i * 0.05}>
              <div className="group flex items-center gap-5 border-b hairline py-6 sm:gap-7 sm:py-7">
                <span className="w-7 font-mono text-xs text-subtle tabular">{String(i + 1).padStart(2, "0")}</span>
                <span className="glass glass-thin grid size-12 shrink-0 place-items-center rounded-2xl text-accent transition-transform duration-300 ease-out-soft group-hover:-translate-y-0.5 group-hover:rotate-[-4deg]">
                  <FeatureIcon name={f.icon} className="relative z-[2] size-[22px]" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[clamp(1.35rem,2.6vw,1.9rem)] font-semibold tracking-[-0.03em]">{f.name}</h3>
                  {f.description && <p className="mt-1 text-sm text-muted">{f.description[locale]}</p>}
                </div>
              </div>
            </Reveal>
          ))}
          {pendingFeatureCount > 0 && (
            <Reveal as="li" delay={0.2}>
              <div className="flex items-center gap-5 py-6 sm:gap-7 sm:py-7">
                <span className="w-7" />
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-dashed border-[var(--line-strong)] text-sm font-semibold text-muted tabular">
                  +{pendingFeatureCount}
                </span>
                <div>
                  <p className="text-lg font-medium text-muted">{t("features.more", { n: pendingFeatureCount })}</p>
                  <p className="mt-1 text-sm text-subtle">{t("features.moreNote")}</p>
                </div>
              </div>
            </Reveal>
          )}
        </ol>
      </Container>
    </section>
  );
}

export function Showcase({ release }: { release: Loadable<Release | null> }) {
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
    <section aria-labelledby="showcase-title" className="py-20 sm:py-28">
      <Container>
        <SectionHead id="showcase-title" kicker={t("showcase.kicker")} title={t("showcase.title")} />
        <Reveal className="mt-12">
          <dl className="etched grid overflow-hidden rounded-[24px] sm:grid-cols-3">
            {specs.map((s, i) => (
              <div key={s.label} className={i > 0 ? "border-t hairline p-6 sm:border-l sm:border-t-0 sm:p-8" : "p-6 sm:p-8"}>
                <dt className="text-sm text-subtle">{s.label}</dt>
                <dd className={s.muted ? "mt-3 text-lg text-muted" : "mt-3 text-2xl font-semibold tracking-tight tabular"}>{s.value}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
        {changelog && (
          <Reveal className="mt-6">
            <div className="rounded-[24px] border hairline p-6 sm:p-8">
              <h3 className="text-sm font-medium">{t("showcase.changelog")} · {r?.version}</h3>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted">{changelog}</p>
            </div>
          </Reveal>
        )}
      </Container>
    </section>
  );
}

export function PricingSection({ plans, compact }: { plans: Loadable<Plan[]>; compact?: boolean }) {
  const t = useT();
  return (
    <section aria-labelledby="pricing-title" className="relative isolate py-20 sm:py-28">
      <Container>
        <SectionHead id="pricing-title" kicker={t("pricing.kicker")} title={t("pricing.title")} lead={t("pricing.lead")} />
        <Reveal className="mt-12">
          {plans.state === "ready" && plans.data.length > 0 ? (
            <PricingSelector plans={plans.data} />
          ) : (
            <PricingUnavailable state={plans.state === "ready" ? "unconfigured" : plans.state} />
          )}
        </Reveal>
        {compact && plans.state === "ready" && plans.data.length > 0 && (
          <p className="mt-6 text-sm"><Link to="/pricing" className="text-accent underline-offset-4 hover:underline">{t("pricing.all")} →</Link></p>
        )}
      </Container>
    </section>
  );
}

export function FaqPreview() {
  const t = useT();
  const locale = useLocale();
  const items = faq.flatMap((g) => g.items).slice(0, 5).map((i) => ({ q: i.q[locale], a: i.a[locale] }));
  return (
    <section aria-labelledby="faq-title" className="py-20 sm:py-28">
      <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div>
          <SectionHead id="faq-title" kicker={t("faq.kicker")} title={t("faq.title")} />
          <Link to="/faq" className="mt-6 inline-block text-sm text-accent underline-offset-4 hover:underline">{t("faq.all")} →</Link>
        </div>
        <Accordion items={items} />
      </Container>
    </section>
  );
}
