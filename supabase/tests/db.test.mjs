// Database security & payment-flow tests. Runs the real migrations in PGlite
// (in-process Postgres) on top of a small Supabase stub.  Usage: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { strict as assert } from "node:assert";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, "..");
const db = new PGlite();
process.on("unhandledRejection", (e) => { console.error("\n✗", e?.message ?? e, e?.where ? `\n  at ${e.where}` : ""); process.exit(1); });
const run = (sql) => db.exec(sql);

await run(readFileSync(path.join(dir, "supabase-stub.sql"), "utf8"));
for (const f of readdirSync(path.join(root, "migrations")).sort()) {
  await run(readFileSync(path.join(root, "migrations", f), "utf8"));
}
await run(readFileSync(path.join(root, "seed.sql"), "utf8"));

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const ADMIN = "00000000-0000-4000-8000-0000000000ad";
const BANNED = "00000000-0000-4000-8000-0000000000bb";
await run(`insert into auth.users (id, email, raw_user_meta_data) values
  ('${A}', 'a@x.test', '{"username":"alice"}'),
  ('${B}', 'b@x.test', '{"username":"ALICE"}'),
  ('${ADMIN}', 'admin@x.test', '{}'),
  ('${BANNED}', 'banned@x.test', '{}');
  update public.profiles set role = 'admin' where id = '${ADMIN}';
  update public.profiles set is_banned = true where id = '${BANNED}';`);

async function as(uid, sql, params = []) {
  await run(uid ? `set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`
                : `set role anon; select set_config('request.jwt.claim.sub', '', false);`);
  try { return (await db.query(sql, params)).rows; }
  finally { await run("reset role;"); }
}
async function rejects(uid, sql, pattern, params = []) {
  await assert.rejects(() => as(uid, sql, params), (e) => pattern.test(e.message), `expected ${pattern} for: ${sql}`);
}
const one = async (sql) => (await db.query(sql)).rows[0];
let passed = 0;
async function test(name, fn) { await fn(); passed++; console.log("  ✓", name); }

const plan = async (slug) => (await one(`select id from public.subscription_plans where slug='${slug}'`)).id;
const P3 = await plan("3d"), P7 = await plan("7d"), P30 = await plan("30d"), PL = await plan("lifetime");

console.log("MotionClient DB tests");

await test("signup trigger creates profiles; duplicate username (case-insensitive) falls back", async () => {
  const rows = (await db.query(`select id, username from public.profiles order by username`)).rows;
  assert.equal(rows.length, 4);
  assert.equal(rows.find((r) => r.id === A).username, "alice");
  assert.match(rows.find((r) => r.id === B).username, /^user_[0-9a-f]{10}$/);
});

await test("username availability check (anon)", async () => {
  assert.equal((await as(null, `select public.is_username_available('ALICE') ok`))[0].ok, false);
  assert.equal((await as(null, `select public.is_username_available('fresh_name') ok`))[0].ok, true);
  assert.equal((await as(null, `select public.is_username_available('no spaces') ok`))[0].ok, false);
});

await test("anon sees 6 active plans with exact owner prices, nothing private", async () => {
  const plans = await as(null, `select slug, price_minor, duration_days from public.subscription_plans order by sort_order`);
  assert.deepEqual(plans.map((p) => [p.slug, Number(p.price_minor), p.duration_days]), [
    ["3d", 9000, 3], ["7d", 21000, 7], ["14d", 42000, 14], ["30d", 90000, 30], ["90d", 270000, 90], ["lifetime", 600000, null],
  ]);
  await rejects(null, `select * from public.profiles`, /permission denied/);
  await rejects(null, `select * from public.orders`, /permission denied/);
  await rejects(null, `select public.create_order('${P30}', 'funpay')`, /permission denied/);
});

await test("user sees only own profile and cannot escalate role / unban", async () => {
  assert.equal((await as(A, `select id from public.profiles`)).length, 1);
  await rejects(A, `update public.profiles set role = 'admin' where id = '${A}'`, /permission denied/);
  await rejects(A, `update public.profiles set is_banned = false where id = '${A}'`, /permission denied/);
  await as(A, `update public.profiles set username = 'alice_2' where id = '${A}'`);
  await as(A, `update public.profiles set username = 'hacked' where id = '${B}'`);
  assert.equal((await one(`select username from public.profiles where id='${B}'`)).username.startsWith("user_"), true);
  await rejects(A, `update public.profiles set username = 'x y' where id = '${A}'`, /profiles_username_format/);
});

await test("clients cannot write orders/subscriptions/transactions directly", async () => {
  await rejects(A, `insert into public.subscriptions (user_id, product_id, plan_id, starts_at) select '${A}', product_id, id, now() from public.subscription_plans limit 1`, /permission denied/);
  await rejects(A, `insert into public.transactions (order_id, user_id, provider, provider_txn_id, amount_minor, currency, status) values (gen_random_uuid(), '${A}', 'funpay', 'X', 1, 'RUB', 'confirmed')`, /permission denied/);
  await rejects(A, `update public.orders set status = 'paid'`, /permission denied/);
  await rejects(A, `select public.run_maintenance()`, /permission denied/);
});

let orderA;
await test("create_order computes price server-side; crypto is disabled until configured", async () => {
  [orderA] = await as(A, `select * from public.create_order('${P30}', 'funpay')`);
  assert.match(orderA.public_code, /^MC-[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(Number((await one(`select amount_minor from public.orders where id='${orderA.id}'`)).amount_minor), 90000);
  await rejects(A, `select * from public.create_order('${P30}', 'crypto')`, /provider_unavailable/);
  await rejects(BANNED, `select * from public.create_order('${P30}', 'funpay')`, /account_banned/);
});

await test("users cannot see each other's orders", async () => {
  assert.equal((await as(B, `select id from public.orders`)).length, 0);
  await rejects(B, `select public.submit_payment_reference('${orderA.id}', 'ABC12345')`, /order_not_found/);
});

await test("only admins confirm; confirmation requires a submitted reference", async () => {
  await rejects(A, `select public.admin_confirm_order('${orderA.id}')`, /forbidden/);
  await rejects(ADMIN, `select public.admin_confirm_order('${orderA.id}')`, /order_not_awaiting_confirmation/);
});

await test("a FunPay reference can be attached to only one order", async () => {
  await rejects(A, `select public.submit_payment_reference('${orderA.id}', 'bad ref!')`, /invalid_reference/);
  await as(A, `select public.submit_payment_reference('${orderA.id}', '#abc12345')`);
  const [orderB] = await as(B, `select * from public.create_order('${P3}', 'funpay')`);
  await rejects(B, `select public.submit_payment_reference('${orderB.id}', 'ABC12345')`, /reference_already_used/);
});

let sub1;
await test("confirmation is idempotent: one transaction, one event, one subscription", async () => {
  [{ admin_confirm_order: sub1 }] = await as(ADMIN, `select public.admin_confirm_order('${orderA.id}', 'checked on FunPay')`);
  const [{ admin_confirm_order: again }] = await as(ADMIN, `select public.admin_confirm_order('${orderA.id}')`);
  assert.equal(again, sub1);
  for (const t of ["transactions", "payment_events", "subscriptions"]) {
    assert.equal(Number((await one(`select count(*) c from public.${t} where order_id='${orderA.id}'`)).c), 1, t);
  }
  const s = await one(`select extract(day from expires_at - starts_at)::int as d from public.subscriptions where id='${sub1}'`);
  assert.equal(s.d, 30);
  assert.equal((await one(`select private.has_active_subscription('${A}') ok`)).ok, true);
  assert.equal((await one(`select private.has_active_subscription('${B}') ok`)).ok, false);
});

await test("renewal starts when the current period ends", async () => {
  const [o] = await as(A, `select * from public.create_order('${P7}', 'funpay')`);
  await as(A, `select public.submit_payment_reference('${o.id}', 'REN00001')`);
  const [{ admin_confirm_order: sub2 }] = await as(ADMIN, `select public.admin_confirm_order('${o.id}')`);
  const r = await one(`select (select expires_at from public.subscriptions where id='${sub1}') = starts_at as chained from public.subscriptions where id='${sub2}'`);
  assert.equal(r.chained, true);
  assert.equal((await as(A, `select id from public.subscriptions`)).length, 2);
  assert.equal((await as(B, `select id from public.subscriptions`)).length, 0);
});

await test("lifetime blocks further purchases", async () => {
  const [o] = await as(A, `select * from public.create_order('${PL}', 'funpay')`);
  await as(A, `select public.submit_payment_reference('${o.id}', 'LIFE0001')`);
  await as(ADMIN, `select public.admin_confirm_order('${o.id}')`);
  await rejects(A, `select * from public.create_order('${P3}', 'funpay')`, /lifetime_already_active/);
});

await test("admin actions are audited and audit log is admin-only", async () => {
  assert.equal((await as(ADMIN, `select id from public.admin_audit_logs where action = 'order.confirm'`)).length, 3);
  assert.equal((await as(A, `select id from public.admin_audit_logs`)).length, 0);
  assert.equal((await as(A, `select id from public.payment_events`)).length, 0);
  await rejects(ADMIN, `select public.admin_set_user_role('${ADMIN}', 'user')`, /cannot_change_own_role/);
  await rejects(A, `select public.admin_set_user_role('${A}', 'admin')`, /forbidden/);
});

await test("support tickets are private; staff replies move status to in_progress", async () => {
  const [{ create_support_ticket: t }] = await as(A, `select public.create_support_ticket('payment', 'Order question', 'Hello')`);
  assert.equal((await as(B, `select id from public.support_tickets`)).length, 0);
  assert.equal((await as(B, `select id from public.support_messages`)).length, 0);
  await rejects(B, `select public.post_support_message('${t}', 'peek')`, /ticket_not_found/);
  await as(ADMIN, `select public.post_support_message('${t}', 'We are on it')`);
  assert.equal((await one(`select status from public.support_tickets where id='${t}'`)).status, "in_progress");
  const msgs = await as(A, `select is_staff from public.support_messages where ticket_id='${t}' order by created_at`);
  assert.deepEqual(msgs.map((m) => m.is_staff), [false, true]);
});

await test("private release files: storage policy allows subscribers only", async () => {
  await run(`insert into storage.objects (bucket_id, name) values ('releases', 'launcher/1.0.0/setup.exe')`);
  assert.equal((await as(A, `select name from storage.objects where bucket_id='releases'`)).length, 1);
  assert.equal((await as(B, `select name from storage.objects where bucket_id='releases'`)).length, 0);
});

await test("maintenance expires stale pending orders", async () => {
  await run(`update public.orders set expires_at = now() - interval '1 minute' where status = 'pending'`);
  const r = await one(`select public.run_maintenance() r`);
  assert.ok(r.r.orders_expired >= 1);
});

await test("free trial: once per account, confirmed e-mail, new accounts only, 3 hours from DB clock", async () => {
  const C = "00000000-0000-4000-8000-00000000000c", U = "00000000-0000-4000-8000-0000000000cc";
  await run(`insert into auth.users (id, email, raw_user_meta_data) values ('${C}', 'c@x.test', '{"username":"carol"}');
             insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values ('${U}', 'u@x.test', '{}', null);`);
  // trial plan is hidden and cannot be ordered
  assert.equal((await as(null, `select id from public.subscription_plans where slug='trial'`)).length, 0);
  const TP = await plan("trial");
  await rejects(C, `select public.create_order('${TP}', 'funpay')`, /plan_unavailable/);
  await rejects(null, `select public.claim_trial()`, /permission denied/);
  await rejects(U, `select public.claim_trial()`, /email_not_confirmed/);
  await rejects(BANNED, `select public.claim_trial()`, /account_banned/);
  assert.equal((await as(A, `select public.trial_status() s`))[0].s, "not_eligible");   // already had paid subscriptions
  await rejects(A, `select public.claim_trial()`, /trial_not_eligible/);
  assert.equal((await as(C, `select public.trial_status() s`))[0].s, "available");
  await as(C, `select public.claim_trial()`);
  const sub = await one(`select is_trial, extract(epoch from expires_at - starts_at)::int secs from public.subscriptions where user_id='${C}'`);
  assert.equal(sub.is_trial, true);
  assert.equal(sub.secs, 3 * 3600);
  assert.equal((await one(`select private.has_active_subscription('${C}') ok`)).ok, true);
  assert.equal((await as(C, `select public.trial_status() s`))[0].s, "used");
  await rejects(C, `select public.claim_trial()`, /trial_already_used/);
  // even after it expires / is revoked it cannot be claimed again
  await run(`update public.subscriptions set status = 'expired' where user_id='${C}'`);
  await rejects(C, `select public.claim_trial()`, /trial_already_used/);
  // clients cannot forge trial rows
  await rejects(C, `insert into public.subscriptions (user_id, product_id, plan_id, starts_at, expires_at, is_trial)
                    select '${C}', product_id, id, now(), now() + interval '1 year', true from public.subscription_plans where slug='3d'`, /permission denied/);
});

await test("admin panel: stats/users are staff-only, manual grant is admin-only, audited, extends access", async () => {
  await rejects(A, `select public.admin_stats()`, /forbidden/);
  await rejects(A, `select * from public.admin_list_users()`, /forbidden/);
  await rejects(null, `select public.admin_stats()`, /permission denied/);
  const st = (await as(ADMIN, `select public.admin_stats() s`))[0].s;
  assert.ok(st.users >= 4 && "awaiting_orders" in st && "revenue_30d" in st);
  const found = await as(ADMIN, `select id, email from public.admin_list_users('b@x')`);
  assert.deepEqual(found.map((r) => r.email), ["b@x.test"]);
  await rejects(A, `select public.admin_grant_subscription('${A}', '${P7}', 5, 'gift')`, /forbidden/);
  await rejects(ADMIN, `select public.admin_grant_subscription('${B}', '${P7}', 5, '')`, /reason_required/);
  await rejects(ADMIN, `select public.admin_grant_subscription('${B}', '${P7}', 0, 'bad days')`, /invalid_days/);
  const before = (await one(`select coalesce(max(expires_at), now()) t from public.subscriptions where user_id='${B}' and status='active'`)).t;
  await as(ADMIN, `select public.admin_grant_subscription('${B}', '${P7}', 5, 'compensation')`);
  const g = await one(`select starts_at, expires_at, extract(epoch from expires_at - starts_at)::int secs from public.subscriptions where user_id='${B}' order by created_at desc limit 1`);
  assert.equal(g.secs, 5 * 86400);
  assert.ok(new Date(g.starts_at) >= new Date(before) - 1000);
  assert.equal((await as(ADMIN, `select id from public.admin_audit_logs where action = 'subscription.grant'`)).length, 1);
});

console.log(`\n${passed} passed`);
