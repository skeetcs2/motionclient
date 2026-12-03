import { Form, Link, data, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/order";
import { UUID, requireAdmin, requireStaff, str } from "~/lib/admin.server";
import { adminErrorKey, useAT } from "~/lib/admin-i18n";
import { ActionNotices, AdminHeader } from "~/components/admin-ui";
import { Panel, Pill } from "~/components/dash";
import { Button } from "~/components/button";
import { Field, FormAlert } from "~/components/form";
import { formatDate, formatMoney, useLocale, useT, type MessageKey } from "~/lib/i18n";

export async function loader({ context, request, params }: Route.LoaderArgs) {
  const v = requireStaff(context, request);
  if (!UUID.test(params.id)) throw data(null, { status: 404 });
  const { data: order } = await v.supabase.from("orders")
    .select("id, public_code, user_id, amount_minor, currency, provider, provider_reference, status, created_at, expires_at, paid_at, review_note, plan_snapshot, user:profiles!orders_user_id_fkey(username), reviewer:profiles!orders_reviewed_by_fkey(username)")
    .eq("id", params.id).maybeSingle();
  if (!order) throw data(null, { status: 404 });
  return { order: order as unknown as Order, isAdmin: v.isAdmin };
}
type Order = {
  id: string; public_code: string; user_id: string; amount_minor: number; currency: string; provider: string;
  provider_reference: string | null; status: string; created_at: string; expires_at: string; paid_at: string | null;
  review_note: string | null; plan_snapshot: { name_ru: string; name_en: string; duration_days: number | null };
  user: { username: string } | null; reviewer: { username: string } | null;
};

export async function action({ context, request, params }: Route.ActionArgs) {
  const v = requireAdmin(context, request);
  if (!UUID.test(params.id)) throw data(null, { status: 404 });
  const form = await request.formData();
  const intent = str(form, "intent");
  const note = str(form, "note", 500);
  if (intent === "confirm") {
    const { error } = await v.supabase.rpc("admin_confirm_order", { p_order_id: params.id, p_note: note || null });
    if (error) return data({ error: adminErrorKey(error) }, { status: 400 });
    return redirect(`/admin/orders/${params.id}?done=order.confirmed`);
  }
  if (intent === "reject") {
    if (note.length < 3) return data({ error: "err.reason_required" as const }, { status: 400 });
    const { error } = await v.supabase.rpc("admin_reject_order", { p_order_id: params.id, p_note: note });
    if (error) return data({ error: adminErrorKey(error) }, { status: 400 });
    return redirect(`/admin/orders/${params.id}?done=order.rejected`);
  }
  return data({ error: "err.invalid" as const }, { status: 400 });
}

export default function AdminOrder({ loaderData, actionData }: Route.ComponentProps) {
  const at = useAT();
  const t = useT();
  const locale = useLocale();
  const nav = useNavigation();
  const busy = nav.state === "submitting";
  const { order: o, isAdmin } = loaderData;
  const rows: [string, React.ReactNode][] = [
    [at("order.buyer"), <Link key="u" to={`/admin/users/${o.user_id}`} className="underline underline-offset-4">{o.user?.username ?? o.user_id}</Link>],
    [at("orders.plan"), locale === "ru" ? o.plan_snapshot.name_ru : o.plan_snapshot.name_en],
    [at("orders.amount"), formatMoney(Number(o.amount_minor), o.currency, locale)],
    ["Provider", o.provider],
    [at("orders.reference"), <span key="r" className="font-mono">{o.provider_reference ?? "—"}</span>],
    [at("order.created"), formatDate(o.created_at, locale, true)],
    [at("order.expires"), formatDate(o.expires_at, locale, true)],
    ...(o.paid_at ? [[at("order.paidAt"), formatDate(o.paid_at, locale, true)] as [string, React.ReactNode]] : []),
    ...(o.review_note || o.reviewer ? [[at("order.reviewNote"), `${o.reviewer?.username ?? ""}${o.review_note ? ` — ${o.review_note}` : ""}`] as [string, React.ReactNode]] : []),
  ];
  const canConfirm = o.status === "awaiting_confirmation" && !!o.provider_reference;
  const canReject = o.status === "pending" || o.status === "awaiting_confirmation";
  return (
    <>
      <Link to="/admin/orders" className="text-sm text-muted hover:text-fg">← {at("common.back")}</Link>
      <AdminHeader title={at("order.title", { code: o.public_code })}>
        <Pill status={o.status} label={t(`order.status.${o.status}` as MessageKey)} />
      </AdminHeader>
      <ActionNotices error={actionData?.error} />
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Panel>
          <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-subtle">{k}</dt>
                <dd className="min-w-0 break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <div className="grid content-start gap-4">
          {!isAdmin ? <FormAlert tone="info">{at("common.adminOnly")}</FormAlert> : !canConfirm && !canReject ? (
            <FormAlert tone="info">{at("order.noActions")}</FormAlert>
          ) : (
            <>
              {canConfirm && (
                <Panel>
                  <p className="text-sm leading-relaxed text-muted">{at("order.checkHint")}</p>
                  <Form method="post" className="mt-4 grid gap-3">
                    <input type="hidden" name="intent" value="confirm" />
                    <Field label={at("order.note")} name="note" maxLength={500} />
                    <Button type="submit" className="justify-self-start" pending={busy}>{at("order.confirm")}</Button>
                  </Form>
                </Panel>
              )}
              {canReject && (
                <Panel>
                  <Form method="post" className="grid gap-3">
                    <input type="hidden" name="intent" value="reject" />
                    <Field label={at("order.rejectNote")} name="note" required minLength={3} maxLength={500} />
                    <Button type="submit" variant="danger" className="justify-self-start" pending={busy}>{at("order.reject")}</Button>
                  </Form>
                </Panel>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
