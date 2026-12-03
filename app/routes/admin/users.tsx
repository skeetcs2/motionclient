import { Link } from "react-router";
import type { Route } from "./+types/users";
import { requireStaff } from "~/lib/admin.server";
import { adminErrorKey, useAT } from "~/lib/admin-i18n";
import { AccessCell, AdminHeader, Pager, SearchBox, Table, td, type AdminUser } from "~/components/admin-ui";
import { FormAlert } from "~/components/form";
import { formatDate, useLocale } from "~/lib/i18n";
import { cn } from "~/lib/cn";

const PAGE = 50;


export async function loader({ context, request }: Route.LoaderArgs) {
  const v = requireStaff(context, request);
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
  const page = Math.max(0, Number(url.searchParams.get("page")) || 0);
  const { data, error } = await v.supabase.rpc("admin_list_users", { p_query: q || null, p_limit: PAGE + 1, p_offset: page * PAGE });
  const rows = (data ?? []) as AdminUser[];
  return { rows: rows.slice(0, PAGE), hasMore: rows.length > PAGE, page, q, error: error ? adminErrorKey(error) : null };
}


export default function AdminUsers({ loaderData }: Route.ComponentProps) {
  const at = useAT();
  const locale = useLocale();
  const { rows, hasMore, page, q, error } = loaderData;
  return (
    <>
      <AdminHeader title={at("users.title")}><SearchBox placeholder={at("users.searchPh")} defaultValue={q} /></AdminHeader>
      {error && <FormAlert>{at(error)}</FormAlert>}
      {!error && rows.length === 0 ? <p className="py-10 text-center text-sm text-subtle">{at("common.empty")}</p> : (
        <Table head={[at("common.user"), at("user.email"), at("user.role"), at("users.access"), at("user.registered")]} minWidth="48rem">
          {rows.map((u) => (
            <tr key={u.id} className="hover:bg-[var(--accent-soft)]">
              <td className={td}>
                <Link to={`/admin/users/${u.id}`} className="font-medium underline-offset-4 hover:underline">{u.username}</Link>
                {u.is_banned && <span className="ml-2 rounded-full bg-bad/15 px-2 py-0.5 text-[0.7rem] text-bad">{at("users.banned")}</span>}
              </td>
              <td className={cn(td, "text-muted")}>
                {u.email}
                {!u.email_confirmed && <span className="block text-[0.7rem] text-warn">{at("users.unconfirmed")}</span>}
              </td>
              <td className={cn(td, u.role !== "user" && "font-medium")}>{at(`role.${u.role}`)}</td>
              <td className={td}><AccessCell u={u} /></td>
              <td className={cn(td, "text-muted")}>{formatDate(u.created_at, locale)}</td>
            </tr>
          ))}
        </Table>
      )}
      <Pager page={page} hasMore={hasMore} />
    </>
  );
}
