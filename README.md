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
- Новая миграция `0002_add_task_completed_at` добавляет поле `completedAt` (используется для ежедневной статистики). Выполните `npx prisma migrate dev --name add_task_completed_at` или примените SQL из `prisma/migrations/0002_add_task_completed_at/migration.sql`.
- API: реализованы `/auth` (register/login/refresh), `/goals`, `/tasks` (все операции создают/читают/обновляют задачи в Notion и синхронизируют локальный кэш), `/sessions` (start/finish/daily/weekly), `/stats` (daily/weekly) и `/integrations/notion` (connect/sync).
- Проверка готовности: `npm run dev` в `backend/` и `curl http://localhost:4000/health`.

### Интеграция с Notion

- Требования к базе Notion: свойства `Name` (title), `Status` (select), `PlannedDay` или `Date` (date), `Description` (rich_text, опционально). Статусы будут замаплены на `todo | in_progress | done`.
- Переменные окружения: добавлены `NOTION_TOKEN` и `NOTION_DATABASE_ID` (см. `backend/.env.example`). Токен берётся из созданной интеграции в Notion, ID — GUID базы (часть ссылки до `?v=`). Если для пользователя нет сохранённой интеграции, сервис попытается использовать эти значения по умолчанию.
- Эндпоинты:
  - `POST /integrations/notion/connect` — передать `notionToken`, `databaseId`, чтобы сохранить креды в БД.
  - `POST /integrations/notion/sync` — вытянуть задачи из Notion и создать/обновить `Task` по `notionPageId`. Доп. параметр `pageSize` (1–100) контролирует размер пачки.
- CRUD по `/tasks` работает поверх Notion:
  - Создание/обновление/удаление задач вызывает Notion API и синхронизирует запись в Postgres (для связей с целями).
  - `GET /tasks` перед выдачей всегда тянет свежие данные из Notion (`syncNotionTasks`), так что список отображает актуальное состояние базы Notion.
- После синка обновляется `lastSyncAt`, в задачах хранится `notionSyncedAt`. FocusCore становится тонким слоем управления поверх Notion-задач.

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
