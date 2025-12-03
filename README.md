# FocusCore

Монорепозиторий для системы продуктивности. Основной roadmap см. в [plan.md](plan.md).

## Структура

- `backend/` — Express API v1 (перейдёт на Nest позже).
- `web/` — будущий React + Vite клиент.
- `bot/` — будущий Telegram-бот.
- `docs/` — схемы и заметки.

## Backend (текущий прогресс)

- Node.js + TypeScript, Express, Prisma, PostgreSQL.
- Скрипты: `npm run dev`, `npm run build`, `npm start` (после сборки).
- Настройки среды: скопируйте `backend/.env.example` → `backend/.env` и задайте `DATABASE_URL`, `JWT_SECRET`, `PORT`.
- Проверка готовности: `curl http://localhost:4000/health` после `npm run dev`.

## Следующие шаги

1. Дописать Prisma-схему и миграции.
2. Реализовать модули Auth/Goals/Tasks/Sessions/Stats.
3. Инициализировать фронтенд и телеграм-бот согласно плану.

Все изменения фиксируйте небольшими коммитами и сверяйтесь с планом.
