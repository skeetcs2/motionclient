import { redirect } from "react-router";
import type { Route } from "./+types/prefs";
import { LANG_COOKIE } from "~/lib/prefs";
import { safeNext } from "~/lib/supabase.server";

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const lang = form.get("lang") === "en" ? "en" : "ru";
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return redirect(safeNext(form.get("next"), "/"), {
    headers: { "Set-Cookie": `${LANG_COOKIE}=${lang}; Path=/; Max-Age=31536000; SameSite=Lax${secure}` },
  });
}
export const loader = () => redirect("/");
