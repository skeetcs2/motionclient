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
