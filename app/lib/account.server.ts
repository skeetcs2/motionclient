import type { SupabaseClient } from "@supabase/supabase-js";
import { isSchemaMissing } from "./catalog.server";

export type SubRow = { id: string; plan_id: string; status: "active" | "expired" | "revoked"; starts_at: string; expires_at: string | null; created_at: string; order_id: string | null };
export type OrderRow = {
  id: string; public_code: string; plan_snapshot: { name_ru: string; name_en: string; duration_days: number | null };
  amount_minor: number; currency: string; provider: "funpay" | "crypto"; status: string; created_at: string;
};
export type TxRow = { id: string; provider_txn_id: string; amount_minor: number; currency: string; provider: string; status: string; created_at: string };

export type Access = {
  active: boolean;
  lifetime: boolean;
  /** End of the current (possibly chained) access window. */
  endsAt: string | null;
  windowStart: string | null;
  daysLeft: number | null;
  fraction: number | null;
};

/** Access is derived on the server from DB rows + server clock — never from client input. */
export function computeAccess(subs: SubRow[], now = Date.now()): Access {
  const live = subs.filter((s) => s.status === "active" && (s.expires_at === null || Date.parse(s.expires_at) > now));
  const current = live.filter((s) => Date.parse(s.starts_at) <= now);
  if (!current.length) return { active: false, lifetime: false, endsAt: null, windowStart: null, daysLeft: null, fraction: null };
  if (live.some((s) => s.expires_at === null)) {
    return { active: true, lifetime: true, endsAt: null, windowStart: current[0].starts_at, daysLeft: null, fraction: 1 };
  }
  const end = Math.max(...live.map((s) => Date.parse(s.expires_at!)));
  const start = Math.min(...current.map((s) => Date.parse(s.starts_at)));
  return {
    active: true,
    lifetime: false,
    endsAt: new Date(end).toISOString(),
    windowStart: new Date(start).toISOString(),
    daysLeft: Math.max(0, Math.ceil((end - now) / 86_400_000)),
    fraction: Math.min(1, Math.max(0, (end - now) / (end - start))),
  };
}

export async function getSubscriptions(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("id, plan_id, status, starts_at, expires_at, created_at, order_id")
    .eq("user_id", userId)
    .order("starts_at", { ascending: false });
  return { rows: (data ?? []) as SubRow[], schemaMissing: isSchemaMissing(error), error: error && !isSchemaMissing(error) };
}

export async function getOverview(supabase: SupabaseClient, userId: string) {
  const [profile, subs, orders, txs] = await Promise.all([
    supabase.from("profiles").select("username, avatar_url, role, is_banned, created_at").eq("id", userId).maybeSingle(),
    getSubscriptions(supabase, userId),
    supabase.from("orders").select("id, public_code, plan_snapshot, amount_minor, currency, provider, status, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(5),
    supabase.from("transactions").select("id, provider_txn_id, amount_minor, currency, provider, status, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(5),
  ]);
  return {
    schemaMissing: subs.schemaMissing || isSchemaMissing(profile.error),
    profile: profile.data as { username: string; avatar_url: string | null; role: string; is_banned: boolean; created_at: string } | null,
    access: computeAccess(subs.rows),
    orders: ((orders.data ?? []) as OrderRow[]).map((o) => ({ ...o, amount_minor: Number(o.amount_minor) })),
    transactions: ((txs.data ?? []) as TxRow[]).map((x) => ({ ...x, amount_minor: Number(x.amount_minor) })),
  };
}

/** Map Postgres exceptions raised by our RPCs to i18n keys. */
export function rpcErrorKey(message: string | undefined) {
  const map: Record<string, string> = {
    too_many_open_orders: "err.tooManyOrders",
    plan_unavailable: "err.planUnavailable",
    provider_unavailable: "checkout.cryptoHint",
    lifetime_already_active: "checkout.lifetimeActive",
    account_banned: "err.banned",
    invalid_reference: "err.invalidReference",
    reference_already_used: "err.referenceUsed",
    order_expired: "err.orderExpired",
    order_not_pending: "err.orderNotPending",
    too_many_open_tickets: "support.tooMany",
    ticket_closed: "support.closed",
    ticket_not_found: "err.notFound",
    order_not_cancellable: "err.orderNotPending",
  };
  const hit = Object.keys(map).find((k) => message?.includes(k));
  return (hit ? map[hit] : "err.generic") as import("./i18n").MessageKey;
}
