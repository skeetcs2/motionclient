import type { Route } from "./+types/audit";
import { requireAdmin } from "~/lib/admin.server";
import { useAT } from "~/lib/admin-i18n";
import { AdminHeader, Table, td } from "~/components/admin-ui";
import { formatDate, useLocale } from "~/lib/i18n";

export async function loader({ context, request }: Route.LoaderArgs) {
  const v = requireAdmin(context, request);
  const { data } = await v.supabase.from("admin_audit_logs")
    .select("id, action, target_table, target_id, details, created_at, actor:profiles(username)")
    .order("created_at", { ascending: false }).limit(200);
  return { rows: (data ?? []) as unknown as { id: number; action: string; target_table: string | null; target_id: string | null; details: Record<string, unknown>; created_at: string; actor: { username: string } | null }[] };
}

export default function AdminAudit({ loaderData }: Route.ComponentProps) {
  const at = useAT();
  const locale = useLocale();
  return (
    <>
      <AdminHeader title={at("audit.title")} lead={at("audit.lead")} />
      {loaderData.rows.length === 0 ? <p className="py-10 text-center text-sm text-subtle">{at("common.empty")}</p> : (
        <Table head={[at("common.date"), at("audit.actor"), at("audit.action"), at("audit.target"), at("audit.details")]} minWidth="56rem">
          {loaderData.rows.map((r) => (
            <tr key={r.id}>
              <td className={`${td} whitespace-nowrap text-muted`}>{formatDate(r.created_at, locale, true)}</td>
              <td className={td}>{r.actor?.username ?? "system"}</td>
              <td className={`${td} font-mono text-xs`}>{r.action}</td>
              <td className={`${td} font-mono text-[0.7rem] text-subtle`}>{r.target_table}{r.target_id ? ` · ${r.target_id.slice(0, 8)}` : ""}</td>
              <td className={`${td} max-w-xs truncate font-mono text-[0.7rem] text-subtle`} title={JSON.stringify(r.details)}>
                {Object.keys(r.details ?? {}).length ? JSON.stringify(r.details) : "—"}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
