import { Form, Link, data, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/ticket";
import { UUID, requireStaff, str } from "~/lib/admin.server";
import { adminErrorKey, useAT } from "~/lib/admin-i18n";
import { ActionNotices, AdminHeader } from "~/components/admin-ui";
import { Panel, Pill } from "~/components/dash";
import { Button } from "~/components/button";
import { FormAlert, TextArea } from "~/components/form";
import { formatDate, useLocale, useT, type MessageKey } from "~/lib/i18n";
import { cn } from "~/lib/cn";

const STATUSES = ["open", "in_progress", "resolved", "closed"] as const;

export async function loader({ context, request, params }: Route.LoaderArgs) {
  const v = requireStaff(context, request);
  if (!UUID.test(params.id)) throw data(null, { status: 404 });
  const [{ data: ticket }, { data: messages }] = await Promise.all([
    v.supabase.from("support_tickets").select("id, user_id, category, subject, status, created_at, user:profiles(username)").eq("id", params.id).maybeSingle(),
    v.supabase.from("support_messages").select("id, body, is_staff, created_at, author:profiles(username)").eq("ticket_id", params.id).order("created_at"),
  ]);
  if (!ticket) throw data(null, { status: 404 });
  return {
    ticket: ticket as unknown as { id: string; user_id: string; category: string; subject: string; status: string; created_at: string; user: { username: string } | null },
    messages: (messages ?? []) as unknown as { id: string; body: string; is_staff: boolean; created_at: string; author: { username: string } | null }[],
  };
}

export async function action({ context, request, params }: Route.ActionArgs) {
  const v = requireStaff(context, request);
  if (!UUID.test(params.id)) throw data(null, { status: 404 });
  const form = await request.formData();
  const intent = str(form, "intent");
  if (intent === "reply") {
    const body = str(form, "body", 5000);
    if (!body) return data({ error: "err.invalid" as const }, { status: 400 });
    const { error } = await v.supabase.rpc("post_support_message", { p_ticket_id: params.id, p_body: body });
    if (error) return data({ error: adminErrorKey(error) }, { status: 400 });
    return redirect(`/admin/tickets/${params.id}?done=ticket.sent`);
  }
  if (intent === "status") {
    const status = str(form, "status");
    if (!(STATUSES as readonly string[]).includes(status)) return data({ error: "err.invalid" as const }, { status: 400 });
    const { error } = await v.supabase.rpc("admin_set_ticket_status", { p_ticket_id: params.id, p_status: status });
    if (error) return data({ error: adminErrorKey(error) }, { status: 400 });
    return redirect(`/admin/tickets/${params.id}?done=ticket.statusSaved`);
  }
  return data({ error: "err.invalid" as const }, { status: 400 });
}

export default function AdminTicket({ loaderData, actionData }: Route.ComponentProps) {
  const at = useAT();
  const t = useT();
  const locale = useLocale();
  const nav = useNavigation();
  const busy = (i: string) => nav.state === "submitting" && nav.formData?.get("intent") === i;
  const { ticket, messages } = loaderData;
  return (
    <>
      <Link to="/admin/tickets" className="text-sm text-muted hover:text-fg">← {at("common.back")}</Link>
      <AdminHeader title={ticket.subject} lead={`${t(`support.cat.${ticket.category}` as MessageKey)} · ${formatDate(ticket.created_at, locale, true)}`}>
        <Pill status={ticket.status} label={t(`support.st.${ticket.status}` as MessageKey)} />
      </AdminHeader>
      <ActionNotices error={actionData?.error} />
      <div className="grid gap-6 xl:grid-cols-[1fr_16rem]">
        <div className="grid content-start gap-4">
          <ol className="grid gap-3">
            {messages.map((m) => (
              <li key={m.id} className={cn("max-w-[85%] rounded-lg border p-4 hairline", m.is_staff ? "justify-self-end bg-[var(--accent-soft)]" : "justify-self-start bg-raised")}>
                <p className="mb-1.5 text-xs text-subtle">
                  {m.is_staff ? `${at("ticket.staff")} · ${m.author?.username ?? ""}` : m.author?.username ?? at("ticket.from")} · {formatDate(m.created_at, locale, true)}
                </p>
                <p className="whitespace-pre-line text-sm leading-relaxed">{m.body}</p>
              </li>
            ))}
          </ol>
          {ticket.status === "closed" ? <FormAlert tone="info">{at("err.ticket_closed")}</FormAlert> : (
            <Form method="post" className="grid gap-3">
              <input type="hidden" name="intent" value="reply" />
              <TextArea label={at("ticket.reply")} name="body" required maxLength={5000} />
              <Button type="submit" className="justify-self-start" pending={busy("reply")}>{at("ticket.send")}</Button>
            </Form>
          )}
        </div>
        <aside className="grid content-start gap-4">
          <Panel>
            <p className="kicker">{at("ticket.from")}</p>
            <Link to={`/admin/users/${ticket.user_id}`} className="mt-2 block font-medium underline underline-offset-4">{ticket.user?.username ?? ticket.user_id}</Link>
          </Panel>
          <Panel>
            <Form method="post" className="grid gap-3">
              <input type="hidden" name="intent" value="status" />
              <label htmlFor="status" className="kicker">{at("ticket.status")}</label>
              <select id="status" name="status" defaultValue={ticket.status} className="field">
                {STATUSES.map((s) => <option key={s} value={s}>{t(`support.st.${s}` as MessageKey)}</option>)}
              </select>
              <Button type="submit" variant="glass" size="sm" pending={busy("status")}>{at("common.save")}</Button>
            </Form>
          </Panel>
        </aside>
      </div>
    </>
  );
}
