import { Form, Link, data, redirect, useNavigation, useSearchParams } from "react-router";
import type { Route } from "./+types/login";
import { getSupabase, safeNext } from "~/lib/supabase.server";
import { authErrorKey } from "~/lib/auth.server";
import { loginSchema, parseForm } from "~/lib/validation";
import { useValidatedForm } from "~/lib/use-validated-form";
import { AuthCard } from "~/components/auth-card";
import { Field, FormAlert } from "~/components/form";
import { Button } from "~/components/button";
import { useT } from "~/lib/i18n";

export function loader({ context, request }: Route.LoaderArgs) {
  if (getSupabase(context).viewer) throw redirect(safeNext(new URL(request.url).searchParams.get("next")));
  return null;
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const parsed = parseForm(loginSchema, form);
  if (!parsed.ok) return data({ errors: parsed.errors, formError: null }, { status: 400 });
  const { supabase } = getSupabase(context);
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return data({ errors: {}, formError: authErrorKey(error) }, { status: 400 });
  return redirect(safeNext(form.get("next")));
}

export const meta = () => [{ title: "Log in · MotionClient" }];

export default function Login({ actionData }: Route.ComponentProps) {
  const t = useT();
  const nav = useNavigation();
  const [params] = useSearchParams();
  const { errors, formProps } = useValidatedForm(loginSchema, actionData?.errors);
  const pending = nav.state !== "idle" && nav.formAction?.startsWith("/login");
  const notice = params.get("notice");
  return (
    <AuthCard
      title={t("auth.login.title")}
      lead={t("auth.login.lead")}
      footer={<>{t("auth.login.noAccount")} <Link to="/register" className="font-medium text-accent underline-offset-4 hover:underline">{t("auth.login.create")}</Link></>}
    >
      <Form method="post" className="grid gap-4" {...formProps}>
        {notice === "confirm-failed" && <FormAlert>{t("auth.confirm.failed")}</FormAlert>}
        {notice === "password-updated" && <FormAlert tone="success">{t("auth.passwordUpdated")}</FormAlert>}
        {actionData?.formError && <FormAlert>{t(actionData.formError)}</FormAlert>}
        <input type="hidden" name="next" value={params.get("next") ?? ""} />
        <Field label={t("auth.email")} name="email" type="email" autoComplete="email" inputMode="email" required error={errors.email} />
        <Field label={t("auth.password")} name="password" type="password" autoComplete="current-password" required error={errors.password} />
        <Link to="/forgot-password" className="-mt-1 justify-self-end text-sm text-muted underline-offset-4 hover:text-fg hover:underline">{t("auth.login.forgot")}</Link>
        <Button type="submit" size="lg" className="mt-1 w-full" pending={pending} pendingLabel={t("auth.pending")}>{t("auth.login.submit")}</Button>
      </Form>
    </AuthCard>
  );
}
