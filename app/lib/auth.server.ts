import type { AuthError } from "@supabase/supabase-js";
import { env } from "cloudflare:workers";
import type { MessageKey } from "./i18n";

/** Origin used in links inside auth emails. Prefer the configured SITE_URL in production. */
export function publicOrigin(request: Request) {
  const configured = String(env.SITE_URL ?? "").trim();
  if (configured) return configured.replace(/\/$/, "");
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}

/** Map Supabase Auth errors to user-facing messages without leaking internals. */
export function authErrorKey(error: AuthError | null): MessageKey {
  switch (error?.code) {
    case "invalid_credentials": return "err.invalidCredentials";
    case "email_not_confirmed": return "err.emailNotConfirmed";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit": return "err.rateLimited";
    case "weak_password": return "err.weakPassword";
    case "email_address_not_authorized": return "err.emailNotAuthorized";
    case "signup_disabled": return "err.signupDisabled";
    case "same_password": return "err.weakPassword";
    default:
      if (error) console.warn("auth error", error.code ?? error.status);
      return "err.generic";
  }
}
