import { createServerClient, parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createContext, redirect, type RouterContextProvider } from "react-router";
import { env } from "cloudflare:workers";

export type SessionUser = { id: string; email: string; emailVerified: boolean };
export type Viewer = {
  user: SessionUser;
  profile: { username: string; avatar_url: string | null; role: "user" | "support" | "admin"; is_banned: boolean } | null;
};

type Ctx = { supabase: SupabaseClient; cookies: Headers; viewer: Viewer | null };
export const supabaseContext = createContext<Ctx>();

function isLocal(request: Request) {
  const host = new URL(request.url).hostname;
  return host === "localhost" || host === "127.0.0.1";
}

/**
 * Per-request Supabase client bound to the user's HttpOnly session cookies.
 * Uses the publishable key → every query is subject to RLS as the signed-in user.
 */
export function createSupabase(request: Request) {
  const cookies = new Headers();
  const secure = !isLocal(request);
  const supabase = createServerClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return parseCookieHeader(request.headers.get("Cookie") ?? "").map((c) => ({ name: c.name, value: c.value ?? "" }));
      },
      setAll(list) {
        for (const { name, value, options } of list) {
          cookies.append(
            "Set-Cookie",
            serializeCookieHeader(name, value, { ...options, path: "/", httpOnly: true, secure, sameSite: "lax" }),
          );
        }
      },
    },
  });
  return { supabase, cookies };
}

/** Verified identity: getClaims() validates the JWT (signature + expiry), never trusts raw cookies. */
async function loadViewer(supabase: SupabaseClient): Promise<Viewer | null> {
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const c = data.claims as { sub: string; email?: string; user_metadata?: { email_verified?: boolean } };
  const { data: profile } = await supabase
    .from("profiles")
    .select("username, avatar_url, role, is_banned")
    .eq("id", c.sub)
    .maybeSingle();
  return {
    user: { id: c.sub, email: c.email ?? "", emailVerified: c.user_metadata?.email_verified !== false },
    profile: profile ?? null,
  };
}

/** Root middleware: one client per request; refreshed session cookies are attached to the response. */
export async function supabaseMiddleware(
  { request, context }: { request: Request; context: Readonly<RouterContextProvider> },
  next: () => Promise<Response>,
) {
  const { supabase, cookies } = createSupabase(request);
  const viewer = await loadViewer(supabase);
  context.set(supabaseContext, { supabase, cookies, viewer });
  const response = await next();
  for (const c of cookies.getSetCookie()) response.headers.append("Set-Cookie", c);
  if (cookies.has("Set-Cookie") || viewer) response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export function getSupabase(context: Readonly<RouterContextProvider>) {
  return context.get(supabaseContext);
}

/** Server-side guard for private routes. */
export function requireViewer(context: Readonly<RouterContextProvider>, request: Request): Viewer & { supabase: SupabaseClient } {
  const { viewer, supabase } = context.get(supabaseContext);
  if (!viewer) {
    const url = new URL(request.url);
    throw redirect(`/login?next=${encodeURIComponent(url.pathname + url.search)}`);
  }
  return { ...viewer, supabase };
}

/** Accept only local, path-absolute redirect targets (prevents open redirects). */
export function safeNext(value: FormDataEntryValue | string | null | undefined, fallback = "/dashboard") {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\") ? v : fallback;
}
