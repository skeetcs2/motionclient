import { Form, Link, data, redirect, useNavigation, useSearchParams } from "react-router";
import type { Route } from "./+types/overview";
import { requireViewer } from "~/lib/supabase.server";
import { getOverview, rpcErrorKey } from "~/lib/account.server";
import { Empty, Panel, Pill, SchemaNotice, TimeRing } from "~/components/dash";
import { Button, ButtonLink } from "~/components/button";
import { GiftIcon, HoverGroup } from "~/components/icons";
import { FormAlert } from "~/components/form";
import { formatDate, formatMoney, useLocale, useT, type MessageKey } from "~/lib/i18n";

export async function loader({ context, request }: Route.LoaderArgs) {
  const v = requireViewer(context, request);
  return getOverview(v.supabase, v.user.id);
}

/** Claim the one-time free trial. Eligibility is enforced entirely by the claim_trial() RPC. */
export async function action({ context, request }: Route.ActionArgs) {
  const v = requireViewer(context, request);
  const form = await request.formData();
  if (form.get("intent") !== "claim-trial") return data({ formError: "err.generic" as const }, { status: 400 });
  const { error } = await v.supabase.rpc("claim_trial");
  if (error) return data({ formError: rpcErrorKey(error.message) }, { status: 400 });
  return redirect("/dashboard?notice=trial");
}

export default function Overview({ loaderData, actionData }: Route.ComponentProps) {
  const t = useT();
  const locale = useLocale();
  const [params] = useSearchParams();
  const nav = useNavigation();
  const { profile, access, orders, transactions, schemaMissing, trial } = loaderData;
  const leftLabel = access.lifetime
    ? t("dash.sub.lifetime")
    : access.minutesLeft !== null
      ? t("dash.sub.hoursLeft", { h: Math.floor(access.minutesLeft / 60), m: access.minutesLeft % 60 })
      : t("dash.sub.left", { n: access.daysLeft ?? 0 });
  const name = profile?.username ?? "—";
  const notice = params.get("notice");

  return (
    <div className="grid gap-5">
      {notice === "verified" && <FormAlert tone="success">{t("auth.verified")}</FormAlert>}
      {notice === "password-updated" && <FormAlert tone="success">{t("auth.passwordUpdated")}</FormAlert>}
      {notice === "trial" && <FormAlert tone="success">{t("dash.trial.activated")}</FormAlert>}
      {schemaMissing && <SchemaNotice />}

      <header className="flex flex-wrap items-center gap-4">
        <span className="grid size-14 place-items-center overflow-hidden rounded-xl border bg-[var(--accent-soft)] text-xl font-semibold hairline" aria-hidden="true">
          {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="size-full object-cover" /> : name.slice(0, 1).toUpperCase()}
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("dash.hello", { name })}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted">
            <span className={profile?.is_banned ? "text-bad" : "text-ok"}>● {t(profile?.is_banned ? "dash.status.banned" : "dash.status.active")}</span>
            {profile?.created_at && <span>{t("dash.memberSince", { date: formatDate(profile.created_at, locale) })}</span>}
          </p>
        </div>
      </header>

      <div className="grid gap-5 md:grid-cols-[1.25fr_1fr]">
        <section className="ticks border bg-raised p-5 hairline sm:p-6">
          <div className="relative z-[2] flex items-center justify-between gap-6">
            <div>
              <h2 className="kicker flex items-center gap-2">
                {t("dash.sub")}
                {access.active && access.trial && <span className="rounded-full border px-2 py-0.5 text-[0.62rem] text-fg hairline">{t("dash.sub.trialBadge")}</span>}
              </h2>
              {access.active ? (
                <>
                  <p className="mt-2 text-2xl font-semibold tracking-tight">{leftLabel}</p>
                  {access.endsAt && <p className="mt-1 text-sm text-muted">{t("dash.sub.until", { date: formatDate(access.endsAt, locale, true) })}</p>}
                </>
              ) : (
                <p className="mt-2 text-lg font-medium text-muted">{t("dash.sub.none")}</p>
              )}
            </div>
            {access.active && access.fraction !== null && (
              <TimeRing fraction={access.fraction} label={leftLabel} />
            )}
          </div>
          {!access.lifetime && (
            <ButtonLink to="/pricing" size="sm" className="relative z-[2] mt-5">{t("dash.buy")}</ButtonLink>
          )}
        </section>

        <Panel title={t("dash.quick")}>
          <ul className="grid gap-1 text-sm">
            <li><Link to="/pricing" className="flex justify-between rounded-lg px-2 py-2 text-muted hover:bg-[var(--accent-soft)] hover:text-fg">{t("dash.buy")} <span aria-hidden="true">→</span></Link></li>
            <li><Link to="/dashboard/support" className="flex justify-between rounded-lg px-2 py-2 text-muted hover:bg-[var(--accent-soft)] hover:text-fg">{t("support.open")} <span aria-hidden="true">→</span></Link></li>
            <li><Link to="/status" className="flex justify-between rounded-lg px-2 py-2 text-muted hover:bg-[var(--accent-soft)] hover:text-fg">{t("status.title")} <span aria-hidden="true">→</span></Link></li>
          </ul>
        </Panel>
      </div>

      {trial === "available" && !access.active && (
        <HoverGroup className="ticks scroll-mt-28 border p-5 hairline sm:p-6">
          <section id="trial" aria-labelledby="trial-title" className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <GiftIcon className="mt-0.5 size-6 shrink-0" />
              <div>
                <h2 id="trial-title" className="text-lg font-semibold tracking-[-0.02em]">{t("dash.trial.title")}</h2>
                <p className="mt-1 max-w-xl text-sm text-muted">{t("dash.trial.lead")}</p>
              </div>
            </div>
            <Form method="post" className="shrink-0">
              <input type="hidden" name="intent" value="claim-trial" />
              <Button type="submit" pending={nav.state === "submitting"} pendingLabel={t("auth.pending")}>{t("dash.trial.cta")}</Button>
            </Form>
          </section>
          {actionData?.formError && <div className="mt-4"><FormAlert>{t(actionData.formError as MessageKey)}</FormAlert></div>}
        </HoverGroup>
      )}

      <Panel title={t("dash.orders")}>
        {orders.length === 0 ? <Empty>{t("dash.orders.empty")}</Empty> : (
          <ul className="divide-y divide-[var(--line)]">
            {orders.map((o) => (
              <li key={o.id}>
                <Link to={`/dashboard/orders/${o.id}`} className="-mx-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg px-2 py-3 hover:bg-[var(--accent-soft)]">
                  <span className="min-w-0">
                    <span className="font-mono text-sm">{o.public_code}</span>
                    <span className="ml-3 text-sm text-muted">{locale === "ru" ? o.plan_snapshot.name_ru : o.plan_snapshot.name_en}</span>
                  </span>
                  <span className="flex items-center gap-3 text-sm">
                    <span className="tabular text-muted">{formatMoney(o.amount_minor, o.currency, locale)}</span>
                    <Pill status={o.status} label={t(`order.status.${o.status}` as MessageKey)} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={t("dash.tx")}>
        {transactions.length === 0 ? <Empty>{t("dash.tx.empty")}</Empty> : (
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[28rem] text-left text-sm">
              <thead className="text-xs text-subtle"><tr><th className="px-2 py-2 font-medium">ID</th><th className="px-2 py-2 font-medium">Provider</th><th className="px-2 py-2 font-medium">{t("order.amount")}</th><th className="px-2 py-2 font-medium">{t("order.created")}</th><th className="px-2 py-2 font-medium"><span className="sr-only">Status</span></th></tr></thead>
              <tbody className="divide-y divide-[var(--line)]">
                {transactions.map((x) => (
                  <tr key={x.id}>
                    <td className="px-2 py-2.5 font-mono text-xs">{x.provider_txn_id}</td>
                    <td className="px-2 py-2.5 capitalize text-muted">{x.provider}</td>
                    <td className="px-2 py-2.5 tabular">{formatMoney(x.amount_minor, x.currency, locale)}</td>
                    <td className="px-2 py-2.5 text-muted">{formatDate(x.created_at, locale)}</td>
                    <td className="px-2 py-2.5 text-right"><Pill status={x.status} label={t(`tx.status.${x.status}` as MessageKey)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
