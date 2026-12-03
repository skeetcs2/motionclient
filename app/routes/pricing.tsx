import { Link } from "react-router";
import type { Route } from "./+types/pricing";
import { getSupabase } from "~/lib/supabase.server";
import { getPlans } from "~/lib/catalog.server";
import { PageHead } from "~/components/page-head";
import { Container } from "~/components/section";
import { PricingSelector, PricingUnavailable, planName } from "~/components/pricing";
import { TrialStrip } from "~/components/sections";
import { formatMoney, useLocale, useT } from "~/lib/i18n";

export async function loader({ context }: Route.LoaderArgs) {
  return { plans: await getPlans(getSupabase(context).supabase) };
}
export const meta = () => [{ title: "Pricing · MotionClient" }];

export default function Pricing({ loaderData }: Route.ComponentProps) {
  const t = useT();
  const locale = useLocale();
  const { plans } = loaderData;
  const ready = plans.state === "ready" && plans.data.length > 0 ? plans.data : null;
  return (
    <>
      <PageHead kicker={t("pricing.kicker")} title={t("pricing.title")} lead={t("pricing.lead")} />
      <Container>
        {ready ? <PricingSelector plans={ready} /> : <PricingUnavailable state={plans.state === "ready" ? "unconfigured" : plans.state} />}
        {ready && <TrialStrip className="mt-4" />}

        {ready && (
          <div className="mt-16">
            <h2 className="text-xl font-semibold">{t("pricing.all")}</h2>
            <div className="mt-5 overflow-x-auto rounded-xl border hairline">
              <table className="w-full min-w-[30rem] text-left text-sm">
                <thead className="text-subtle">
                  <tr className="border-b hairline">
                    <th scope="col" className="px-5 py-3.5 font-medium">{t("pricing.duration")}</th>
                    <th scope="col" className="px-5 py-3.5 font-medium">{t("pricing.price")}</th>
                    <th scope="col" className="px-5 py-3.5 font-medium"><span className="sr-only">{t("nav.buy")}</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {ready.map((p) => (
                    <tr key={p.id} className="transition-colors hover:bg-[var(--accent-soft)]">
                      <th scope="row" className="px-5 py-4 font-medium">{p.duration_days ? planName(p, locale) : t("pricing.lifetime")}</th>
                      <td className="px-5 py-4 tabular">
                        {formatMoney(p.price_minor, p.currency, locale)}
                        {p.duration_days && (
                          <span className="ml-2 text-subtle">· {t("pricing.perDay", { price: formatMoney(Math.round(p.price_minor / p.duration_days), p.currency, locale) })}</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link to={`/checkout/${p.slug}`} className="font-medium text-accent underline-offset-4 hover:underline">
                          {t("pricing.buy", { plan: planName(p, locale) })}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Container>
    </>
  );
}
