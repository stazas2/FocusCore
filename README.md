# FocusCore

Монорепозиторий для системы продуктивности. Основной roadmap см. в [plan.md](plan.md).

## Структура

- `backend/` — Express API v1 (перейдёт на Nest позже).
- `web/` — React + Vite клиент (auth/dashboard/tasks/pomodoro).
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

## Web (текущий прогресс)

- Vite + React + TypeScript, роутинг через `react-router-dom`.
- Контекст авторизации хранит access/refresh токены в LocalStorage, поддерживает login/register/refresh/logout.
- Страницы:
  - `/login` — формы входа и регистрации.
  - `/` — дашборд со статистикой `/stats/daily`.
  - `/tasks` — фильтруемый список задач, создание, обновление статусов, удаление.
  - `/pomodoro` — запуск/завершение сессий и обзор дневного лога.
- ENV: скопируйте `web/.env.example` → `.env` и задайте `VITE_API_URL` (по умолчанию `http://localhost:4000`).
- Скрипты: `npm run dev`, `npm run build`, `npm run preview` (Node 20+ рекомендуется из-за требований Vite 7).

## Следующие шаги

1. Для backend — подключить боевой Postgres и прогнать `prisma migrate dev`, затем покрыть интеграционными тестами основные сценарии.
2. Для web — обвязать реальные интеграции (Notion/Telegram) и расширить UI (цели, weekly stats, полноценный помодоро-таймер).
3. Начать работу над сервисом интеграций/ботом и вести документацию в `docs/`.

Все изменения фиксируйте небольшими коммитами и сверяйтесь с планом.
