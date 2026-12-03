# MotionClient — сайт 

## Сайт для чит-клиента MotionClient для Rust.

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

