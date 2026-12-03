import { Form, Link, data, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/support";
import { requireViewer } from "~/lib/supabase.server";
import { rpcErrorKey } from "~/lib/account.server";
import { isSchemaMissing } from "~/lib/catalog.server";
import { ticketSchema, parseForm } from "~/lib/validation";
import { useValidatedForm } from "~/lib/use-validated-form";
import { Empty, Panel, Pill, SchemaNotice } from "~/components/dash";
import { Button } from "~/components/button";
import { Field, FormAlert, TextArea } from "~/components/form";
import { formatDate, useLocale, useT, type MessageKey } from "~/lib/i18n";

const CATEGORIES = ["payment", "account", "download", "technical", "other"] as const;

export async function loader({ context, request }: Route.LoaderArgs) {
  const v = requireViewer(context, request);
  const { data: tickets, error } = await v.supabase
    .from("support_tickets")
    .select("id, category, subject, status, last_message_at")
    .eq("user_id", v.user.id)
    .order("last_message_at", { ascending: false })
    .limit(50);
  return { tickets: tickets ?? [], schemaMissing: isSchemaMissing(error) };
}

export async function action({ context, request }: Route.ActionArgs) {
  const v = requireViewer(context, request);
  const parsed = parseForm(ticketSchema, await request.formData());
  if (!parsed.ok) return data({ errors: parsed.errors, formError: null }, { status: 400 });
  const { data: id, error } = await v.supabase.rpc("create_support_ticket", {
    p_category: parsed.data.category, p_subject: parsed.data.subject, p_body: parsed.data.body,
  });
  if (error || !id) return data({ errors: {}, formError: rpcErrorKey(error?.message) }, { status: 400 });
  return redirect(`/dashboard/support/${id}?notice=created`);
}

export default function SupportPage({ loaderData, actionData }: Route.ComponentProps) {
  const t = useT();
  const locale = useLocale();
  const nav = useNavigation();
  const { errors, formProps } = useValidatedForm(ticketSchema, actionData?.errors);
  return (
    <div className="grid gap-5">
      <h1 className="text-2xl font-semibold tracking-tight">{t("support.title")}</h1>
      {loaderData.schemaMissing && <SchemaNotice />}
      <div className="grid gap-5 xl:grid-cols-[1fr_1.1fr]">
        <Panel title={t("support.new")}>
          <Form method="post" className="grid gap-4" {...formProps}>
            {actionData?.formError && <FormAlert>{t(actionData.formError)}</FormAlert>}
            <div className="grid gap-1.5">
              <label htmlFor="category" className="text-sm font-medium">{t("support.category")}</label>
              <select id="category" name="category" className="field" defaultValue="payment">
                {CATEGORIES.map((c) => <option key={c} value={c}>{t(`support.cat.${c}`)}</option>)}
              </select>
            </div>
            <Field label={t("support.subject")} name="subject" required minLength={3} maxLength={120} error={errors.subject} />
            <TextArea label={t("support.message")} name="body" required maxLength={5000} error={errors.body} />
            <Button type="submit" className="justify-self-start" pending={nav.state === "submitting"} pendingLabel={t("auth.pending")}>{t("support.send")}</Button>
          </Form>
        </Panel>
        <Panel title={t("support.mine")}>
          {loaderData.tickets.length === 0 ? <Empty>{t("support.empty")}</Empty> : (
            <ul className="divide-y divide-[var(--line)]">
              {loaderData.tickets.map((tk) => (
                <li key={tk.id}>
                  <Link to={`/dashboard/support/${tk.id}`} className="-mx-2 grid gap-1 rounded-lg px-2 py-3 hover:bg-[var(--accent-soft)]">
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate font-medium">{tk.subject}</span>
                      <Pill status={tk.status} label={t(`support.st.${tk.status}` as MessageKey)} />
                    </span>
                    <span className="text-xs text-subtle">{t(`support.cat.${tk.category}` as MessageKey)} · {formatDate(tk.last_message_at, locale, true)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
