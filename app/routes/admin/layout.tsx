import { Link, NavLink, Outlet } from "react-router";
import type { Route } from "./+types/layout";
import { requireStaff, type AdminStats } from "~/lib/admin.server";
import { adminErrorKey, useAT, type AdminKey } from "~/lib/admin-i18n";
import { Container } from "~/components/section";
import { FormAlert } from "~/components/form";
import { cn } from "~/lib/cn";

export async function loader({ context, request }: Route.LoaderArgs) {
  const v = requireStaff(context, request);
  const { data, error } = await v.supabase.rpc("admin_stats");
  return {
    role: v.role,
    username: v.profile?.username ?? v.user.email,
    stats: (error ? null : data) as AdminStats | null,
    schemaError: error ? adminErrorKey(error) : null,
  };
}
export const meta = () => [{ title: "Admin · MotionClient" }, { name: "robots", content: "noindex, nofollow" }];

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  const at = useAT();
  const { role, stats, schemaError } = loaderData;
  const items: { to: string; label: AdminKey; end?: boolean; badge?: number; admin?: boolean }[] = [
    { to: "/admin", label: "nav.overview", end: true },
    { to: "/admin/orders", label: "nav.orders", badge: stats?.awaiting_orders },
    { to: "/admin/users", label: "nav.users" },
    { to: "/admin/tickets", label: "nav.tickets", badge: stats?.open_tickets },
    { to: "/admin/plans", label: "nav.plans", admin: true },
    { to: "/admin/audit", label: "nav.audit", admin: true },
  ];
  return (
    <Container className="pt-24 sm:pt-28">
      <div className="grid gap-8 lg:grid-cols-[13rem_1fr] lg:gap-12">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="kicker hidden lg:block">{at("title")}</p>
          <p className="mt-2 hidden truncate text-sm font-medium lg:block">{loaderData.username}</p>
          <p className="hidden text-xs text-subtle lg:block">{at(`role.${role}`)}</p>
          <nav aria-label={at("title")} className="-mx-5 overflow-x-auto px-5 lg:mx-0 lg:mt-6 lg:overflow-visible lg:px-0">
            <ul className="flex gap-1 lg:flex-col">
              {items.filter((i) => !i.admin || role === "admin").map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    end={i.end}
                    className={({ isActive }) => cn(
                      "flex items-center justify-between gap-3 whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors",
                      isActive ? "bg-accent text-accent-fg" : "text-muted hover:bg-[var(--accent-soft)] hover:text-fg",
                    )}
                  >
                    {at(i.label)}
                    {!!i.badge && <span className="rounded-full bg-warn/20 px-1.5 font-mono text-[0.7rem] text-warn tabular">{i.badge}</span>}
                  </NavLink>
                </li>
              ))}
              <li className="lg:mt-4 lg:border-t lg:pt-4 lg:hairline">
                <Link to="/dashboard" className="block whitespace-nowrap rounded-md px-3 py-2 text-sm text-muted hover:bg-[var(--accent-soft)] hover:text-fg">← {at("nav.toSite")}</Link>
              </li>
            </ul>
          </nav>
        </aside>
        <div className="grid min-w-0 content-start gap-6 pb-10">
          {schemaError && <FormAlert>{at(schemaError)}</FormAlert>}
          <Outlet context={{ role }} />
        </div>
      </div>
    </Container>
  );
}
