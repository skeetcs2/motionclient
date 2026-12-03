import { Form, Link, data, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/checkout";
import { requireViewer } from "~/lib/supabase.server";
import { getPlans } from "~/lib/catalog.server";
import { getSubscriptions, computeAccess, rpcErrorKey } from "~/lib/account.server";
import { Container } from "~/components/section";
import { Button } from "~/components/button";
import { FormAlert } from "~/components/form";
import { planName } from "~/components/pricing";
import { formatDate, formatMoney, useLocale, useT } from "~/lib/i18n";
import { cn } from "~/lib/cn";

export async function loader({ context, request, params }: Route.LoaderArgs) {
  const v = requireViewer(context, request);
  const [plans, subs] = await Promise.all([getPlans(v.supabase), getSubscriptions(v.supabase, v.user.id)]);
  const plan = plans.state === "ready" ? plans.data.find((p) => p.slug === params.plan) ?? null : null;
  return { plan, access: computeAccess(subs.rows) };
}

export async function action({ context, request, params }: Route.ActionArgs) {
  const v = requireViewer(context, request);
  const form = await request.formData();
  const provider = form.get("provider") === "crypto" ? "crypto" : "funpay";
  // Price, plan validity and limits are decided inside create_order() — never by the client.
  const plans = await getPlans(v.supabase);
  const plan = plans.state === "ready" ? plans.data.find((p) => p.slug === params.plan) : undefined;
  if (!plan) return data({ error: "err.planUnavailable" as const }, { status: 400 });
  const { data: rows, error } = await v.supabase.rpc("create_order", { p_plan_id: plan.id, p_provider: provider });
  if (error || !rows?.[0]) return data({ error: rpcErrorKey(error?.message) }, { status: 400 });
  return redirect(`/dashboard/orders/${rows[0].id}`);
}

export const meta = () => [{ title: "Checkout · MotionClient" }, { name: "robots", content: "noindex" }];

export default function Checkout({ loaderData, actionData }: Route.ComponentProps) {
  const t = useT();
  const locale = useLocale();
  const nav = useNavigation();
  const { plan, access } = loaderData;
  const pending = nav.state === "submitting";

  return (
    <Container className="max-w-2xl pt-28 sm:pt-36">
      <p className="kicker">{t("checkout.title")}</p>
      {!plan ? (
        <div className="mt-6"><FormAlert>{t("checkout.notFound")}</FormAlert><Link to="/pricing" className="mt-4 inline-block text-sm text-accent underline-offset-4 hover:underline">← {t("pricing.all")}</Link></div>
      ) : (
        <>
          <h1 className="mt-3 text-[clamp(2rem,5vw,3rem)] font-semibold tracking-[-0.04em]">{planName(plan, locale)}</h1>
          <Form method="post" className="mt-8 grid gap-5">
            {actionData?.error && <FormAlert>{t(actionData.error)}</FormAlert>}
            {access.lifetime && <FormAlert tone="info">{t("checkout.lifetimeActive")}</FormAlert>}
            {access.active && !access.lifetime && access.endsAt && <FormAlert tone="info">{t("checkout.renewNote", { date: formatDate(access.endsAt, locale) })}</FormAlert>}

            <fieldset className="grid gap-2.5">
              <legend className="mb-2.5 text-sm font-medium">{t("checkout.method")}</legend>
              {([
                { v: "funpay", label: t("checkout.funpay"), hint: t("checkout.funpayHint"), disabled: false },
                { v: "crypto", label: t("checkout.crypto"), hint: t("checkout.cryptoHint"), disabled: true },
              ] as const).map((o) => (
                <label key={o.v} className={cn("flex items-start gap-3 rounded-2xl border hairline p-4 transition-colors has-[:checked]:border-accent has-[:checked]:bg-[var(--accent-soft)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--ring)]", o.disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer hover:border-[var(--line-strong)]")}>
                  <input type="radio" name="provider" value={o.v} defaultChecked={o.v === "funpay"} disabled={o.disabled} className="mt-1 accent-[var(--accent)]" />
                  <span><span className="block font-medium">{o.label}</span><span className="mt-0.5 block text-sm text-muted">{o.hint}</span></span>
                </label>
              ))}
            </fieldset>

            <div className="flex items-baseline justify-between border-t hairline pt-5">
              <span className="text-muted">{t("checkout.total")}</span>
              <span className="text-3xl font-semibold tracking-tight tabular">{formatMoney(plan.price_minor, plan.currency, locale)}</span>
            </div>
            <Button type="submit" size="lg" pending={pending} pendingLabel={t("auth.pending")} disabled={access.lifetime}>{t("checkout.submit")}</Button>
            <p className="text-center text-xs text-subtle">
              {t("checkout.terms").split("{terms}")[0]}<Link to="/legal/terms" className="underline underline-offset-2 hover:text-fg">{t("legal.termsInstr")}</Link>{t("checkout.terms").split("{terms}")[1]}
            </p>
          </Form>
        </>
      )}
    </Container>
  );
}
