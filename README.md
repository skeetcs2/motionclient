# MotionClient — сайт и личный кабинет

React Router 8 (SSR) на Cloudflare Workers + Supabase (Auth, Postgres, Storage).
Статус: **в разработке** (фаза 2 из 10). Админ-панель, часть разделов кабинета и полная документация появятся в следующих фазах.

## Быстрый старт (локально)

Нужен Node.js ≥ 22.

```bash
npm i
cp .dev.vars.example .dev.vars   # заполните SUPABASE_SECRET_KEY (локально, не коммитить)
npm run dev                      # http://localhost:9229
```

## Проверки

```bash
npm run typecheck   # TypeScript + генерация типов маршрутов
npm run test:db     # тесты схемы/RLS/RPC на PGlite (без подключения к Supabase)
npm run build
npm run check       # всё сразу
```

## Настройка Supabase (обязательно перед запуском)

1. **Схема БД.** Supabase → SQL Editor → New query → вставьте **`supabase/motionclient_full.sql`** целиком → Run
   (один файл: все миграции + тарифы, в одной транзакции). Либо `supabase db push` + `seed.sql`.
   Пока схема не применена, сайт честно показывает «Тарифы пока не опубликованы» и «Схема БД не применена».
2. **Auth → URL Configuration.** Site URL = ваш домен; в Redirect URLs добавьте `https://<домен>/auth/confirm`.
3. **Auth → Email Templates.** Для писем *Confirm signup* и *Reset password* замените ссылку на:
   - подтверждение: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
   - сброс пароля: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`
4. **Первый админ:** после регистрации выполните в SQL Editor
   `update public.profiles set role = 'admin' where username = '<ваш_логин>';`

## Cloudflare

Переменные (`wrangler.jsonc → vars`): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (публичный ключ), `SITE_URL`
(канонический адрес, например `https://motionclient.example`; используется в ссылках из писем — **задайте в проде**),
`FRAME_ANCESTORS` (`'none'` в проде).

Секрет (никогда не в репозиторий и не в чат):

```bash
npx wrangler secret put SUPABASE_SECRET_KEY
```

После изменения `wrangler.jsonc` выполните `npx wrangler types`.

### Деплой

Это SSR-приложение (Worker + статические ассеты), а не статический сайт: перетаскивание папки в Pages его **не запустит**.

**Вариант A — из терминала (быстрее всего):**
```bash
npm i
npx wrangler login
npx wrangler secret put SUPABASE_SECRET_KEY
npm run deploy                     # сборка + wrangler deploy
```

**Вариант B — через дашборд (Workers Builds):** загрузите проект в GitHub/GitLab →
Workers & Pages → Create → *Import a repository* → Build command: `npm run build`, Deploy command: `npx wrangler deploy`.
Затем Settings → Variables and Secrets → добавьте секрет `SUPABASE_SECRET_KEY` и задайте `SITE_URL`.

## Оплата

- **FunPay** — ручное подтверждение: сайт создаёт заказ с кодом, покупатель оплачивает лот на FunPay и вводит номер заказа FunPay,
  администратор сверяет и подтверждает (действие пишется в журнал аудита). Официального API у FunPay нет; неофициальные
  интеграции не используются. Ссылка на лот задаётся в `subscription_plans.funpay_url`.
- **Криптовалюта** — не подключена; в интерфейсе отключена с пометкой.
