import { Form, Link, data, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/register";
import { getSupabase } from "~/lib/supabase.server";
import { authErrorKey, publicOrigin } from "~/lib/auth.server";
import { registerSchema, parseForm } from "~/lib/validation";
import { useValidatedForm } from "~/lib/use-validated-form";
import { AuthCard } from "~/components/auth-card";
import { Field, FormAlert } from "~/components/form";
import { Button } from "~/components/button";
import { useT } from "~/lib/i18n";
import { resolveLocale } from "~/lib/prefs";

export function loader({ context }: Route.LoaderArgs) {
  if (getSupabase(context).viewer) throw redirect("/dashboard");
  return null;
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const parsed = parseForm(registerSchema, form);
  if (!parsed.ok) return data({ errors: parsed.errors, formError: null, sentTo: null }, { status: 400 });
  const { supabase } = getSupabase(context);

  const { data: available, error: rpcError } = await supabase.rpc("is_username_available", { p_username: parsed.data.username });
  if (!rpcError && available === false) {
    return data({ errors: { username: "err.usernameTaken" as const }, formError: null, sentTo: null }, { status: 400 });
  }

  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${publicOrigin(request)}/auth/confirm`,
      data: { username: parsed.data.username, locale: resolveLocale(request) },
    },
  });
  // For privacy Supabase returns success for already-registered emails too; we mirror that.
  if (error) return data({ errors: {}, formError: authErrorKey(error), sentTo: null }, { status: 400 });
  return { errors: {}, formError: null, sentTo: parsed.data.email };
}

export const meta = () => [{ title: "Create account · MotionClient" }];

export default function Register({ actionData }: Route.ComponentProps) {
  const t = useT();
  const nav = useNavigation();
  const { errors, formProps } = useValidatedForm(registerSchema, actionData?.errors);
  const pending = nav.state !== "idle" && nav.formAction?.startsWith("/register");

  if (actionData?.sentTo) {
    return (
      <AuthCard title={t("auth.register.sent")} lead={t("auth.register.sentBody", { email: actionData.sentTo })}
        footer={<Link to="/login" className="font-medium text-accent underline-offset-4 hover:underline">{t("auth.backToLogin")}</Link>}>
        <div className="grid size-14 place-items-center rounded-2xl bg-[var(--accent-soft)] text-accent" aria-hidden="true">
          <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></svg>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={t("auth.register.title")}
      lead={t("auth.register.lead")}
      footer={<>{t("auth.register.have")} <Link to="/login" className="font-medium text-accent underline-offset-4 hover:underline">{t("auth.login.submit")}</Link></>}
    >
      <Form method="post" className="grid gap-4" {...formProps}>
        {actionData?.formError && <FormAlert>{t(actionData.formError)}</FormAlert>}
        <Field label={t("auth.username")} name="username" autoComplete="username" required minLength={3} maxLength={24} hint={t("auth.usernameHint")} error={errors.username} />
        <Field label={t("auth.email")} name="email" type="email" autoComplete="email" inputMode="email" required error={errors.email} />
        <Field label={t("auth.password")} name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} hint={t("auth.passwordHint")} error={errors.password} />
        <Button type="submit" size="lg" className="mt-2 w-full" pending={pending} pendingLabel={t("auth.pending")}>{t("auth.register.submit")}</Button>
        <p className="text-center text-xs leading-relaxed text-subtle">
          {(() => {
            const [a, rest] = t("auth.register.terms").split("{terms}");
            const [b, c] = rest.split("{privacy}");
            return (<>{a}<Link to="/legal/terms" className="underline underline-offset-2 hover:text-fg">{t("legal.termsAcc")}</Link>{b}<Link to="/legal/privacy" className="underline underline-offset-2 hover:text-fg">{t("legal.privacyAcc")}</Link>{c}</>);
          })()}
        </p>
      </Form>
    </AuthCard>
  );
}
