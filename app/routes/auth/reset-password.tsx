import { Form, Link, data, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/reset-password";
import { getSupabase } from "~/lib/supabase.server";
import { authErrorKey } from "~/lib/auth.server";
import { resetSchema, parseForm } from "~/lib/validation";
import { useValidatedForm } from "~/lib/use-validated-form";
import { AuthCard } from "~/components/auth-card";
import { Field, FormAlert } from "~/components/form";
import { Button } from "~/components/button";
import { useT } from "~/lib/i18n";

export function loader({ context }: Route.LoaderArgs) {
  // The recovery link (via /auth/confirm) establishes a session; without it there's nothing to reset.
  return { hasSession: !!getSupabase(context).viewer };
}

export async function action({ request, context }: Route.ActionArgs) {
  const { supabase, viewer } = getSupabase(context);
  if (!viewer) return data({ errors: {}, formError: "auth.reset.noSession" as const }, { status: 401 });
  const parsed = parseForm(resetSchema, await request.formData());
  if (!parsed.ok) return data({ errors: parsed.errors, formError: null }, { status: 400 });
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return data({ errors: {}, formError: authErrorKey(error) }, { status: 400 });
  await supabase.auth.signOut({ scope: "others" });
  return redirect("/dashboard?notice=password-updated");
}

export const meta = () => [{ title: "New password · MotionClient" }];

export default function Reset({ loaderData, actionData }: Route.ComponentProps) {
  const t = useT();
  const nav = useNavigation();
  const { errors, formProps } = useValidatedForm(resetSchema, actionData?.errors);
  const pending = nav.state !== "idle" && nav.formAction?.startsWith("/reset-password");
  if (!loaderData.hasSession) {
    return (
      <AuthCard title={t("auth.reset.title")}>
        <FormAlert>{t("auth.reset.noSession")}</FormAlert>
        <Link to="/forgot-password" className="mt-5 inline-block text-sm font-medium text-accent underline-offset-4 hover:underline">{t("auth.forgot.submit")} →</Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title={t("auth.reset.title")} lead={t("auth.reset.lead")}>
      <Form method="post" className="grid gap-4" {...formProps}>
        {actionData?.formError && <FormAlert>{t(actionData.formError)}</FormAlert>}
        <Field label={t("auth.passwordNew")} name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} hint={t("auth.passwordHint")} error={errors.password} />
        <Field label={t("auth.passwordConfirm")} name="confirm" type="password" autoComplete="new-password" required error={errors.confirm} />
        <Button type="submit" size="lg" className="mt-1 w-full" pending={pending} pendingLabel={t("auth.pending")}>{t("auth.reset.submit")}</Button>
      </Form>
    </AuthCard>
  );
}
