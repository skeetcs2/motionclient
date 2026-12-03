import type { SupabaseClient } from "@supabase/supabase-js";
import { isSchemaMissing } from "./catalog.server";

export type SubRow = { id: string; plan_id: string; status: "active" | "expired" | "revoked"; starts_at: string; expires_at: string | null; created_at: string; order_id: string | null; is_trial?: boolean };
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
  /** Remaining minutes when less than a day is left (precise countdown for short/trial periods). */
  minutesLeft: number | null;
  /** The current window consists only of the free trial. */
  trial: boolean;
  fraction: number | null;
};

/** Access is derived on the server from DB rows + server clock — never from client input. */
export function computeAccess(subs: SubRow[], now = Date.now()): Access {
  const live = subs.filter((s) => s.status === "active" && (s.expires_at === null || Date.parse(s.expires_at) > now));
  const current = live.filter((s) => Date.parse(s.starts_at) <= now);
  if (!current.length) return { active: false, lifetime: false, endsAt: null, windowStart: null, daysLeft: null, minutesLeft: null, trial: false, fraction: null };
  if (live.some((s) => s.expires_at === null)) {
    return { active: true, lifetime: true, endsAt: null, windowStart: current[0].starts_at, daysLeft: null, minutesLeft: null, trial: false, fraction: 1 };
  }
  const end = Math.max(...live.map((s) => Date.parse(s.expires_at!)));
  const start = Math.min(...current.map((s) => Date.parse(s.starts_at)));
  return {
    active: true,
    lifetime: false,
    endsAt: new Date(end).toISOString(),
    windowStart: new Date(start).toISOString(),
    daysLeft: Math.max(0, Math.ceil((end - now) / 86_400_000)),
    minutesLeft: end - now < 86_400_000 ? Math.max(0, Math.ceil((end - now) / 60_000)) : null,
    trial: live.every((s) => s.is_trial),
    fraction: Math.min(1, Math.max(0, (end - now) / (end - start))),
  };
}

const SUB_COLS = "id, plan_id, status, starts_at, expires_at, created_at, order_id";

export async function getSubscriptions(supabase: SupabaseClient, userId: string) {
  const query = (cols: string) => supabase.from("subscriptions").select(cols).eq("user_id", userId).order("starts_at", { ascending: false });
  let { data, error } = await query(`${SUB_COLS}, is_trial`);
  // Older schema without the trial migration (42703 = undefined column): read without the flag.
  if (error?.code === "42703") ({ data, error } = await query(SUB_COLS));
  return { rows: (data ?? []) as unknown as SubRow[], schemaMissing: isSchemaMissing(error), error: error && !isSchemaMissing(error) };
}

export async function getOverview(supabase: SupabaseClient, userId: string) {
  const [profile, subs, orders, txs, trial] = await Promise.all([
    supabase.from("profiles").select("username, avatar_url, role, is_banned, created_at").eq("id", userId).maybeSingle(),
    getSubscriptions(supabase, userId),
    supabase.from("orders").select("id, public_code, plan_snapshot, amount_minor, currency, provider, status, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(5),
    supabase.from("transactions").select("id, provider_txn_id, amount_minor, currency, provider, status, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(5),
    supabase.rpc("trial_status"),
  ]);
  return {
    schemaMissing: subs.schemaMissing || isSchemaMissing(profile.error),
    profile: profile.data as { username: string; avatar_url: string | null; role: string; is_banned: boolean; created_at: string } | null,
    access: computeAccess(subs.rows),
    /** null when the trial migration is not applied yet → the trial card is simply hidden. */
    trial: (trial.error ? null : trial.data) as "available" | "used" | "not_eligible" | null,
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
    trial_already_used: "err.trialUsed",
    trial_not_eligible: "err.trialNotEligible",
    trial_unavailable: "err.trialUnavailable",
    email_not_confirmed: "err.emailNotConfirmedTrial",
  };
  const hit = Object.keys(map).find((k) => message?.includes(k));
  return (hit ? map[hit] : "err.generic") as import("./i18n").MessageKey;
}
