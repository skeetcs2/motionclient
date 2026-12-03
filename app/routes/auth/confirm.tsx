import { redirect } from "react-router";
import type { EmailOtpType } from "@supabase/supabase-js";
import type { Route } from "./+types/confirm";
import { getSupabase, safeNext } from "~/lib/supabase.server";

const OTP_TYPES: EmailOtpType[] = ["signup", "email", "recovery", "invite", "email_change", "magiclink"];

/** Handles links from auth emails: token_hash (recommended template) or PKCE ?code=. */
export async function loader({ request, context }: Route.LoaderArgs) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");
  const { supabase } = getSupabase(context);

  let ok = false;
  const isRecovery = type === "recovery";
  if (tokenHash && type && OTP_TYPES.includes(type)) {
    ok = !(await supabase.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }
  if (!ok) return redirect("/login?notice=confirm-failed");

  const fallback = isRecovery ? "/reset-password" : "/dashboard?notice=verified";
  return redirect(safeNext(url.searchParams.get("next"), fallback));
}
