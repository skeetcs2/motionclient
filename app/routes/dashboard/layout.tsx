import { Form, NavLink, Outlet } from "react-router";
import type { Route } from "./+types/layout";
import { requireViewer } from "~/lib/supabase.server";
import { Container } from "~/components/section";
import { useT } from "~/lib/i18n";
import { cn } from "~/lib/cn";

export function loader({ context, request }: Route.LoaderArgs) {
  const v = requireViewer(context, request);
  return { username: v.profile?.username ?? v.user.email, email: v.user.email, staff: v.profile?.role === "admin" || v.profile?.role === "support" };
}
export const meta = () => [{ title: "Dashboard · MotionClient" }, { name: "robots", content: "noindex" }];

export default function DashboardLayout({ loaderData }: Route.ComponentProps) {
  const t = useT();
  // Only sections that are implemented are listed (others ship in the next phases).
  const items = [
    { to: "/dashboard", label: t("dash.overview"), end: true },
    { to: "/dashboard/support", label: t("support.title") },
    ...(loaderData.staff ? [{ to: "/admin", label: t("nav.admin") }] : []),
  ];
  return (
    <Container className="pt-28 sm:pt-32">
      <div className="grid gap-8 lg:grid-cols-[14rem_1fr] lg:gap-12">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <p className="hidden truncate text-sm font-medium lg:block">{loaderData.username}</p>
          <p className="hidden truncate text-xs text-subtle lg:block">{loaderData.email}</p>
          <nav aria-label={t("dash.title")} className="-mx-5 overflow-x-auto px-5 lg:mx-0 lg:mt-6 lg:overflow-visible lg:px-0">
            <ul className="flex gap-1 lg:flex-col">
              {items.map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    end={i.end}
                    className={({ isActive }) =>
                      cn("block whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors", isActive ? "bg-accent text-accent-fg" : "text-muted hover:bg-[var(--accent-soft)] hover:text-fg")
                    }
                  >
                    <span className="relative z-[2]">{i.label}</span>
                  </NavLink>
                </li>
              ))}
              <li className="lg:mt-4 lg:border-t lg:hairline lg:pt-4">
                <Form method="post" action="/logout">
                  <button type="submit" className="w-full whitespace-nowrap rounded-xl px-3.5 py-2.5 text-left text-sm text-muted transition-colors hover:bg-[var(--accent-soft)] hover:text-fg">
                    {t("auth.logout")}
                  </button>
                </Form>
              </li>
            </ul>
          </nav>
        </aside>
        <div className="min-w-0"><Outlet /></div>
      </div>
    </Container>
  );
}
