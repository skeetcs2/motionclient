import { Form, Link, data, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/user";
import { UUID, requireAdmin, requireStaff, str } from "~/lib/admin.server";
import { adminErrorKey, useAT } from "~/lib/admin-i18n";
import { AccessCell, ActionNotices, AdminHeader, Table, td, type AdminUser } from "~/components/admin-ui";
import { Empty, Panel, Pill } from "~/components/dash";
import { Button } from "~/components/button";
import { Field, FormAlert } from "~/components/form";
import { formatDate, formatMoney, useLocale, useT, type MessageKey } from "~/lib/i18n";
import { cn } from "~/lib/cn";

type Sub = { id: string; status: string; starts_at: string; expires_at: string | null; is_trial?: boolean; revoked_reason: string | null; plan: { name_ru: string; name_en: string } | null };
type Plan = { id: string; slug: string; name_ru: string; name_en: string; duration_days: number | null };

export async function loader({ context, request, params }: Route.LoaderArgs) {
  const v = requireStaff(context, request);
  if (!UUID.test(params.id)) throw data(null, { status: 404 });
  const subCols = "id, status, starts_at, expires_at, revoked_reason, plan:subscription_plans(name_ru, name_en)";
  const [users, subsTrial, orders, tickets, plans] = await Promise.all([
    v.supabase.rpc("admin_list_users", { p_query: params.id, p_limit: 1, p_offset: 0 }),
    v.supabase.from("subscriptions").select(`${subCols}, is_trial`).eq("user_id", params.id).order("starts_at", { ascending: false }),
    v.supabase.from("orders").select("id, public_code, amount_minor, currency, status, created_at").eq("user_id", params.id).order("created_at", { ascending: false }).limit(20),
    v.supabase.from("support_tickets").select("id, subject, status, last_message_at").eq("user_id", params.id).order("last_message_at", { ascending: false }).limit(20),
    v.supabase.from("subscription_plans").select("id, slug, name_ru, name_en, duration_days").neq("slug", "trial").order("sort_order"),
  ]);
  const user = ((users.data ?? []) as AdminUser[])[0];
  if (!user) throw data(null, { status: 404 });
  // Older schema without the trial column → retry without it.
  const subs = subsTrial.error?.code === "42703"
    ? await v.supabase.from("subscriptions").select(subCols).eq("user_id", params.id).order("starts_at", { ascending: false })
    : subsTrial;
  return {
    user,
    subs: (subs.data ?? []) as unknown as Sub[],
    orders: orders.data ?? [],
    tickets: tickets.data ?? [],
    plans: (plans.data ?? []) as Plan[],
    isAdmin: v.isAdmin,
    isSelf: v.user.id === params.id,
  };
}

export async function action({ context, request, params }: Route.ActionArgs) {
  const v = requireAdmin(context, request);
  if (!UUID.test(params.id)) throw data(null, { status: 404 });
  const form = await request.formData();
  const intent = str(form, "intent");
  const fail = (error: Parameters<typeof adminErrorKey>[0] | null, key?: ReturnType<typeof adminErrorKey>) =>
    data({ error: key ?? adminErrorKey(error) }, { status: 400 });
  const done = (key: string) => redirect(`/admin/users/${params.id}?done=${key}`);

  switch (intent) {
    case "grant": {
      const plan = str(form, "plan_id");
      const daysRaw = str(form, "days", 6);
      const days = daysRaw ? Number(daysRaw) : null;
      if (!UUID.test(plan) || (days !== null && !Number.isInteger(days))) return fail(null, "err.invalid");
      const { error } = await v.supabase.rpc("admin_grant_subscription", { p_user_id: params.id, p_plan_id: plan, p_days: days, p_reason: str(form, "reason", 300) });
      return error ? fail(error) : done("user.granted");
    }
    case "revoke": {
      const sub = str(form, "subscription_id");
      const reason = str(form, "reason", 300);
      if (!UUID.test(sub)) return fail(null, "err.invalid");
      if (reason.length < 3) return fail(null, "err.reason_required");
      const { error } = await v.supabase.rpc("admin_revoke_subscription", { p_subscription_id: sub, p_reason: reason });
      return error ? fail(error) : done("user.revoked");
    }
    case "role": {
      const role = str(form, "role");
      if (!["user", "support", "admin"].includes(role)) return fail(null, "err.invalid");
      const { error } = await v.supabase.rpc("admin_set_user_role", { p_user_id: params.id, p_role: role });
      return error ? fail(error) : done("user.roleSaved");
    }
    case "ban":
    case "unban": {
      const { error } = await v.supabase.rpc("admin_set_user_ban", { p_user_id: params.id, p_banned: intent === "ban" });
      return error ? fail(error) : done(intent === "ban" ? "user.banned" : "user.unbanned");
    }
  }
  return fail(null, "err.invalid");
}

export default function AdminUserPage({ loaderData, actionData }: Route.ComponentProps) {
  const at = useAT();
  const t = useT();
  const locale = useLocale();
  const nav = useNavigation();
  const busy = (intent: string) => nav.state === "submitting" && nav.formData?.get("intent") === intent;
  const { user: u, subs, orders, tickets, plans, isAdmin, isSelf } = loaderData;
  const now = Date.now();
  const name = (p: { name_ru: string; name_en: string } | null) => (p ? (locale === "ru" ? p.name_ru : p.name_en) : "—");

  return (
    <>
      <Link to="/admin/users" className="text-sm text-muted hover:text-fg">← {at("common.back")}</Link>
      <AdminHeader title={u.username}>
        <div className="flex items-center gap-2">
          {u.is_banned && <span className="rounded-full bg-bad/15 px-2.5 py-1 text-xs text-bad">{at("users.banned")}</span>}
          <span className="rounded-full border px-2.5 py-1 text-xs hairline">{at(`role.${u.role}`)}</span>
        </div>
      </AdminHeader>
      <ActionNotices error={actionData?.error} />

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Panel>
          <dl className="grid gap-3 text-sm sm:grid-cols-[9rem_1fr]">
            <dt className="text-subtle">{at("user.email")}</dt>
            <dd className="break-all">{u.email}{!u.email_confirmed && <span className="ml-2 text-xs text-warn">{at("users.unconfirmed")}</span>}</dd>
            <dt className="text-subtle">ID</dt><dd className="break-all font-mono text-xs">{u.id}</dd>
            <dt className="text-subtle">{at("user.registered")}</dt><dd>{formatDate(u.created_at, locale, true)}</dd>
            <dt className="text-subtle">{at("users.access")}</dt><dd><AccessCell u={u} /></dd>
          </dl>
        </Panel>

        {!isAdmin ? <FormAlert tone="info">{at("common.adminOnly")}</FormAlert> : isSelf ? <FormAlert tone="info">{at("user.self")}</FormAlert> : (
          <Panel>
            <Form method="post" className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="intent" value="role" />
              <div className="grid min-w-40 flex-1 gap-1.5">
                <label htmlFor="role" className="text-sm font-medium">{at("user.role")}</label>
                <select id="role" name="role" defaultValue={u.role} className="field">
                  {(["user", "support", "admin"] as const).map((r) => <option key={r} value={r}>{at(`role.${r}`)}</option>)}
                </select>
              </div>
              <Button type="submit" variant="glass" pending={busy("role")}>{at("user.setRole")}</Button>
            </Form>
            <Form method="post" className="mt-5 border-t pt-5 hairline">
              <input type="hidden" name="intent" value={u.is_banned ? "unban" : "ban"} />
              {!u.is_banned && <p className="mb-3 text-xs text-subtle">{at("user.banHint")}</p>}
              <Button type="submit" variant={u.is_banned ? "glass" : "danger"} size="sm" pending={busy("ban") || busy("unban")}>
                {u.is_banned ? at("user.unban") : at("user.ban")}
              </Button>
            </Form>
          </Panel>
        )}
      </div>

      <Panel title={at("user.subs")}>
        {subs.length === 0 ? <Empty>{at("user.subsEmpty")}</Empty> : (
          <ul className="divide-y divide-[var(--line)]">
            {subs.map((s) => {
              const live = s.status === "active" && (!s.expires_at || Date.parse(s.expires_at) > now);
              return (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="font-medium">{name(s.plan)}</span>
                    {s.is_trial && <span className="ml-2 rounded-full border px-2 py-0.5 text-[0.7rem] hairline">{at("user.trial")}</span>}
                    <span className="mt-0.5 block text-xs text-subtle tabular">
                      {formatDate(s.starts_at, locale, true)} → {s.expires_at ? formatDate(s.expires_at, locale, true) : "∞"}
                      {s.revoked_reason && ` · ${s.revoked_reason}`}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className={cn("text-xs", live ? "text-ok" : "text-subtle")}>{s.status}</span>
                    {isAdmin && live && (
                      <Form method="post" className="flex items-center gap-2">
                        <input type="hidden" name="intent" value="revoke" />
                        <input type="hidden" name="subscription_id" value={s.id} />
                        <input name="reason" required minLength={3} maxLength={300} placeholder={at("user.revokeReason")} aria-label={at("user.revokeReason")} className="field !w-44 !py-1.5 text-xs" />
                        <Button type="submit" variant="danger" size="sm" pending={busy("revoke")}>{at("user.revoke")}</Button>
                      </Form>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {isAdmin && plans.length > 0 && (
          <Form method="post" className="mt-5 grid gap-3 border-t pt-5 hairline sm:grid-cols-[1fr_9rem] lg:grid-cols-[1fr_9rem_1.3fr_auto] lg:items-end">
            <input type="hidden" name="intent" value="grant" />
            <p className="kicker sm:col-span-2 lg:col-span-4">{at("user.grant")}</p>
            <div className="grid gap-1.5">
              <label htmlFor="plan_id" className="text-sm font-medium">{at("user.grantPlan")}</label>
              <select id="plan_id" name="plan_id" className="field">
                {plans.map((p) => <option key={p.id} value={p.id}>{name(p)}</option>)}
              </select>
            </div>
            <Field label={at("user.grantDays")} name="days" type="number" min={1} max={3650} inputMode="numeric" />
            <Field label={at("user.grantReason")} name="reason" required minLength={3} maxLength={300} />
            <Button type="submit" pending={busy("grant")}>{at("user.grantSubmit")}</Button>
          </Form>
        )}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={at("user.orders")}>
          {orders.length === 0 ? <Empty>{at("common.empty")}</Empty> : (
            <Table head={[at("orders.code"), at("orders.amount"), at("common.date"), at("orders.status")]} minWidth="26rem">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className={td}><Link to={`/admin/orders/${o.id}`} className="font-mono underline-offset-4 hover:underline">{o.public_code}</Link></td>
                  <td className={`${td} tabular`}>{formatMoney(Number(o.amount_minor), o.currency, locale)}</td>
                  <td className={`${td} text-muted`}>{formatDate(o.created_at, locale)}</td>
                  <td className={td}><Pill status={o.status} label={t(`order.status.${o.status}` as MessageKey)} /></td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
        <Panel title={at("user.tickets")}>
          {tickets.length === 0 ? <Empty>{at("common.empty")}</Empty> : (
            <ul className="divide-y divide-[var(--line)]">
              {tickets.map((x) => (
                <li key={x.id}>
                  <Link to={`/admin/tickets/${x.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 text-sm hover:bg-[var(--accent-soft)]">
                    <span className="truncate">{x.subject}</span>
                    <Pill status={x.status} label={t(`support.st.${x.status}` as MessageKey)} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
