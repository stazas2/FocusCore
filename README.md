# FocusCore

Монорепозиторий для системы продуктивности. Основной roadmap см. в [plan.md](plan.md).

## Структура

- `backend/` — Express API v1 (перейдёт на Nest позже).
- `web/` — React + Vite клиент (auth/dashboard/tasks/pomodoro).
- `bot/` — будущий Telegram-бот.
- `docs/` — схемы и заметки.

## Документация
- [`docs/architecture.md`](docs/architecture.md) — общая схема (компоненты, последовательности, SQL-примеры, инструкции по запуску worker/bot).
- [`docs/database-schema.md`](docs/database-schema.md) — описание сущностей БД и примерные запросы.
- [`docs/backend-sync-plan.md`](docs/backend-sync-plan.md) — чек-листы по этапам.
- [`docs/telegram-integration.md`](docs/telegram-integration.md) — подробности по боту и очереди уведомлений.

## Backend (текущий прогресс)

- Express 5 + TypeScript + Prisma 5 поверх PostgreSQL. Postgres — основной источник данных, Notion служит интеграцией/зеркалом.
- Модули: `auth`, `goals`, `tasks`, `sessions`, `stats`, `integrations/notion`, `integrations/telegram`, очередь (`modules/queue`) и фоновые воркеры (`src/workers/*`).
- Скрипты: `npm run dev`, `npm run build`, `npm start`, `npm run worker` (Bull-очередь для синков и уведомлений), `npm run pull-sync` (периодический Notion pull).
- `.env`: см. `backend/.env.example` — помимо базовых переменных добавлены `NOTION_TOKEN`, `NOTION_DATABASE_ID`, `REDIS_URL`, `NOTION_PULL_INTERVAL_MS`, `TELEGRAM_BOT_URL`, `TELEGRAM_BOT_SECRET`.
- Prisma миграции:
  - `0001_init` — базовые сущности.
  - `0002_add_task_completed_at` — поле `completedAt` для статистики.
  - `0003_sync_fields_activity_log` — `syncStatus`, `ActivityLog`, индексы.
  - `0004_telegram_link_fields` — расширенные поля `TelegramLink` (linkCode, telegramId, botAccessToken и т.д.).
  Примените `npx prisma migrate dev` (или отдельные SQL из `prisma/migrations/*`).
- API:
  - `/auth`, `/goals`, `/tasks`, `/sessions`, `/stats` — работают только с Postgres, Notion обновляется через очередь `task.sync`.
  - `/integrations/notion` — connect/sync/status (pull/ push).
  - `/integrations/telegram` — link/status/unlink/confirm + серверные команды `/commands/*` для бота.
- Очередь (`Bull` + Redis) обслуживает задачи `task.sync`, `task.delete`, `notification.telegram`.
- Проверка готовности: `npm run dev` и `curl http://localhost:4000/health`.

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
  - `/` — дашборд со статистикой, статусами Notion/Telegram и генерацией кода для бота.
  - `/tasks` — CRUD + фильтры, оптимистичные удаления и тосты.
  - `/pomodoro` — запуск/завершение сессий и обзор дневного лога.
- ENV: скопируйте `web/.env.example` → `.env`, задайте `VITE_API_URL` (`http://localhost:4000` по умолчанию).
- Скрипты: `npm run dev`, `npm run build`, `npm run preview` (Node 20+ рекомендуется из-за требований Vite 7).

## Telegram bot

- Код в `bot/` (Grammy + Express + TypeScript). Скрипты: `npm run dev`, `npm run build`, `npm start`.
- `.env`: `BOT_TOKEN`, `BACKEND_URL`, `BOT_SECRET`, `BOT_PORT` (см. `bot/.env.example`). `BOT_SECRET` должен совпадать с `TELEGRAM_BOT_SECRET` backend-а.
- Возможности:
  - `/start <код>` — привязка пользователя (код генерируется на дашборде → POST `/integrations/telegram/link`).
  - `/today` — список задач на сегодня через `/integrations/telegram/commands/today`.
  - `/complete <taskId>` — завершение задачи.
  - HTTP endpoint `/notify` принимает события из backend воркера и отправляет сообщения пользователям.
- Перед стартом убедитесь, что Redis очередь работает (`docker start focuscore-redis`) и backend воркер `npm run worker` запущен — так бот получит уведомления.

## Следующие шаги

1. Backend — добить сервисный слой (TaskService/SessionService), вынести Notion pull в отдельный worker с `lastKnownHash`, добавить dead-letter и мониторинг очереди.
2. Web — расширить дашборд (weekly статистика, состояние синков), добавить алерты при `syncStatus=failed`, отдельную страницу профиля с настройками бота и интеграций.
3. Bot — хранить токены в персистентном хранилище, добавить ежедневные дайджесты и быстрые кнопки для Pomodoro.
4. Документация — см. `docs/backend-sync-plan.md`, `docs/notion-columns.md`, `docs/telegram-integration.md` для актуальных схем и чек-листов.

Все изменения фиксируйте небольшими коммитами и сверяйтесь с планом.
