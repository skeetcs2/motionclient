import { Form, Link, data, useNavigation, useSearchParams } from "react-router";
import { useEffect, useRef } from "react";
import type { Route } from "./+types/ticket";
import { requireViewer } from "~/lib/supabase.server";
import { rpcErrorKey } from "~/lib/account.server";
import { replySchema, parseForm } from "~/lib/validation";
import { useValidatedForm } from "~/lib/use-validated-form";
import { Pill } from "~/components/dash";
import { Button } from "~/components/button";
import { FormAlert, TextArea } from "~/components/form";
import { formatDate, useLocale, useT, type MessageKey } from "~/lib/i18n";
import { cn } from "~/lib/cn";

export async function loader({ context, request, params }: Route.LoaderArgs) {
  const v = requireViewer(context, request);
  if (!/^[0-9a-f-]{36}$/i.test(params.id)) throw data(null, { status: 404 });
  const [{ data: ticket }, { data: messages }] = await Promise.all([
    v.supabase.from("support_tickets").select("id, category, subject, status, created_at").eq("id", params.id).maybeSingle(),
    v.supabase.from("support_messages").select("id, body, is_staff, created_at").eq("ticket_id", params.id).order("created_at"),
  ]);
  if (!ticket) throw data(null, { status: 404 });
  return { ticket, messages: messages ?? [] };
}

export async function action({ context, request, params }: Route.ActionArgs) {
  const v = requireViewer(context, request);
  const parsed = parseForm(replySchema, await request.formData());
  if (!parsed.ok) return data({ errors: parsed.errors, formError: null, ok: false }, { status: 400 });
  const { error } = await v.supabase.rpc("post_support_message", { p_ticket_id: params.id, p_body: parsed.data.body });
  if (error) return data({ errors: {}, formError: rpcErrorKey(error.message), ok: false }, { status: 400 });
  return { errors: {}, formError: null, ok: true };
}

export default function Ticket({ loaderData, actionData }: Route.ComponentProps) {
  const t = useT();
  const locale = useLocale();
  const nav = useNavigation();
  const [params] = useSearchParams();
  const { ticket, messages } = loaderData;
  const { errors, formProps } = useValidatedForm(replySchema, actionData?.errors);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (actionData?.ok) form.current?.reset(); }, [actionData]);

  return (
    <div className="grid gap-5">
      <Link to="/dashboard/support" className="text-sm text-muted hover:text-fg">← {t("support.mine")}</Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{ticket.subject}</h1>
          <p className="mt-1 text-sm text-subtle">{t(`support.cat.${ticket.category}` as MessageKey)} · {formatDate(ticket.created_at, locale, true)}</p>
        </div>
        <Pill status={ticket.status} label={t(`support.st.${ticket.status}` as MessageKey)} />
      </header>
      {params.get("notice") === "created" && <FormAlert tone="success">{t("support.created")}</FormAlert>}

      <ol className="grid gap-3">
        {messages.map((m) => (
          <li key={m.id} className={cn("max-w-[85%] rounded-2xl p-4", m.is_staff ? "glass glass-thin justify-self-start" : "etched justify-self-end")}>
            <p className="relative z-[2] mb-1.5 text-xs text-subtle">{m.is_staff ? t("support.staff") : t("support.you")} · {formatDate(m.created_at, locale, true)}</p>
            <p className="relative z-[2] whitespace-pre-line text-sm leading-relaxed">{m.body}</p>
          </li>
        ))}
      </ol>

      {ticket.status === "closed" ? (
        <FormAlert tone="info">{t("support.closed")}</FormAlert>
      ) : (
        <Form ref={form} method="post" className="grid gap-3" {...formProps}>
          {actionData?.formError && <FormAlert>{t(actionData.formError)}</FormAlert>}
          <TextArea label={t("support.reply")} name="body" placeholder={t("support.replyPlaceholder")} maxLength={5000} error={errors.body} />
          <Button type="submit" className="justify-self-start" pending={nav.state === "submitting"} pendingLabel={t("auth.pending")}>{t("support.send")}</Button>
        </Form>
      )}
    </div>
  );
}
