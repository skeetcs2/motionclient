import { Link } from "react-router";
import type { Route } from "./+types/index";
import { requireStaff, type AdminStats } from "~/lib/admin.server";
import { useAT } from "~/lib/admin-i18n";
import { AdminHeader, Stat } from "~/components/admin-ui";
import { Empty, Panel, Pill } from "~/components/dash";
import { formatDate, formatMoney, useLocale, useT, type MessageKey } from "~/lib/i18n";

export async function loader({ context, request }: Route.LoaderArgs) {
  const v = requireStaff(context, request);
  const [stats, orders, tickets] = await Promise.all([
    v.supabase.rpc("admin_stats"),
    v.supabase.from("orders")
      .select("id, public_code, amount_minor, currency, provider_reference, created_at, plan_snapshot, user:profiles!orders_user_id_fkey(username)")
      .eq("status", "awaiting_confirmation").order("created_at").limit(10),
    v.supabase.from("support_tickets")
      .select("id, subject, status, last_message_at, user:profiles(username)")
      .in("status", ["open", "in_progress"]).order("last_message_at", { ascending: false }).limit(6),
  ]);
  return {
    stats: (stats.error ? null : stats.data) as AdminStats | null,
    orders: (orders.data ?? []) as unknown as AwaitingOrder[],
    tickets: (tickets.data ?? []) as unknown as OpenTicket[],
  };
}

type AwaitingOrder = { id: string; public_code: string; amount_minor: number; currency: string; provider_reference: string | null; created_at: string; plan_snapshot: { name_ru: string; name_en: string }; user: { username: string } | null };
type OpenTicket = { id: string; subject: string; status: string; last_message_at: string; user: { username: string } | null };

export default function AdminOverview({ loaderData }: Route.ComponentProps) {
  const at = useAT();
  const t = useT();
  const locale = useLocale();
  const { stats: s, orders, tickets } = loaderData;
  const rub = (n: number) => formatMoney(Number(n), "RUB", locale);
  return (
    <>
      <AdminHeader title={at("nav.overview")} />
      {s && (
        <div className="grid grid-cols-2 border-l border-t hairline lg:grid-cols-4">
          <Stat label={at("stats.awaiting")} value={s.awaiting_orders} sub={at("stats.pending", { n: s.pending_orders })} to="/admin/orders" tone={s.awaiting_orders ? "attention" : undefined} />
          <Stat label={at("stats.tickets")} value={s.open_tickets} to="/admin/tickets" tone={s.open_tickets ? "attention" : undefined} />
          <Stat label={at("stats.users")} value={s.users} sub={at("stats.users7d", { n: s.users_7d })} to="/admin/users" />
          <Stat label={at("stats.revenue30")} value={rub(s.revenue_30d)} sub={at("stats.revenueTotal", { sum: rub(s.revenue_total) })} />
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <Panel title={at("overview.awaiting")}>
          {orders.length === 0 ? <Empty>{at("overview.awaitingEmpty")}</Empty> : (
            <ul className="divide-y divide-[var(--line)]">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link to={`/admin/orders/${o.id}`} className="-mx-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md px-2 py-3 hover:bg-[var(--accent-soft)]">
                    <span className="min-w-0">
                      <span className="font-mono text-sm">{o.public_code}</span>
                      <span className="ml-3 text-sm text-muted">{o.user?.username} · {locale === "ru" ? o.plan_snapshot.name_ru : o.plan_snapshot.name_en}</span>
                    </span>
                    <span className="flex items-center gap-3 text-sm">
                      <span className="font-mono text-xs text-subtle">#{o.provider_reference}</span>
                      <span className="tabular">{formatMoney(Number(o.amount_minor), o.currency, locale)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={at("overview.tickets")}>
          {tickets.length === 0 ? <Empty>{at("overview.ticketsEmpty")}</Empty> : (
            <ul className="divide-y divide-[var(--line)]">
              {tickets.map((x) => (
                <li key={x.id}>
                  <Link to={`/admin/tickets/${x.id}`} className="-mx-2 flex items-center justify-between gap-4 rounded-md px-2 py-3 hover:bg-[var(--accent-soft)]">
                    <span className="min-w-0">
                      <span className="block truncate text-sm">{x.subject}</span>
                      <span className="text-xs text-subtle">{x.user?.username} · {formatDate(x.last_message_at, locale, true)}</span>
                    </span>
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
