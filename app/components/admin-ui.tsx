import { Link, useSearchParams } from "react-router";
import type { ReactNode } from "react";
import { cn } from "~/lib/cn";
import { useAT, type AdminKey } from "~/lib/admin-i18n";
import { FormAlert } from "./form";
import { formatDate, useLocale } from "~/lib/i18n";

export function AdminHeader({ title, lead, children }: { title: string; lead?: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[1.75rem] font-semibold tracking-[-0.035em]">{title}</h1>
        {lead && <p className="mt-1 max-w-2xl text-sm text-muted">{lead}</p>}
      </div>
      {children}
    </header>
  );
}

export function Stat({ label, value, sub, to, tone }: { label: string; value: ReactNode; sub?: string; to?: string; tone?: "attention" }) {
  const body = (
    <>
      <p className="kicker">{label}</p>
      <p className={cn("mt-3 text-3xl font-semibold tracking-[-0.04em] tabular", tone === "attention" && "text-warn")}>{value}</p>
      {sub && <p className="mt-1 text-xs text-subtle tabular">{sub}</p>}
    </>
  );
  const cls = "block border-b border-r p-5 hairline transition-colors";
  return to ? <Link to={to} className={cn(cls, "hover:bg-[var(--accent-soft)]")}>{body}</Link> : <div className={cls}>{body}</div>;
}

/** Tabs that set a ?param=value filter (plain links → work without JS, shareable URLs). */
export function FilterTabs({ param, value, options }: { param: string; value: string; options: { value: string; label: string }[] }) {
  const [params] = useSearchParams();
  return (
    <nav className="-mx-1 flex flex-wrap gap-1" aria-label="Filter">
      {options.map((o) => {
        const next = new URLSearchParams(params);
        if (o.value) next.set(param, o.value); else next.delete(param);
        next.delete("page");
        const active = o.value === value;
        return (
          <Link
            key={o.value || "all"}
            to={`?${next.toString()}`}
            aria-current={active ? "page" : undefined}
            className={cn("rounded-md px-3 py-1.5 text-sm transition-colors", active ? "bg-accent text-accent-fg" : "text-muted hover:bg-[var(--accent-soft)] hover:text-fg")}
          >
            {o.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function SearchBox({ placeholder, defaultValue }: { placeholder: string; defaultValue: string }) {
  const at = useAT();
  const [params] = useSearchParams();
  return (
    <form method="get" role="search" className="flex w-full max-w-md gap-2">
      {[...params.entries()].filter(([k]) => k !== "q" && k !== "page").map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <input name="q" defaultValue={defaultValue} placeholder={placeholder} aria-label={at("common.search")} className="field !py-2" maxLength={80} />
      <button type="submit" className="shrink-0 rounded-[10px] border px-4 text-sm hairline hover:bg-[var(--accent-soft)]">{at("common.search")}</button>
    </form>
  );
}

export function Pager({ page, hasMore }: { page: number; hasMore: boolean }) {
  const at = useAT();
  const [params] = useSearchParams();
  if (page === 0 && !hasMore) return null;
  const href = (p: number) => { const n = new URLSearchParams(params); n.set("page", String(p)); return `?${n.toString()}`; };
  return (
    <div className="flex items-center justify-between text-sm">
      {page > 0 ? <Link to={href(page - 1)} className="text-muted hover:text-fg">← {at("common.prev")}</Link> : <span />}
      <span className="font-mono text-xs text-subtle">{page + 1}</span>
      {hasMore ? <Link to={href(page + 1)} className="text-muted hover:text-fg">{at("common.next")} →</Link> : <span />}
    </div>
  );
}

export function Table({ head, children, minWidth = "40rem" }: { head: ReactNode[]; children: ReactNode; minWidth?: string }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
      <table className="w-full border-collapse text-left text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-b hairline">
            {head.map((h, i) => <th key={i} scope="col" className="kicker px-3 py-2.5 font-normal first:pl-0">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--line)]">{children}</tbody>
      </table>
    </div>
  );
}

export const td = "px-3 py-3 align-middle first:pl-0";

/** Success notice from ?done=key and error from action data. */
export function ActionNotices({ error }: { error?: AdminKey | null }) {
  const at = useAT();
  const [params] = useSearchParams();
  const done = params.get("done") as AdminKey | null;
  return (
    <>
      {done && done in DONE_KEYS && <FormAlert tone="success">{at(done)}</FormAlert>}
      {error && <FormAlert>{at(error)}</FormAlert>}
    </>
  );
}
const DONE_KEYS: Partial<Record<AdminKey, true>> = {
  "order.confirmed": true, "order.rejected": true, "user.revoked": true, "user.granted": true,
  "user.roleSaved": true, "user.banned": true, "user.unbanned": true, "ticket.sent": true,
  "ticket.statusSaved": true, "common.saved": true,
};

export type AdminUser = {
  id: string; username: string; email: string; role: "user" | "support" | "admin"; is_banned: boolean;
  created_at: string; email_confirmed: boolean; access_until: string | null; lifetime: boolean;
};

export function AccessCell({ u }: { u: Pick<AdminUser, "lifetime" | "access_until"> }) {
  const at = useAT();
  const locale = useLocale();
  if (u.lifetime) return <span className="text-ok">{at("users.lifetime")}</span>;
  if (u.access_until) return <span className="text-ok">{at("users.until", { date: formatDate(u.access_until, locale, true) })}</span>;
  return <span className="text-subtle">{at("users.none")}</span>;
}
