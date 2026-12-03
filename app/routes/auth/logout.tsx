import { redirect } from "react-router";
import type { Route } from "./+types/logout";
import { getSupabase } from "~/lib/supabase.server";

export async function action({ context }: Route.ActionArgs) {
  await getSupabase(context).supabase.auth.signOut({ scope: "local" });
  return redirect("/");
}
export const loader = () => redirect("/");
