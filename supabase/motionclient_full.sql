-- ═══════════════════════════════════════════════════════════════════════════
-- MotionClient · полная схема БД одним файлом (для Supabase SQL Editor).
-- Состав: core schema → functions + RLS → storage → seed (тарифы).
-- Запускать ОДИН раз на чистом проекте: Supabase → SQL Editor → New query →
-- вставить всё → Run. Скрипт выполняется в одной транзакции: при любой
-- ошибке ничего не применится.
-- Сгенерировано из supabase/migrations/*.sql + supabase/seed.sql.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ───────────────────────────────────────────────────────────────────────────
-- migrations/20261203000001_core_schema.sql
-- ───────────────────────────────────────────────────────────────────────────
-- MotionClient · 0001 · Core schema
-- Tables, enums, constraints and indexes. RLS and functions live in 0002/0003.
-- Money is stored in minor units (kopecks / cents) as bigint to avoid float errors.

create schema if not exists private;

-- ── Enums ──────────────────────────────────────────────────────────────────
create type public.app_role as enum ('user', 'support', 'admin');
create type public.subscription_status as enum ('active', 'expired', 'revoked');
create type public.order_status as enum (
  'pending',                -- created, waiting for the buyer to pay
  'awaiting_confirmation',  -- buyer submitted a payment reference, staff must verify
  'paid',                   -- payment verified, subscription granted
  'cancelled',
  'expired',
  'refunded'
);
create type public.payment_provider as enum ('funpay', 'crypto');
create type public.transaction_status as enum ('pending', 'confirmed', 'failed', 'refunded');
create type public.ticket_status as enum ('open', 'in_progress', 'resolved', 'closed');
create type public.ticket_category as enum ('payment', 'account', 'download', 'technical', 'other');
create type public.status_level as enum (
  'operational', 'degraded', 'partial_outage', 'major_outage', 'maintenance', 'unknown'
);
create type public.announcement_level as enum ('info', 'warning', 'critical');

-- ── profiles ───────────────────────────────────────────────────────────────
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  username      text not null,
  avatar_url    text,
  role          public.app_role not null default 'user',
  is_banned     boolean not null default false,
  locale        text not null default 'ru' check (locale in ('ru', 'en')),
  notify_email  boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  constraint profiles_avatar_url_len check (avatar_url is null or char_length(avatar_url) <= 500)
);
create unique index profiles_username_lower_key on public.profiles (lower(username));

-- ── products ───────────────────────────────────────────────────────────────
create table public.products (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name        text not null check (char_length(name) between 1 and 80),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ── subscription_plans ─────────────────────────────────────────────────────
create table public.subscription_plans (
  id              uuid primary key default gen_random_uuid(),
  product_id      uuid not null references public.products (id) on delete restrict,
  slug            text not null check (slug ~ '^[a-z0-9-]{1,40}$'),
  name_ru         text not null check (char_length(name_ru) between 1 and 60),
  name_en         text not null check (char_length(name_en) between 1 and 60),
  description_ru  text not null default '' check (char_length(description_ru) <= 300),
  description_en  text not null default '' check (char_length(description_en) <= 300),
  duration_days   integer check (duration_days is null or duration_days between 1 and 3650), -- null = lifetime
  price_minor     bigint not null check (price_minor >= 0),
  currency        char(3) not null default 'RUB' check (currency ~ '^[A-Z]{3}$'),
  perks           jsonb not null default '[]'::jsonb check (jsonb_typeof(perks) = 'array'),
  funpay_url      text check (funpay_url is null or funpay_url ~ '^https://funpay\.com/'),
  sort_order      integer not null default 0,
  is_active       boolean not null default true,
  is_featured     boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (product_id, slug)
);

-- ── orders ─────────────────────────────────────────────────────────────────
create table public.orders (
  id                  uuid primary key default gen_random_uuid(),
  public_code         text not null unique,                 -- e.g. MC-7K2QX9, shown to buyer
  user_id             uuid not null references public.profiles (id) on delete restrict,
  product_id          uuid not null references public.products (id) on delete restrict,
  plan_id             uuid not null references public.subscription_plans (id) on delete restrict,
  plan_snapshot       jsonb not null,                       -- name/duration at purchase time
  amount_minor        bigint not null check (amount_minor >= 0),
  currency            char(3) not null,
  provider            public.payment_provider not null,
  status              public.order_status not null default 'pending',
  provider_reference  text check (provider_reference is null or char_length(provider_reference) <= 64),
  expires_at          timestamptz not null,
  paid_at             timestamptz,
  reviewed_by         uuid references public.profiles (id),
  review_note         text check (review_note is null or char_length(review_note) <= 500),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
-- One external payment reference can only ever be attached to one order.
create unique index orders_provider_reference_key
  on public.orders (provider, upper(provider_reference))
  where provider_reference is not null;
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status) where status in ('pending', 'awaiting_confirmation');

-- ── transactions ───────────────────────────────────────────────────────────
create table public.transactions (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders (id) on delete restrict,
  user_id          uuid not null references public.profiles (id) on delete restrict,
  provider         public.payment_provider not null,
  provider_txn_id  text not null check (char_length(provider_txn_id) <= 128),
  amount_minor     bigint not null check (amount_minor >= 0),
  currency         char(3) not null,
  status           public.transaction_status not null,
  created_at       timestamptz not null default now(),
  unique (provider, provider_txn_id)
);
create index transactions_user_created_idx on public.transactions (user_id, created_at desc);

-- ── payment_events (idempotency ledger) ────────────────────────────────────
create table public.payment_events (
  id            uuid primary key default gen_random_uuid(),
  provider      public.payment_provider not null,
  event_id      text not null check (char_length(event_id) <= 128),
  order_id      uuid references public.orders (id) on delete set null,
  payload       jsonb not null default '{}'::jsonb,   -- never store secrets or card data here
  result        text not null default 'received',
  received_at   timestamptz not null default now(),
  processed_at  timestamptz,
  unique (provider, event_id)
);

-- ── subscriptions (one row per granted period = full history) ─────────────
create table public.subscriptions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete restrict,
  product_id      uuid not null references public.products (id) on delete restrict,
  plan_id         uuid not null references public.subscription_plans (id) on delete restrict,
  order_id        uuid unique references public.orders (id) on delete restrict,  -- 1 order → max 1 period
  status          public.subscription_status not null default 'active',
  starts_at       timestamptz not null,
  expires_at      timestamptz,                                  -- null = lifetime
  revoked_at      timestamptz,
  revoked_reason  text check (revoked_reason is null or char_length(revoked_reason) <= 300),
  created_at      timestamptz not null default now(),
  check (expires_at is null or expires_at > starts_at)
);
create index subscriptions_user_product_idx on public.subscriptions (user_id, product_id, expires_at desc);

-- ── product_releases ───────────────────────────────────────────────────────
create table public.product_releases (
  id             uuid primary key default gen_random_uuid(),
  product_id     uuid not null references public.products (id) on delete restrict,
  version        text not null check (version ~ '^[0-9A-Za-z.+-]{1,32}$'),
  changelog_ru   text not null default '' check (char_length(changelog_ru) <= 5000),
  changelog_en   text not null default '' check (char_length(changelog_en) <= 5000),
  storage_path   text check (storage_path is null or storage_path ~ '^[A-Za-z0-9/_.-]{1,200}$'),
  file_size      bigint check (file_size is null or file_size > 0),
  sha256         text check (sha256 is null or sha256 ~ '^[a-f0-9]{64}$'),
  requirements   text not null default '' check (char_length(requirements) <= 300),
  published_at   timestamptz,
  created_by     uuid references public.profiles (id),
  created_at     timestamptz not null default now(),
  unique (product_id, version)
);

-- ── downloads ──────────────────────────────────────────────────────────────
create table public.downloads (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  release_id  uuid not null references public.product_releases (id) on delete restrict,
  created_at  timestamptz not null default now()
);
create index downloads_user_created_idx on public.downloads (user_id, created_at desc);

-- ── announcements ──────────────────────────────────────────────────────────
create table public.announcements (
  id            uuid primary key default gen_random_uuid(),
  title_ru      text not null check (char_length(title_ru) between 1 and 120),
  title_en      text not null check (char_length(title_en) between 1 and 120),
  body_ru       text not null default '' check (char_length(body_ru) <= 2000),
  body_en       text not null default '' check (char_length(body_en) <= 2000),
  level         public.announcement_level not null default 'info',
  published_at  timestamptz,
  created_by    uuid references public.profiles (id),
  created_at    timestamptz not null default now()
);

-- ── support ────────────────────────────────────────────────────────────────
create table public.support_tickets (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  category         public.ticket_category not null,
  subject          text not null check (char_length(subject) between 3 and 120),
  status           public.ticket_status not null default 'open',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  last_message_at  timestamptz not null default now()
);
create index support_tickets_user_idx on public.support_tickets (user_id, last_message_at desc);
create index support_tickets_status_idx on public.support_tickets (status, last_message_at desc);

create table public.support_messages (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references public.support_tickets (id) on delete cascade,
  author_id   uuid not null references public.profiles (id) on delete cascade,
  is_staff    boolean not null default false,
  body        text not null check (char_length(body) between 1 and 5000),
  created_at  timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_messages (ticket_id, created_at);

-- ── admin_audit_logs ───────────────────────────────────────────────────────
create table public.admin_audit_logs (
  id            bigint generated always as identity primary key,
  actor_id      uuid references public.profiles (id) on delete set null,
  action        text not null,
  target_table  text,
  target_id     text,
  details       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);
create index admin_audit_logs_created_idx on public.admin_audit_logs (created_at desc);

-- ── status_incidents (status page history & maintenance windows) ───────────
create table public.status_incidents (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 3 and 140),
  body         text not null default '' check (char_length(body) <= 4000),
  severity     public.status_level not null,
  components   text[] not null default '{}',
  starts_at    timestamptz not null default now(),
  resolved_at  timestamptz,
  created_by   uuid references public.profiles (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index status_incidents_starts_idx on public.status_incidents (starts_at desc);

-- ───────────────────────────────────────────────────────────────────────────
-- migrations/20261203000002_functions_rls.sql
-- ───────────────────────────────────────────────────────────────────────────
-- MotionClient · 0002 · Access helpers, triggers, RLS policies, grants and RPCs
--
-- Model:
--   * Clients (anon / authenticated) can only SELECT rows they are allowed to see.
--   * Every write that matters (orders, payments, subscriptions, tickets, admin
--     actions) goes through SECURITY DEFINER functions that validate input,
--     check the caller's role server-side and write the audit log atomically.
--   * The only direct client write is a column-limited UPDATE on own profile.

-- ═══════════════════════════════════════════════════════════════════════════
-- Helpers (schema "private" is NOT exposed through the Data API)
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function private.current_app_role()
returns public.app_role
language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p
  where p.id = auth.uid() and p.is_banned = false
$$;

create or replace function private.is_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(private.current_app_role() in ('support', 'admin'), false) $$;

create or replace function private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(private.current_app_role() = 'admin', false) $$;

create or replace function private.has_active_subscription(p_user uuid, p_product uuid default null)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user
      and (p_product is null or s.product_id = p_product)
      and s.status = 'active'
      and s.starts_at <= now()
      and (s.expires_at is null or s.expires_at > now())
  )
$$;

create or replace function private.audit(
  p_action text, p_table text, p_target text, p_details jsonb default '{}'::jsonb
) returns void
language sql security definer set search_path = ''
as $$
  insert into public.admin_audit_logs (actor_id, action, target_table, target_id, details)
  values (auth.uid(), p_action, p_table, p_target, coalesce(p_details, '{}'::jsonb))
$$;

create or replace function private.require_admin() returns void
language plpgsql stable security definer set search_path = ''
as $$ begin
  if not private.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

create or replace function private.require_staff() returns void
language plpgsql stable security definer set search_path = ''
as $$ begin
  if not private.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

create or replace function private.require_user() returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = v_uid and is_banned) then
    raise exception 'account_banned' using errcode = '42501';
  end if;
  return v_uid;
end $$;

create or replace function private.random_code(p_len int default 6)
returns text
language plpgsql volatile set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  -- no 0/O/1/I
  bytes bytea := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  out text := '';
begin
  for i in 0 .. p_len - 1 loop
    out := out || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return out;
end $$;

-- ═══════════════════════════════════════════════════════════════════════════
-- Triggers
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger plans_touch before update on public.subscription_plans
  for each row execute function private.touch_updated_at();
create trigger orders_touch before update on public.orders
  for each row execute function private.touch_updated_at();
create trigger tickets_touch before update on public.support_tickets
  for each row execute function private.touch_updated_at();
create trigger incidents_touch before update on public.status_incidents
  for each row execute function private.touch_updated_at();

-- Create a profile for every new auth user.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  wanted  text := new.raw_user_meta_data ->> 'username';
  v_name  text;
  v_loc   text := case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'ru' end;
begin
  v_name := case when wanted ~ '^[A-Za-z0-9_]{3,24}$' then wanted end;
  for attempt in 1 .. 8 loop
    if v_name is null then
      v_name := 'user_' || substr(md5(new.id::text || clock_timestamp()::text || attempt::text), 1, 10);
    end if;
    begin
      insert into public.profiles (id, username, locale) values (new.id, v_name, v_loc);
      return new;
    exception when unique_violation then
      v_name := null;  -- taken (also covers concurrent signups) → generate a fallback
    end;
  end loop;
  raise exception 'could_not_allocate_username';
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ═══════════════════════════════════════════════════════════════════════════
-- Row Level Security
-- ═══════════════════════════════════════════════════════════════════════════
alter table public.profiles            enable row level security;
alter table public.products            enable row level security;
alter table public.subscription_plans  enable row level security;
alter table public.orders              enable row level security;
alter table public.transactions        enable row level security;
alter table public.payment_events      enable row level security;
alter table public.subscriptions       enable row level security;
alter table public.product_releases    enable row level security;
alter table public.downloads           enable row level security;
alter table public.announcements       enable row level security;
alter table public.support_tickets     enable row level security;
alter table public.support_messages    enable row level security;
alter table public.admin_audit_logs    enable row level security;
alter table public.status_incidents    enable row level security;

create policy "profiles: self or staff read" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));
create policy "profiles: self update" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "products: public read active" on public.products
  for select to anon, authenticated
  using (is_active or (select private.is_staff()));

create policy "plans: public read active" on public.subscription_plans
  for select to anon, authenticated
  using (is_active or (select private.is_staff()));

create policy "orders: own or staff" on public.orders
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy "transactions: own or staff" on public.transactions
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy "payment_events: admin only" on public.payment_events
  for select to authenticated
  using ((select private.is_admin()));

create policy "subscriptions: own or staff" on public.subscriptions
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy "releases: published or staff" on public.product_releases
  for select to anon, authenticated
  using ((published_at is not null and published_at <= now()) or (select private.is_staff()));

create policy "downloads: own or staff" on public.downloads
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy "announcements: published or staff" on public.announcements
  for select to anon, authenticated
  using ((published_at is not null and published_at <= now()) or (select private.is_staff()));

create policy "tickets: own or staff" on public.support_tickets
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy "messages: ticket owner or staff" on public.support_messages
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (select 1 from public.support_tickets t
               where t.id = ticket_id and t.user_id = (select auth.uid()))
  );

create policy "audit: admin only" on public.admin_audit_logs
  for select to authenticated
  using ((select private.is_admin()));

create policy "incidents: public read" on public.status_incidents
  for select to anon, authenticated
  using (true);

-- ═══════════════════════════════════════════════════════════════════════════
-- Grants (least privilege; Supabase grants ALL by default, so reset first)
-- ═══════════════════════════════════════════════════════════════════════════
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated, public;

grant select on public.products, public.subscription_plans, public.product_releases,
                public.announcements, public.status_incidents
  to anon, authenticated;
grant select on public.profiles, public.orders, public.transactions, public.subscriptions,
                public.downloads, public.support_tickets, public.support_messages,
                public.payment_events, public.admin_audit_logs
  to authenticated;
grant update (username, avatar_url, locale, notify_email) on public.profiles to authenticated;

revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;
revoke all on all functions in schema private from public;
grant execute on function private.is_staff(), private.is_admin(), private.current_app_role(),
                          private.has_active_subscription(uuid, uuid)
  to anon, authenticated, service_role;

-- ═══════════════════════════════════════════════════════════════════════════
-- Internal: grant subscription for a verified order (idempotent per order)
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function private.grant_subscription_for_order(p_order_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  o        public.orders;
  v_days   int;
  v_start  timestamptz;
  v_latest timestamptz;
  v_life   boolean;
  v_id     uuid;
begin
  select * into o from public.orders where id = p_order_id;
  if not found or o.status <> 'paid' then raise exception 'order_not_paid'; end if;

  select id into v_id from public.subscriptions where order_id = o.id;
  if found then return v_id; end if;  -- already granted

  v_days := (o.plan_snapshot ->> 'duration_days')::int;

  -- Renewal: a new period starts when the current one ends.
  select bool_or(expires_at is null), max(expires_at)
    into v_life, v_latest
    from public.subscriptions
   where user_id = o.user_id and product_id = o.product_id
     and status = 'active' and (expires_at is null or expires_at > now());

  if coalesce(v_life, false) then raise exception 'lifetime_already_active'; end if;
  v_start := greatest(now(), coalesce(v_latest, now()));

  insert into public.subscriptions (user_id, product_id, plan_id, order_id, starts_at, expires_at)
  values (o.user_id, o.product_id, o.plan_id, o.id, v_start,
          case when v_days is null then null else v_start + make_interval(days => v_days) end)
  returning id into v_id;
  return v_id;
end $$;

-- ═══════════════════════════════════════════════════════════════════════════
-- User RPCs
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.create_order(p_plan_id uuid, p_provider public.payment_provider)
returns table (id uuid, public_code text, status public.order_status, expires_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid  uuid := private.require_user();
  p      public.subscription_plans;
  v_code text;
  v_id   uuid;
begin
  if p_provider <> 'funpay' then
    raise exception 'provider_unavailable';  -- crypto: not configured yet
  end if;

  select sp.* into p from public.subscription_plans sp
    join public.products pr on pr.id = sp.product_id and pr.is_active
   where sp.id = p_plan_id and sp.is_active;
  if not found then raise exception 'plan_unavailable'; end if;

  if exists (select 1 from public.subscriptions s
              where s.user_id = v_uid and s.product_id = p.product_id
                and s.status = 'active' and s.expires_at is null) then
    raise exception 'lifetime_already_active';
  end if;

  if (select count(*) from public.orders o
       where o.user_id = v_uid and o.status in ('pending', 'awaiting_confirmation')
         and o.expires_at > now()) >= 3 then
    raise exception 'too_many_open_orders';
  end if;

  loop
    v_code := 'MC-' || private.random_code(6);
    exit when not exists (select 1 from public.orders o where o.public_code = v_code);
  end loop;

  insert into public.orders (public_code, user_id, product_id, plan_id, plan_snapshot,
                             amount_minor, currency, provider, expires_at)
  values (v_code, v_uid, p.product_id, p.id,
          jsonb_build_object('slug', p.slug, 'name_ru', p.name_ru, 'name_en', p.name_en,
                             'duration_days', p.duration_days),
          p.price_minor, p.currency, p_provider, now() + interval '48 hours')
  returning orders.id into v_id;

  return query select o.id, o.public_code, o.status, o.expires_at from public.orders o where o.id = v_id;
end $$;

create or replace function public.submit_payment_reference(p_order_id uuid, p_reference text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_ref text := upper(regexp_replace(coalesce(p_reference, ''), '^#', ''));
  o     public.orders;
begin
  if v_ref !~ '^[A-Z0-9]{6,16}$' then raise exception 'invalid_reference'; end if;

  select * into o from public.orders where id = p_order_id and user_id = v_uid for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.status <> 'pending' then raise exception 'order_not_pending'; end if;
  if o.expires_at <= now() then raise exception 'order_expired'; end if;

  begin
    update public.orders set provider_reference = v_ref, status = 'awaiting_confirmation'
     where id = o.id;
  exception when unique_violation then
    raise exception 'reference_already_used';
  end;
end $$;

create or replace function public.cancel_order(p_order_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := private.require_user();
begin
  update public.orders set status = 'cancelled'
   where id = p_order_id and user_id = v_uid and status in ('pending', 'awaiting_confirmation');
  if not found then raise exception 'order_not_cancellable'; end if;
end $$;

create or replace function public.create_support_ticket(
  p_category public.ticket_category, p_subject text, p_body text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_id  uuid;
begin
  if (select count(*) from public.support_tickets
       where user_id = v_uid and status in ('open', 'in_progress')) >= 5 then
    raise exception 'too_many_open_tickets';
  end if;
  insert into public.support_tickets (user_id, category, subject)
  values (v_uid, p_category, btrim(p_subject)) returning id into v_id;
  insert into public.support_messages (ticket_id, author_id, is_staff, body)
  values (v_id, v_uid, false, btrim(p_body));
  return v_id;
end $$;

create or replace function public.post_support_message(p_ticket_id uuid, p_body text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid   uuid := private.require_user();
  v_staff boolean := private.is_staff();
  t       public.support_tickets;
begin
  select * into t from public.support_tickets where id = p_ticket_id for update;
  if not found or (t.user_id <> v_uid and not v_staff) then raise exception 'ticket_not_found'; end if;
  if t.status = 'closed' then raise exception 'ticket_closed'; end if;

  insert into public.support_messages (ticket_id, author_id, is_staff, body)
  values (t.id, v_uid, v_staff and t.user_id <> v_uid, btrim(p_body));

  update public.support_tickets
     set last_message_at = now(),
         status = case
           when v_staff and t.user_id <> v_uid and t.status = 'open' then 'in_progress'
           when t.user_id = v_uid and t.status = 'resolved' then 'open'
           else t.status end
   where id = t.id;

  if v_staff and t.user_id <> v_uid then
    perform private.audit('ticket.reply', 'support_tickets', t.id::text);
  end if;
end $$;

-- Returns the storage path only if the caller is entitled; logs the download.
create or replace function public.authorize_download(p_release_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  r     public.product_releases;
begin
  select * into r from public.product_releases
   where id = p_release_id and published_at is not null and published_at <= now()
     and storage_path is not null;
  if not found then raise exception 'release_not_found'; end if;
  if not private.has_active_subscription(v_uid, r.product_id) then
    raise exception 'subscription_required' using errcode = '42501';
  end if;
  if (select count(*) from public.downloads
       where user_id = v_uid and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'download_rate_limited';
  end if;
  insert into public.downloads (user_id, release_id) values (v_uid, r.id);
  return r.storage_path;
end $$;

-- ═══════════════════════════════════════════════════════════════════════════
-- Staff / admin RPCs — every call is role-checked and audited
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.admin_confirm_order(p_order_id uuid, p_note text default null)
returns uuid  -- subscription id
language plpgsql security definer set search_path = ''
as $$
declare
  o      public.orders;
  v_sub  uuid;
begin
  perform private.require_admin();

  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;

  if o.status = 'paid' then  -- idempotent: never grant twice
    select id into v_sub from public.subscriptions where order_id = o.id;
    return v_sub;
  end if;
  if o.status <> 'awaiting_confirmation' or o.provider_reference is null then
    raise exception 'order_not_awaiting_confirmation';
  end if;

  insert into public.payment_events (provider, event_id, order_id, payload, result, processed_at)
  values (o.provider, 'manual-confirm:' || o.id::text, o.id,
          jsonb_build_object('reference', o.provider_reference, 'confirmed_by', auth.uid()),
          'confirmed', now());

  insert into public.transactions (order_id, user_id, provider, provider_txn_id,
                                   amount_minor, currency, status)
  values (o.id, o.user_id, o.provider, o.provider_reference, o.amount_minor, o.currency, 'confirmed');

  update public.orders
     set status = 'paid', paid_at = now(), reviewed_by = auth.uid(),
         review_note = left(p_note, 500)
   where id = o.id;

  v_sub := private.grant_subscription_for_order(o.id);

  perform private.audit('order.confirm', 'orders', o.id::text,
    jsonb_build_object('reference', o.provider_reference, 'amount_minor', o.amount_minor,
                       'currency', o.currency, 'subscription_id', v_sub));
  return v_sub;
end $$;

create or replace function public.admin_reject_order(p_order_id uuid, p_note text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.orders
     set status = 'cancelled', reviewed_by = auth.uid(), review_note = left(p_note, 500)
   where id = p_order_id and status in ('pending', 'awaiting_confirmation');
  if not found then raise exception 'order_not_rejectable'; end if;
  perform private.audit('order.reject', 'orders', p_order_id::text, jsonb_build_object('note', p_note));
end $$;

create or replace function public.admin_revoke_subscription(p_subscription_id uuid, p_reason text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.subscriptions
     set status = 'revoked', revoked_at = now(), revoked_reason = left(p_reason, 300)
   where id = p_subscription_id and status = 'active';
  if not found then raise exception 'subscription_not_active'; end if;
  perform private.audit('subscription.revoke', 'subscriptions', p_subscription_id::text,
                        jsonb_build_object('reason', p_reason));
end $$;

create or replace function public.admin_set_user_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_user_id = auth.uid() then raise exception 'cannot_change_own_role'; end if;
  update public.profiles set role = p_role where id = p_user_id;
  if not found then raise exception 'user_not_found'; end if;
  perform private.audit('user.set_role', 'profiles', p_user_id::text, jsonb_build_object('role', p_role));
end $$;

create or replace function public.admin_set_user_ban(p_user_id uuid, p_banned boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_user_id = auth.uid() then raise exception 'cannot_ban_self'; end if;
  update public.profiles set is_banned = p_banned where id = p_user_id;
  if not found then raise exception 'user_not_found'; end if;
  perform private.audit(case when p_banned then 'user.ban' else 'user.unban' end,
                        'profiles', p_user_id::text);
end $$;

create or replace function public.admin_upsert_plan(
  p_id uuid, p_product_id uuid, p_slug text, p_name_ru text, p_name_en text,
  p_description_ru text, p_description_en text, p_duration_days int, p_price_minor bigint,
  p_currency text, p_perks jsonb, p_funpay_url text, p_sort_order int,
  p_is_active boolean, p_is_featured boolean
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  perform private.require_admin();
  if p_id is null then
    insert into public.subscription_plans (product_id, slug, name_ru, name_en, description_ru,
      description_en, duration_days, price_minor, currency, perks, funpay_url, sort_order,
      is_active, is_featured)
    values (p_product_id, p_slug, p_name_ru, p_name_en, coalesce(p_description_ru, ''),
      coalesce(p_description_en, ''), p_duration_days, p_price_minor, upper(p_currency),
      coalesce(p_perks, '[]'::jsonb), nullif(p_funpay_url, ''), coalesce(p_sort_order, 0),
      coalesce(p_is_active, true), coalesce(p_is_featured, false))
    returning id into v_id;
    perform private.audit('plan.create', 'subscription_plans', v_id::text, jsonb_build_object('slug', p_slug));
  else
    update public.subscription_plans set
      slug = p_slug, name_ru = p_name_ru, name_en = p_name_en,
      description_ru = coalesce(p_description_ru, ''), description_en = coalesce(p_description_en, ''),
      duration_days = p_duration_days, price_minor = p_price_minor, currency = upper(p_currency),
      perks = coalesce(p_perks, '[]'::jsonb), funpay_url = nullif(p_funpay_url, ''),
      sort_order = coalesce(p_sort_order, 0), is_active = coalesce(p_is_active, true),
      is_featured = coalesce(p_is_featured, false)
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'plan_not_found'; end if;
    perform private.audit('plan.update', 'subscription_plans', v_id::text,
      jsonb_build_object('slug', p_slug, 'price_minor', p_price_minor, 'is_active', p_is_active));
  end if;
  return v_id;
end $$;

create or replace function public.admin_set_ticket_status(p_ticket_id uuid, p_status public.ticket_status)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_staff();
  update public.support_tickets set status = p_status where id = p_ticket_id;
  if not found then raise exception 'ticket_not_found'; end if;
  perform private.audit('ticket.set_status', 'support_tickets', p_ticket_id::text,
                        jsonb_build_object('status', p_status));
end $$;

create or replace function public.admin_upsert_announcement(
  p_id uuid, p_title_ru text, p_title_en text, p_body_ru text, p_body_en text,
  p_level public.announcement_level, p_publish boolean
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  perform private.require_admin();
  if p_id is null then
    insert into public.announcements (title_ru, title_en, body_ru, body_en, level, published_at, created_by)
    values (p_title_ru, p_title_en, coalesce(p_body_ru, ''), coalesce(p_body_en, ''), p_level,
            case when p_publish then now() end, auth.uid())
    returning id into v_id;
  else
    update public.announcements set title_ru = p_title_ru, title_en = p_title_en,
      body_ru = coalesce(p_body_ru, ''), body_en = coalesce(p_body_en, ''), level = p_level,
      published_at = case when p_publish then coalesce(published_at, now()) end
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'announcement_not_found'; end if;
  end if;
  perform private.audit('announcement.upsert', 'announcements', v_id::text,
                        jsonb_build_object('published', p_publish));
  return v_id;
end $$;

create or replace function public.admin_upsert_incident(
  p_id uuid, p_title text, p_body text, p_severity public.status_level,
  p_components text[], p_starts_at timestamptz, p_resolved boolean
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  perform private.require_admin();
  if p_id is null then
    insert into public.status_incidents (title, body, severity, components, starts_at, resolved_at, created_by)
    values (p_title, coalesce(p_body, ''), p_severity, coalesce(p_components, '{}'),
            coalesce(p_starts_at, now()), case when p_resolved then now() end, auth.uid())
    returning id into v_id;
  else
    update public.status_incidents set title = p_title, body = coalesce(p_body, ''),
      severity = p_severity, components = coalesce(p_components, '{}'),
      starts_at = coalesce(p_starts_at, starts_at),
      resolved_at = case when p_resolved then coalesce(resolved_at, now()) end
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'incident_not_found'; end if;
  end if;
  perform private.audit('incident.upsert', 'status_incidents', v_id::text,
                        jsonb_build_object('severity', p_severity, 'resolved', p_resolved));
  return v_id;
end $$;

-- Signup helper: lets the registration form tell the user a name is taken
-- (the auth endpoints are rate-limited per IP at the edge).
create or replace function public.is_username_available(p_username text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_username ~ '^[A-Za-z0-9_]{3,24}$'
     and not exists (select 1 from public.profiles where lower(username) = lower(p_username))
$$;

-- Housekeeping, called by the Worker cron with the secret key (service_role).
create or replace function public.run_maintenance()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_orders int; v_subs int;
begin
  update public.orders set status = 'expired'
   where status = 'pending' and expires_at <= now();
  get diagnostics v_orders = row_count;
  update public.subscriptions set status = 'expired'
   where status = 'active' and expires_at is not null and expires_at <= now();
  get diagnostics v_subs = row_count;
  return jsonb_build_object('orders_expired', v_orders, 'subscriptions_expired', v_subs);
end $$;

-- Function grants: nothing is callable unless granted here.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.create_order(uuid, public.payment_provider),
  public.submit_payment_reference(uuid, text),
  public.cancel_order(uuid),
  public.create_support_ticket(public.ticket_category, text, text),
  public.post_support_message(uuid, text),
  public.authorize_download(uuid),
  public.admin_confirm_order(uuid, text),
  public.admin_reject_order(uuid, text),
  public.admin_revoke_subscription(uuid, text),
  public.admin_set_user_role(uuid, public.app_role),
  public.admin_set_user_ban(uuid, boolean),
  public.admin_upsert_plan(uuid, uuid, text, text, text, text, text, int, bigint, text, jsonb, text, int, boolean, boolean),
  public.admin_set_ticket_status(uuid, public.ticket_status),
  public.admin_upsert_announcement(uuid, text, text, text, text, public.announcement_level, boolean),
  public.admin_upsert_incident(uuid, text, text, public.status_level, text[], timestamptz, boolean)
to authenticated;
grant execute on function public.is_username_available(text) to anon, authenticated;
grant execute on function public.run_maintenance() to service_role;

-- ───────────────────────────────────────────────────────────────────────────
-- migrations/20261203000003_storage.sql
-- ───────────────────────────────────────────────────────────────────────────
-- MotionClient · 0003 · Storage buckets & policies
-- avatars  : public read, users write only inside their own folder  avatars/<uid>/...
-- releases : private; objects are served only via short-lived signed URLs which the
--            server creates with the user's session — Storage re-checks this policy.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars',  'avatars',  true,  2097152, array['image/png', 'image/jpeg', 'image/webp']),
  ('releases', 'releases', false, null,    null)
on conflict (id) do nothing;

create policy "avatars: owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars: owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "releases: subscribers read" on storage.objects
  for select to authenticated
  using (bucket_id = 'releases' and (select private.has_active_subscription((select auth.uid()))));

-- ───────────────────────────────────────────────────────────────────────────
-- seed.sql
-- ───────────────────────────────────────────────────────────────────────────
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

-- ═════ 20261203000004_trial.sql ═════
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

-- ═════ 20261203000005_admin.sql ═════
-- MotionClient · admin panel helpers.
-- Every function checks the caller's role inside the database (never trusts the client);
-- every state change is written to admin_audit_logs. Safe to re-run.

-- ── Dashboard counters (staff) ──────────────────────────────────────────────
create or replace function public.admin_stats()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_staff();
  return jsonb_build_object(
    'users',           (select count(*) from public.profiles),
    'users_7d',        (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'active_subs',     (select count(distinct user_id) from public.subscriptions
                         where status = 'active' and starts_at <= now()
                           and (expires_at is null or expires_at > now())),
    'awaiting_orders', (select count(*) from public.orders where status = 'awaiting_confirmation'),
    'pending_orders',  (select count(*) from public.orders where status = 'pending'),
    'open_tickets',    (select count(*) from public.support_tickets where status in ('open', 'in_progress')),
    'revenue_30d',     (select coalesce(sum(amount_minor), 0) from public.transactions
                         where status = 'confirmed' and currency = 'RUB'
                           and created_at > now() - interval '30 days'),
    'revenue_total',   (select coalesce(sum(amount_minor), 0) from public.transactions
                         where status = 'confirmed' and currency = 'RUB')
  );
end $$;

-- ── User list with e-mail and current access (staff) ───────────────────────
-- E-mail lives in auth.users, which clients cannot read; staff get it through this function only.
create or replace function public.admin_list_users(p_query text default null, p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, username text, email text, role public.app_role, is_banned boolean,
  created_at timestamptz, email_confirmed boolean, access_until timestamptz, lifetime boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare q text := nullif(btrim(coalesce(p_query, '')), '');
begin
  perform private.require_staff();
  return query
    select p.id, p.username, u.email::text, p.role, p.is_banned, p.created_at,
           u.email_confirmed_at is not null,
           s.until, coalesce(s.life, false)
      from public.profiles p
      join auth.users u on u.id = p.id
      left join lateral (
        select max(x.expires_at) as until, bool_or(x.expires_at is null) as life
          from public.subscriptions x
         where x.user_id = p.id and x.status = 'active'
           and (x.expires_at is null or x.expires_at > now())
      ) s on true
     where q is null
        or p.username ilike '%' || q || '%'
        or u.email ilike '%' || q || '%'
        or p.id::text = q
     order by p.created_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 200)
    offset greatest(coalesce(p_offset, 0), 0);
end $$;

-- ── Manually grant access (admin) ───────────────────────────────────────────
-- p_days > 0 → that many days; p_days null → the plan's own duration (null duration = lifetime).
-- Like a purchase, a new period starts when the current one ends.
create or replace function public.admin_grant_subscription(
  p_user_id uuid, p_plan_id uuid, p_days int default null, p_reason text default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  pl       public.subscription_plans;
  v_days   int;
  v_latest timestamptz;
  v_life   boolean;
  v_start  timestamptz;
  v_id     uuid;
begin
  perform private.require_admin();
  if p_reason is null or char_length(btrim(p_reason)) < 3 then raise exception 'reason_required'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then raise exception 'user_not_found'; end if;
  select * into pl from public.subscription_plans where id = p_plan_id;
  if not found then raise exception 'plan_not_found'; end if;
  if p_days is not null and (p_days < 1 or p_days > 3650) then raise exception 'invalid_days'; end if;
  v_days := coalesce(p_days, pl.duration_days);

  perform pg_advisory_xact_lock(hashtext('sub:' || p_user_id::text));
  select bool_or(expires_at is null), max(expires_at) into v_life, v_latest
    from public.subscriptions
   where user_id = p_user_id and product_id = pl.product_id
     and status = 'active' and (expires_at is null or expires_at > now());
  if coalesce(v_life, false) then raise exception 'lifetime_already_active'; end if;
  v_start := greatest(now(), coalesce(v_latest, now()));

  insert into public.subscriptions (user_id, product_id, plan_id, status, starts_at, expires_at)
  values (p_user_id, pl.product_id, pl.id, 'active', v_start,
          case when v_days is null then null else v_start + make_interval(days => v_days) end)
  returning id into v_id;

  perform private.audit('subscription.grant', 'subscriptions', v_id::text,
    jsonb_build_object('user_id', p_user_id, 'plan', pl.slug, 'days', v_days, 'reason', left(btrim(p_reason), 300)));
  return v_id;
end $$;

revoke all on function public.admin_stats(), public.admin_list_users(text, int, int),
  public.admin_grant_subscription(uuid, uuid, int, text) from public, anon;
grant execute on function public.admin_stats(), public.admin_list_users(text, int, int),
  public.admin_grant_subscription(uuid, uuid, int, text) to authenticated;

commit;
