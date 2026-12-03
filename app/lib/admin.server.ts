import { data, type RouterContextProvider } from "react-router";
import { requireViewer } from "./supabase.server";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Staff gate for every admin loader/action. Non-staff get a plain 404 so the panel's existence
 * is not revealed. This is only the UI gate — the database re-checks the role in every RPC and RLS policy.
 */
export function requireStaff(context: Readonly<RouterContextProvider>, request: Request) {
  const v = requireViewer(context, request);
  const role = v.profile?.role;
  if (!v.profile || v.profile.is_banned || (role !== "admin" && role !== "support")) {
    throw data(null, { status: 404 });
  }
  return { ...v, role: role as "admin" | "support", isAdmin: role === "admin" };
}

export function requireAdmin(context: Readonly<RouterContextProvider>, request: Request) {
  const v = requireStaff(context, request);
  if (!v.isAdmin) throw data(null, { status: 403 });
  return v;
}

export function str(form: FormData, key: string, max = 500) {
  const v = form.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export type AdminStats = {
  users: number; users_7d: number; active_subs: number; awaiting_orders: number;
  pending_orders: number; open_tickets: number; revenue_30d: number; revenue_total: number;
};
