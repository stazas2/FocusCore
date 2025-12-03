# FocusCore

Монорепозиторий для системы продуктивности. Основной roadmap см. в [plan.md](plan.md).

## Структура

- `backend/` — Express API v1 (перейдёт на Nest позже).
- `web/` — будущий React + Vite клиент.
- `bot/` — будущий Telegram-бот.
- `docs/` — схемы и заметки.

## Backend (текущий прогресс)

- Node.js + TypeScript, Express 5, Prisma 5, PostgreSQL.
- Структура модулей: `auth`, `goals`, `tasks`, `sessions`, `stats`, общие middlewares и PrismaClient.
- Скрипты: `npm run dev`, `npm run build`, `npm start`.
- `.env`: скопируйте `backend/.env.example` и задайте `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL`, `PORT`.
- Prisma: схема описана, сгенерирован клиент и миграция (`prisma/migrations/0001_init`). Примените вручную командой `npx prisma migrate dev --name init` после подключения к PostgreSQL.
- API: реализованы `/auth` (register/login/refresh), CRUD для `/goals` и `/tasks` (с фильтрами и связью с Notion ID), `/sessions` (start/finish/daily/weekly) и `/stats` (daily/weekly агрегаты).
- Проверка готовности: `npm run dev` в `backend/` и `curl http://localhost:4000/health`.

## Следующие шаги

1. Настроить реальную базу, прогнать `prisma migrate dev` и проверить основные сценарии (регистрация, CRUD задач, расчёт статистики).
2. Начать работу над интеграционными сервисами (Notion/Telegram) и веб-клиентом согласно [plan.md](plan.md).
3. Вести документацию в `docs/` по мере появления новых модулей.

Все изменения фиксируйте небольшими коммитами и сверяйтесь с планом.
