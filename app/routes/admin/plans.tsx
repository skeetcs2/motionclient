import { Form, data, redirect, useNavigation } from "react-router";
import type { Route } from "./+types/plans";
import { UUID, requireAdmin, str } from "~/lib/admin.server";
import { adminErrorKey, useAT } from "~/lib/admin-i18n";
import { ActionNotices, AdminHeader } from "~/components/admin-ui";
import { Panel } from "~/components/dash";
import { Button } from "~/components/button";
import { Field } from "~/components/form";
import { formatMoney, useLocale } from "~/lib/i18n";

const COLS = "id, product_id, slug, name_ru, name_en, description_ru, description_en, duration_days, price_minor, currency, perks, funpay_url, sort_order, is_active, is_featured";
type PlanRow = {
  id: string; product_id: string; slug: string; name_ru: string; name_en: string; description_ru: string; description_en: string;
  duration_days: number | null; price_minor: number; currency: string; perks: unknown; funpay_url: string | null;
  sort_order: number; is_active: boolean; is_featured: boolean;
};

export async function loader({ context, request }: Route.LoaderArgs) {
  const v = requireAdmin(context, request);
  const { data: plans } = await v.supabase.from("subscription_plans").select(COLS).neq("slug", "trial").order("sort_order");
  return { plans: (plans ?? []) as PlanRow[] };
}

export async function action({ context, request }: Route.ActionArgs) {
  const v = requireAdmin(context, request);
  const form = await request.formData();
  const id = str(form, "id");
  if (!UUID.test(id)) return data({ error: "err.invalid" as const, id }, { status: 400 });
  // Re-read the row on the server: fields that are not on the form (perks, descriptions…) are kept as stored.
  const { data: cur } = await v.supabase.from("subscription_plans").select(COLS).eq("id", id).maybeSingle();
  if (!cur) return data({ error: "err.plan_not_found" as const, id }, { status: 404 });
  const p = cur as PlanRow;

  const nameRu = str(form, "name_ru", 60), nameEn = str(form, "name_en", 60);
  const daysRaw = str(form, "duration_days", 5);
  const days = daysRaw === "" ? null : Number(daysRaw);
  const price = Number(str(form, "price", 12).replace(",", "."));
  const sort = Number(str(form, "sort_order", 5) || "0");
  const funpay = str(form, "funpay_url", 300);
  const validUrl = funpay === "" || /^https:\/\/(www\.)?funpay\.com\//i.test(funpay);
  if (!nameRu || !nameEn || (days !== null && (!Number.isInteger(days) || days < 1 || days > 3650))
      || !Number.isFinite(price) || price < 0 || price > 1_000_000 || !Number.isInteger(sort) || !validUrl) {
    return data({ error: "err.invalid" as const, id }, { status: 400 });
  }
  const { error } = await v.supabase.rpc("admin_upsert_plan", {
    p_id: p.id, p_product_id: p.product_id, p_slug: p.slug, p_name_ru: nameRu, p_name_en: nameEn,
    p_description_ru: p.description_ru, p_description_en: p.description_en, p_duration_days: days,
    p_price_minor: Math.round(price * 100), p_currency: p.currency, p_perks: p.perks, p_funpay_url: funpay,
    p_sort_order: sort, p_is_active: form.get("is_active") === "on", p_is_featured: form.get("is_featured") === "on",
  });
  if (error) return data({ error: adminErrorKey(error), id }, { status: 400 });
  return redirect(`/admin/plans?done=common.saved#plan-${p.slug}`);
}

export default function AdminPlans({ loaderData, actionData }: Route.ComponentProps) {
  const at = useAT();
  const locale = useLocale();
  const nav = useNavigation();
  return (
    <>
      <AdminHeader title={at("plans.title")} lead={at("plans.lead")} />
      <ActionNotices error={actionData?.error} />
      <div className="grid gap-4">
        {loaderData.plans.map((p) => {
          const busy = nav.state === "submitting" && nav.formData?.get("id") === p.id;
          return (
            <Panel key={p.id} className="scroll-mt-24">
              <Form method="post" id={`plan-${p.slug}`} className="grid gap-4">
                <input type="hidden" name="id" value={p.id} />
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium">
                    {locale === "ru" ? p.name_ru : p.name_en}
                    <span className="ml-2 font-mono text-xs text-subtle">{p.slug}</span>
                    {!p.is_active && <span className="ml-2 text-xs text-warn">{at("plans.hidden")}</span>}
                  </p>
                  <p className="text-sm tabular text-muted">{formatMoney(Number(p.price_minor), p.currency, locale)}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_8rem_8rem_6rem]">
                  <Field label={at("plans.nameRu")} name="name_ru" defaultValue={p.name_ru} required maxLength={60} />
                  <Field label={at("plans.nameEn")} name="name_en" defaultValue={p.name_en} required maxLength={60} />
                  <Field label={at("plans.days")} name="duration_days" type="number" min={1} max={3650} defaultValue={p.duration_days ?? ""} />
                  <Field label={at("plans.price")} name="price" type="number" min={0} step="0.01" defaultValue={Number(p.price_minor) / 100} required />
                  <Field label={at("plans.sort")} name="sort_order" type="number" defaultValue={p.sort_order} />
                </div>
                <Field label={at("plans.funpay")} name="funpay_url" type="url" placeholder="https://funpay.com/lots/offer?id=…" defaultValue={p.funpay_url ?? ""} maxLength={300} />
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={p.is_active} className="size-4 accent-[var(--fg)]" /> {at("plans.active")}</label>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_featured" defaultChecked={p.is_featured} className="size-4 accent-[var(--fg)]" /> {at("plans.featured")}</label>
                  <Button type="submit" size="sm" className="ml-auto" pending={busy}>{at("common.save")}</Button>
                </div>
              </Form>
            </Panel>
          );
        })}
      </div>
    </>
  );
}
