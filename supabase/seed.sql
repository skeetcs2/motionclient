-- MotionClient · seed: product + plans confirmed by the owner (2026-12-03).
-- Prices are in kopecks: 30 ₽/day; 3 days = 90 ₽; lifetime = 30 × 200 = 6000 ₽.
-- After the first run, manage plans in the admin panel (Admin → Plans).

insert into public.products (slug, name) values ('motionclient', 'MotionClient')
on conflict (slug) do nothing;

insert into public.subscription_plans
  (product_id, slug, name_ru, name_en, duration_days, price_minor, currency, sort_order, is_featured)
select p.id, v.slug, v.name_ru, v.name_en, v.days, v.price, 'RUB', v.sort, v.featured
from public.products p
cross join (values
  ('3d',       '3 дня',    '3 days',   3,    9000,   10, false),
  ('7d',       '7 дней',   '7 days',   7,    21000,  20, false),
  ('14d',      '14 дней',  '14 days',  14,   42000,  30, false),
  ('30d',      '30 дней',  '30 days',  30,   90000,  40, false),
  ('90d',      '90 дней',  '90 days',  90,   270000, 50, false),
  ('lifetime', 'Навсегда', 'Lifetime', null, 600000, 60, false)
) as v(slug, name_ru, name_en, days, price, sort, featured)
where p.slug = 'motionclient'
on conflict (product_id, slug) do nothing;

-- Hidden technical plan for the free 3-hour trial (is_active = false: not listed, not orderable).
insert into public.subscription_plans
  (product_id, slug, name_ru, name_en, description_ru, description_en, duration_days, price_minor, currency, sort_order, is_active)
select p.id, 'trial', 'Пробный период', 'Free trial', '3 часа бесплатно', '3 hours free', 1, 0, 'RUB', 0, false
from public.products p
where p.slug = 'motionclient'
on conflict (product_id, slug) do nothing;
