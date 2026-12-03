import { Link } from "react-router";
import type { Route } from "./+types/tickets";
import { requireStaff } from "~/lib/admin.server";
import { useAT } from "~/lib/admin-i18n";
import { AdminHeader, FilterTabs, Pager, Table, td } from "~/components/admin-ui";
import { Pill } from "~/components/dash";
import { formatDate, useLocale, useT, type MessageKey } from "~/lib/i18n";

const STATUSES = ["open", "in_progress", "resolved", "closed"] as const;
const PAGE = 50;

export async function loader({ context, request }: Route.LoaderArgs) {
  const v = requireStaff(context, request);
  const url = new URL(request.url);
  const raw = url.searchParams.get("status") ?? "active";
  const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
  let q = v.supabase.from("support_tickets")
    .select("id, category, subject, status, last_message_at, user:profiles(username)")
    .order("last_message_at", { ascending: false })
    .range(page * PAGE, page * PAGE + PAGE);
  if (raw === "active") q = q.in("status", ["open", "in_progress"]);
  else if ((STATUSES as readonly string[]).includes(raw)) q = q.eq("status", raw);
  const { data } = await q;
  const rows = (data ?? []) as unknown as { id: string; category: string; subject: string; status: string; last_message_at: string; user: { username: string } | null }[];
  return { rows: rows.slice(0, PAGE), hasMore: rows.length > PAGE, page, status: raw };
}

export default function AdminTickets({ loaderData }: Route.ComponentProps) {
  const at = useAT();
  const t = useT();
  const locale = useLocale();
  const { rows, hasMore, page, status } = loaderData;
  return (
    <>
      <AdminHeader title={at("tickets.title")} />
      <FilterTabs param="status" value={status} options={[
        { value: "active", label: `${t("support.st.open")} + ${t("support.st.in_progress")}` },
        ...STATUSES.map((s) => ({ value: s, label: t(`support.st.${s}` as MessageKey) })),
        { value: "all", label: at("common.all") },
      ]} />
      {rows.length === 0 ? <p className="py-10 text-center text-sm text-subtle">{at("common.empty")}</p> : (
        <Table head={[at("tickets.subject"), at("common.user"), t("support.category"), at("tickets.updated"), at("orders.status")]} minWidth="44rem">
          {rows.map((x) => (
            <tr key={x.id} className="hover:bg-[var(--accent-soft)]">
              <td className={td}><Link to={`/admin/tickets/${x.id}`} className="underline-offset-4 hover:underline">{x.subject}</Link></td>
              <td className={td}>{x.user?.username ?? "—"}</td>
              <td className={`${td} text-muted`}>{t(`support.cat.${x.category}` as MessageKey)}</td>
              <td className={`${td} text-muted`}>{formatDate(x.last_message_at, locale, true)}</td>
              <td className={td}><Pill status={x.status} label={t(`support.st.${x.status}` as MessageKey)} /></td>
            </tr>
          ))}
        </Table>
      )}
      <Pager page={page} hasMore={hasMore} />
    </>
  );
}
