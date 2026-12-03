import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { formatMoney, useLocale, useT } from "~/lib/i18n";
import type { Loadable, Plan } from "~/lib/types";
import { ButtonLink } from "./button";
import { cn } from "~/lib/cn";

const plural = { ru: new Intl.PluralRules("ru-RU"), en: new Intl.PluralRules("en-US") };
const UNITS = { ru: { one: "день", few: "дня", many: "дней", other: "дня" }, en: { one: "day", other: "days" } } as const;
function dayUnit(n: number, locale: "ru" | "en") {
  const cat = plural[locale].select(n) as string;
  const u = UNITS[locale] as Record<string, string>;
  return u[cat] ?? u.other;
}

export const planName = (p: Plan, locale: "ru" | "en") => (locale === "ru" ? p.name_ru : p.name_en);

/**
 * Duration rail + single price panel. All plans share one dimension (term), so a selector
 * reads better than six near-identical cards. Native radios → arrow-key navigation for free.
 */
export function PricingSelector({ plans, className }: { plans: Plan[]; className?: string }) {
  const t = useT();
  const locale = useLocale();
  const reduce = useReducedMotion();
  const group = useId();
  const initial = plans.find((p) => p.is_featured) ?? plans[Math.min(3, plans.length - 1)];
  const [slug, setSlug] = useState(initial?.slug);
  const plan = plans.find((p) => p.slug === slug) ?? plans[0];
  if (!plan) return null;

  const perDay = plan.duration_days ? Math.round(plan.price_minor / plan.duration_days) : null;
  const desc = locale === "ru" ? plan.description_ru : plan.description_en;

  return (
    <div className={cn("glass glass-lens rounded-[28px] p-2 sm:p-2.5", className)}>
      <div className="relative z-[2] grid gap-2 lg:grid-cols-[1.1fr_1fr]">
        <fieldset className="etched flex rounded-[22px] p-2">
          <legend className="sr-only">{t("pricing.duration")}</legend>
          <div className="grid flex-1 grid-cols-3 grid-rows-2 gap-1.5">
            {plans.map((p) => {
              const checked = p.slug === plan.slug;
              return (
                <label
                  key={p.id}
                  className={cn(
                    "relative flex cursor-pointer flex-col justify-between rounded-2xl px-4 py-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--ring)] has-[:focus-visible]:outline-offset-2",
                    checked ? "text-fg" : "text-muted hover:bg-[var(--accent-soft)] hover:text-fg",
                  )}
                >
                  <input type="radio" name={group} value={p.slug} checked={checked} onChange={() => setSlug(p.slug)} className="sr-only" />
                  {checked && (
                    <m.span
                      layoutId={`${group}-pick`}
                      className="glass glass-strong absolute inset-0 -z-0 rounded-2xl"
                      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 42 }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-[2] flex items-baseline gap-1.5">
                    <span className="text-[1.35rem] font-semibold tracking-tight tabular sm:text-2xl">{p.duration_days ?? "∞"}</span>
                    <span className="text-xs">{p.duration_days ? dayUnit(p.duration_days, locale) : t("pricing.lifetime")}</span>
                  </span>
                  <span className="relative z-[2] mt-3 text-xs tabular text-subtle">{formatMoney(p.price_minor, p.currency, locale)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="flex flex-col justify-between gap-6 rounded-[22px] p-5 sm:p-7" aria-live="polite">
          <div>
            <p className="text-sm text-muted">{planName(plan, locale)}</p>
            <div className="relative mt-2 h-[3.4rem] overflow-hidden sm:h-[4rem]">
              <AnimatePresence mode="popLayout" initial={false}>
                <m.p
                  key={plan.slug}
                  initial={reduce ? { opacity: 0 } : { y: 24, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { y: -24, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="text-[2.75rem] font-semibold leading-none tracking-[-0.04em] tabular sm:text-[3.3rem]"
                >
                  {formatMoney(plan.price_minor, plan.currency, locale)}
                </m.p>
              </AnimatePresence>
            </div>
            <p className="mt-2 text-sm text-subtle tabular">
              {perDay !== null ? t("pricing.perDay", { price: formatMoney(perDay, plan.currency, locale) }) : t("pricing.lifetime")}
            </p>
            {desc && <p className="mt-4 text-sm leading-relaxed text-muted">{desc}</p>}
            {plan.perks.length > 0 && (
              <ul className="mt-4 grid gap-2 text-sm">
                {plan.perks.map((perk, i) => (
                  <li key={i} className="flex gap-2.5 text-muted">
                    <svg viewBox="0 0 16 16" className="mt-0.5 size-4 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" /></svg>
                    {perk[locale]}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <ButtonLink to={`/checkout/${plan.slug}`} size="lg" className="w-full">
              {t("pricing.buy", { plan: planName(plan, locale) })}
            </ButtonLink>
            <p className="mt-3 text-center text-xs text-subtle">{t("pricing.payment")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PricingUnavailable({ state }: { state: Loadable<Plan[]>["state"] }) {
  const t = useT();
  return (
    <div className="etched rounded-[24px] border-dashed p-8 text-center sm:p-12">
      <p className="text-lg font-medium">{t("pricing.unavailable")}</p>
      {state === "unconfigured" && <p className="mt-2 text-sm text-muted">{t("pricing.unavailableHint")}</p>}
      {state === "error" && <p className="mt-2 text-sm text-muted">{t("err.generic")}</p>}
    </div>
  );
}
