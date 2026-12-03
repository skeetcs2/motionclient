import { Link } from "react-router";
import type { Route } from "./+types/orders";
import { requireStaff } from "~/lib/admin.server";
import { useAT } from "~/lib/admin-i18n";
import { AdminHeader, FilterTabs, Pager, SearchBox, Table, td } from "~/components/admin-ui";
import { Pill } from "~/components/dash";
import { formatDate, formatMoney, useLocale, useT, type MessageKey } from "~/lib/i18n";

const STATUSES = ["awaiting_confirmation", "pending", "paid", "cancelled", "expired", "refunded"] as const;
const PAGE = 50;

export async function loader({ context, request }: Route.LoaderArgs) {
  const v = requireStaff(context, request);
  const url = new URL(request.url);
  const status = url.searchParams.get("status") ?? "awaiting_confirmation";
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 40);
  const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
  let query = v.supabase.from("orders")
    .select("id, public_code, amount_minor, currency, provider, provider_reference, status, created_at, plan_snapshot, user:profiles!orders_user_id_fkey(username)")
    .order("created_at", { ascending: false })
    .range(page * PAGE, page * PAGE + PAGE);
  if ((STATUSES as readonly string[]).includes(status)) query = query.eq("status", status);
  if (q) {
    const safe = q.replace(/[^A-Za-z0-9-]/g, "");
    if (safe) query = query.or(`public_code.ilike.%${safe}%,provider_reference.ilike.%${safe}%`);
  }
  const { data } = await query;
  const rows = (data ?? []) as unknown as Row[];
  return { rows: rows.slice(0, PAGE), hasMore: rows.length > PAGE, page, status: status === "all" || (STATUSES as readonly string[]).includes(status) ? status : "awaiting_confirmation", q };
}
type Row = { id: string; public_code: string; amount_minor: number; currency: string; provider: string; provider_reference: string | null; status: string; created_at: string; plan_snapshot: { name_ru: string; name_en: string }; user: { username: string } | null };

export default function AdminOrders({ loaderData }: Route.ComponentProps) {
  const at = useAT();
  const t = useT();
  const locale = useLocale();
  const { rows, hasMore, page, status, q } = loaderData;
  return (
    <>
      <AdminHeader title={at("orders.title")}><SearchBox placeholder={at("orders.searchPh")} defaultValue={q} /></AdminHeader>
      <FilterTabs param="status" value={status} options={[
        ...STATUSES.map((s) => ({ value: s, label: t(`order.status.${s}` as MessageKey) })),
        { value: "all", label: at("common.all") },
      ]} />
      {rows.length === 0 ? <p className="py-10 text-center text-sm text-subtle">{at("common.empty")}</p> : (
        <Table head={[at("orders.code"), at("common.user"), at("orders.plan"), at("orders.amount"), at("orders.reference"), at("common.date"), at("orders.status")]} minWidth="52rem">
          {rows.map((o) => (
            <tr key={o.id} className="hover:bg-[var(--accent-soft)]">
              <td className={td}><Link to={`/admin/orders/${o.id}`} className="font-mono underline-offset-4 hover:underline">{o.public_code}</Link></td>
              <td className={td}>{o.user?.username ?? "—"}</td>
              <td className={`${td} text-muted`}>{locale === "ru" ? o.plan_snapshot.name_ru : o.plan_snapshot.name_en}</td>
              <td className={`${td} tabular`}>{formatMoney(Number(o.amount_minor), o.currency, locale)}</td>
              <td className={`${td} font-mono text-xs`}>{o.provider_reference ?? "—"}</td>
              <td className={`${td} text-muted`}>{formatDate(o.created_at, locale, true)}</td>
              <td className={td}><Pill status={o.status} label={t(`order.status.${o.status}` as MessageKey)} /></td>
            </tr>
          ))}
        </Table>
      )}
      <Pager page={page} hasMore={hasMore} />
    </>
  );
}
