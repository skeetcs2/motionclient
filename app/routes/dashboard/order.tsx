import { Form, data, useNavigation, useSearchParams, redirect } from "react-router";
import { useState } from "react";
import type { Route } from "./+types/order";
import { requireViewer } from "~/lib/supabase.server";
import { rpcErrorKey } from "~/lib/account.server";
import { referenceSchema, parseForm } from "~/lib/validation";
import { useValidatedForm } from "~/lib/use-validated-form";
import { Pill } from "~/components/dash";
import { Button, buttonClass } from "~/components/button";
import { Field, FormAlert } from "~/components/form";
import { formatDate, formatMoney, useLocale, useT, type MessageKey } from "~/lib/i18n";

const UUID = /^[0-9a-f-]{36}$/i;

export async function loader({ context, request, params }: Route.LoaderArgs) {
  const v = requireViewer(context, request);
  if (!UUID.test(params.id)) throw data(null, { status: 404 });
  // RLS guarantees users only ever see their own orders.
  const { data: order } = await v.supabase
    .from("orders")
    .select("id, public_code, plan_id, plan_snapshot, amount_minor, currency, provider, status, provider_reference, expires_at, created_at, paid_at")
    .eq("id", params.id)
    .maybeSingle();
  if (!order) throw data(null, { status: 404 });
  const { data: plan } = await v.supabase.from("subscription_plans").select("funpay_url").eq("id", order.plan_id).maybeSingle();
  return { order: { ...order, amount_minor: Number(order.amount_minor) }, funpayUrl: (plan?.funpay_url as string | null) ?? null };
}

export async function action({ context, request, params }: Route.ActionArgs) {
  const v = requireViewer(context, request);
  const form = await request.formData();
  if (form.get("intent") === "cancel") {
    const { error } = await v.supabase.rpc("cancel_order", { p_order_id: params.id });
    if (error) return data({ errors: {}, formError: rpcErrorKey(error.message) }, { status: 400 });
    return redirect(`/dashboard/orders/${params.id}?notice=cancelled`);
  }
  const parsed = parseForm(referenceSchema, form);
  if (!parsed.ok) return data({ errors: parsed.errors, formError: null }, { status: 400 });
  const { error } = await v.supabase.rpc("submit_payment_reference", { p_order_id: params.id, p_reference: parsed.data.reference });
  if (error) return data({ errors: {}, formError: rpcErrorKey(error.message) }, { status: 400 });
  return redirect(`/dashboard/orders/${params.id}?notice=submitted`);
}

export default function OrderPage({ loaderData, actionData }: Route.ComponentProps) {
  const t = useT();
  const locale = useLocale();
  const nav = useNavigation();
  const [params] = useSearchParams();
  const { order, funpayUrl } = loaderData;
  const { errors, formProps } = useValidatedForm(referenceSchema, actionData?.errors);
  const [copied, setCopied] = useState(false);
  const busy = nav.state === "submitting";
  const intent = nav.formData?.get("intent");
  const isPending = order.status === "pending";
  const planLabel = locale === "ru" ? order.plan_snapshot.name_ru : order.plan_snapshot.name_en;

  const copy = async () => {
    try { await navigator.clipboard.writeText(order.public_code); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("order.title", { code: order.public_code })}</h1>
        <Pill status={order.status} label={t(`order.status.${order.status}` as MessageKey)} />
      </header>

      {params.get("notice") === "submitted" && <FormAlert tone="success">{t("order.refSubmitted")}</FormAlert>}
      {params.get("notice") === "cancelled" && <FormAlert tone="info">{t("order.cancelled")}</FormAlert>}
      {actionData?.formError && <FormAlert>{t(actionData.formError)}</FormAlert>}

      <dl className="etched grid grid-cols-2 gap-px overflow-hidden rounded-[22px] sm:grid-cols-4">
        {[
          [t("checkout.plan"), planLabel],
          [t("order.amount"), formatMoney(order.amount_minor, order.currency, locale)],
          [t("order.created"), formatDate(order.created_at, locale, true)],
          [t("order.expires"), formatDate(order.expires_at, locale, true)],
        ].map(([k, val]) => (
          <div key={k} className="p-4 sm:p-5"><dt className="text-xs text-subtle">{k}</dt><dd className="mt-1.5 font-medium tabular">{val}</dd></div>
        ))}
      </dl>

      {order.status === "awaiting_confirmation" && <FormAlert tone="info">{t("order.reviewing")}</FormAlert>}
      {order.status === "paid" && <FormAlert tone="success">{t("order.paid")}</FormAlert>}
      {["cancelled", "expired", "refunded"].includes(order.status) && <FormAlert tone="info">{t("order.closed")}</FormAlert>}

      {isPending && order.provider === "funpay" && (
        <ol className="grid gap-4">
            <Step n={1} title={t("order.step1")}>
              {funpayUrl ? (
                <a href={funpayUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("glass", "sm", "mt-3")}>
                  <span className="relative z-[2]">{t("order.step1.open")} ↗</span>
                </a>
              ) : (
                <p className="mt-2 text-sm text-warn">{t("order.step1.missing")}</p>
              )}
            </Step>
            <Step n={2} title={t("order.step2")}>
              <p className="mt-1 text-sm text-muted">{t("order.step2.hint")}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <code className="etched rounded-xl px-4 py-2.5 font-mono text-lg tracking-wider">{order.public_code}</code>
                <Button type="button" variant="ghost" size="sm" onClick={copy} aria-live="polite">{copied ? t("order.copied") : t("order.copy")}</Button>
              </div>
            </Step>
            <Step n={3} title={t("order.step3")}>
              <Form method="post" className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-start" {...formProps}>
                <Field label={t("order.reference")} name="reference" placeholder="#ABCD1234" autoComplete="off" spellCheck={false} hint={t("order.step3.hint")} error={errors.reference} />
                <Button type="submit" className="sm:mt-[1.6rem]" pending={busy && intent !== "cancel"} pendingLabel={t("auth.pending")}>{t("order.submitRef")}</Button>
              </Form>
            </Step>
        </ol>
      )}

      {(order.status === "pending" || order.status === "awaiting_confirmation") && (
        <Form method="post" className="justify-self-start">
          <input type="hidden" name="intent" value="cancel" />
          <Button type="submit" variant="ghost" size="sm" className="-ml-3" pending={busy && intent === "cancel"}>{t("order.cancel")}</Button>
        </Form>
      )}
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4 rounded-[22px] border hairline p-5 sm:p-6">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-sm font-semibold text-accent tabular">{n}</span>
      <div className="min-w-0 flex-1"><h2 className="font-medium">{title}</h2>{children}</div>
    </li>
  );
}
