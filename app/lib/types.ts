export type Plan = {
  id: string; slug: string; name_ru: string; name_en: string;
  description_ru: string; description_en: string;
  duration_days: number | null; price_minor: number; currency: string;
  perks: { ru: string; en: string }[]; funpay_url: string | null; is_featured: boolean;
};
export type Release = {
  id: string; version: string; changelog_ru: string; changelog_en: string;
  file_size: number | null; requirements: string; published_at: string;
};
export type Loadable<T> = { state: "ready"; data: T } | { state: "unconfigured" } | { state: "error" };
