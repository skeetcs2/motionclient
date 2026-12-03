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
