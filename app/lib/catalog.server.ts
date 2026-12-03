import type { SupabaseClient } from "@supabase/supabase-js";

import type { Plan, Release, Loadable } from "./types";
export type { Plan, Release, Loadable };

/** PostgREST "relation not found" → migrations not applied yet. */
export const isSchemaMissing = (e: { code?: string } | null) => e?.code === "PGRST205" || e?.code === "42P01";


export async function getPlans(supabase: SupabaseClient): Promise<Loadable<Plan[]>> {
  const { data, error } = await supabase
    .from("subscription_plans")
    .select("id, slug, name_ru, name_en, description_ru, description_en, duration_days, price_minor, currency, perks, funpay_url, is_featured")
    .eq("is_active", true)
    .order("sort_order");
  if (error) return isSchemaMissing(error) ? { state: "unconfigured" } : { state: "error" };
  return { state: "ready", data: (data ?? []).map((p) => ({ ...p, price_minor: Number(p.price_minor) })) as Plan[] };
}

export async function getLatestRelease(supabase: SupabaseClient): Promise<Loadable<Release | null>> {
  const { data, error } = await supabase
    .from("product_releases")
    .select("id, version, changelog_ru, changelog_en, file_size, requirements, published_at")
    .not("published_at", "is", null)
    .order("published_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return isSchemaMissing(error) ? { state: "unconfigured" } : { state: "error" };
  return { state: "ready", data: (data as Release) ?? null };
}
