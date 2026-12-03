import { Form, Link, data, useNavigation } from "react-router";
import type { Route } from "./+types/forgot-password";
import { getSupabase } from "~/lib/supabase.server";
import { authErrorKey, publicOrigin } from "~/lib/auth.server";
import { forgotSchema, parseForm } from "~/lib/validation";
import { useValidatedForm } from "~/lib/use-validated-form";
import { AuthCard } from "~/components/auth-card";
import { Field, FormAlert } from "~/components/form";
import { Button } from "~/components/button";
import { useT } from "~/lib/i18n";

export async function action({ request, context }: Route.ActionArgs) {
  const parsed = parseForm(forgotSchema, await request.formData());
  if (!parsed.ok) return data({ errors: parsed.errors, formError: null, sent: false }, { status: 400 });
  const { supabase } = getSupabase(context);
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${publicOrigin(request)}/auth/confirm?next=/reset-password`,
  });
  // Don't reveal whether the email exists; only surface delivery/rate-limit problems.
  if (error && ["over_email_send_rate_limit", "over_request_rate_limit", "email_address_not_authorized"].includes(error.code ?? "")) {
    return data({ errors: {}, formError: authErrorKey(error), sent: false }, { status: 400 });
  }
  return { errors: {}, formError: null, sent: true };
}

export const meta = () => [{ title: "Reset password · MotionClient" }];

export default function Forgot({ actionData }: Route.ComponentProps) {
  const t = useT();
  const nav = useNavigation();
  const { errors, formProps } = useValidatedForm(forgotSchema, actionData?.errors);
  const pending = nav.state !== "idle" && nav.formAction?.startsWith("/forgot-password");
  return (
    <AuthCard title={t("auth.forgot.title")} lead={t("auth.forgot.lead")}
      footer={<Link to="/login" className="font-medium text-accent underline-offset-4 hover:underline">{t("auth.backToLogin")}</Link>}>
      {actionData?.sent ? (
        <FormAlert tone="success">{t("auth.forgot.sent")}</FormAlert>
      ) : (
        <Form method="post" className="grid gap-4" {...formProps}>
          {actionData?.formError && <FormAlert>{t(actionData.formError)}</FormAlert>}
          <Field label={t("auth.email")} name="email" type="email" autoComplete="email" inputMode="email" required error={errors.email} />
          <Button type="submit" size="lg" className="mt-1 w-full" pending={pending} pendingLabel={t("auth.pending")}>{t("auth.forgot.submit")}</Button>
        </Form>
      )}
    </AuthCard>
  );
}
