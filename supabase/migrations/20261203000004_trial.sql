-- MotionClient · free 3-hour trial.
-- Rules (enforced here, never by the client):
--   * one trial per account, forever (partial unique index);
--   * only for confirmed e-mail addresses and non-banned accounts;
--   * only if the account has never had any subscription (paid or trial);
--   * the period is computed from the DB clock: now() .. now() + 3 hours.

alter table public.subscriptions
  add column if not exists is_trial boolean not null default false;

create unique index if not exists subscriptions_one_trial_per_user
  on public.subscriptions (user_id) where is_trial;

-- Hidden technical plan the trial subscription points to (never listed: is_active = false,
-- so it cannot be ordered and is invisible to anon/users).
insert into public.subscription_plans
  (product_id, slug, name_ru, name_en, description_ru, description_en, duration_days, price_minor, currency, sort_order, is_active)
select p.id, 'trial', 'Пробный период', 'Free trial', '3 часа бесплатно', '3 hours free', 1, 0, 'RUB', 0, false
from public.products p
where p.slug = 'motionclient'
on conflict (product_id, slug) do nothing;

create or replace function public.trial_status()
returns text   -- 'available' | 'used' | 'not_eligible'
language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := private.require_user();
begin
  if exists (select 1 from public.subscriptions where user_id = v_uid and is_trial) then return 'used'; end if;
  if exists (select 1 from public.subscriptions where user_id = v_uid) then return 'not_eligible'; end if;
  return 'available';
end $$;

create or replace function public.claim_trial()
returns timestamptz   -- trial end
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid     uuid := private.require_user();
  v_product uuid;
  v_plan    uuid;
  v_end     timestamptz := now() + interval '3 hours';
begin
  -- serialize concurrent claims of the same user
  perform pg_advisory_xact_lock(hashtext('trial:' || v_uid::text));

  if not exists (select 1 from auth.users u where u.id = v_uid and u.email_confirmed_at is not null) then
    raise exception 'email_not_confirmed' using errcode = '42501';
  end if;
  if exists (select 1 from public.subscriptions where user_id = v_uid and is_trial) then
    raise exception 'trial_already_used';
  end if;
  if exists (select 1 from public.subscriptions where user_id = v_uid) then
    raise exception 'trial_not_eligible';
  end if;

  select p.id, sp.id into v_product, v_plan
    from public.products p
    join public.subscription_plans sp on sp.product_id = p.id and sp.slug = 'trial'
   where p.slug = 'motionclient';
  if v_plan is null then raise exception 'trial_unavailable'; end if;

  insert into public.subscriptions (user_id, product_id, plan_id, starts_at, expires_at, is_trial)
  values (v_uid, v_product, v_plan, now(), v_end, true);
  return v_end;
exception
  when unique_violation then raise exception 'trial_already_used';
end $$;

revoke all on function public.trial_status(), public.claim_trial() from public, anon;
grant execute on function public.trial_status(), public.claim_trial() to authenticated;
