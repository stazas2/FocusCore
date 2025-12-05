# План: Postgres как источник, Notion как интеграция

> Цель: сделать Postgres основой домена (tasks/goals/sessions), а Notion — интеграцией/зеркалом. План можно выполнять по этапам, отмечая чекбоксы.

## 1. Актуальное состояние
- [x] Документировать текущую схему БД (диаграмма + описания полей) в `docs/`.
- [x] Зафиксировать миграции (`0001_init`, `0002_add_task_completed_at`, `0003_sync_fields_activity_log`) в README/плане, проверить, что `prisma migrate dev` проходит.
- [x] Обновить README (backend) с явной формулировкой: «Postgres — источник, Notion — интеграция».

## 2. Слой доменной логики (Postgres)
- [x] Пересмотреть модели (`Task`, `Goal`, `Session`, `Integration`, `PomodoroConfig`):
  - [x] Добавить `SyncStatus`/`syncVersion` (позволит отслеживать состояние по Notion).
  - [x] Настроить индексы по `userId + status`, `completedAt`, `plannedDay`.
- [x] Добавить таблицу `ActivityLog` (actions: task_created, task_completed, session_started, sync_success/failure).
- [ ] Реализовать сервисы на Prisma (например, `TaskService`, `SessionService`) с чёткими методами для CRUD и изменений статусов.
- [x] API `/tasks` / `/stats` переводим полностью на Postgres данные (без необходимости синка прям в хендлерах).

## 3. Синхронизация с Notion
- [x] Создать модуль `notion-sync`:
  - [x] Очередь на Redis (`Bull`) + worker (`src/workers/taskSyncWorker.ts`), env `REDIS_URL`.
  - [x] Worker подхватывает `task.sync` задания и обновляет `syncStatus/lastSyncError`.
  - [x] `/integrations/notion/...` переключить на очередь (ручной `sync` теперь ставит `notion.pull` job).
- [x] Сценарий `task_created/updated/deleted` → очередь «push to Notion».
- [x] Добавить периодический «pull from Notion» (cron/worker) и `lastKnownHash` (поля `notionLastHash`, фильтр по `last_edited_time`).
- [ ] Добавить dead-letter/многоразовые ретраи сверх базовых.
- [ ] Обновить `docs/notion-columns.md` с учётом очереди и sync-статусов.

## 4. API/Frontend адаптация
- [x] `/tasks`:
  - [x] CRUD всегда работает с Postgres.
  - [x] В ответах включены `syncStatus`, `lastSyncAt`, `lastSyncError` и фронт показывает бейдж.
  - [ ] Добавить фоновую иконку/notification при failed.
- [x] `/stats` и `/dashboard` опираются только на локальные поля (`completedAt`, `plannedDay`).
- [x] UI: добавлена карточка статуса интеграции на дашборде + сбор статуса через `/integrations/notion/status`.
- [ ] Добавить уведомления/видимые алерты при `syncStatus=failed` (сейчас только бейдж).

## 5. Документация и портфолио
- [x] Обновить README (backend) с описанием архитектуры (Postgres ↔ Worker ↔ Notion).
- [x] Добавить диаграммы (Sequence/Component) в `docs/`.
- [x] Подготовить примеры запросов SQL (например, подсчёт завершённых задач, лог активности).
- [x] В разделе «Deployment» описать, как запускать worker, cron, какие переменные.

## 6. Дополнительно (по желанию)
- [ ] Добавить `EventEmitter`/webhooks для синка (например, `task.completed` → queue job).
- [ ] Сделать CLI/скрипт для «полной ресинхронизации Notion ↔ Postgres».
- [x] Покрыть критичные сервисы тестами (unit + integration).
- [ ] Настроить monitoring (логирование sync job, alert на ошибки).

## 7. Интеграция с Telegram (бот)
- [x] Документировать архитектуру бота (`docs/telegram-integration.md`) и обновить README (backend + bot).
- [x] Расширить Prisma-модель `TelegramLink` (telegramId, linkCode, botAccessToken, lastPingAt).
- [x] Добавить эндпоинты `POST /integrations/telegram/{link,confirm,unlink,status}`.
- [x] Очередь `notification.telegram` + worker, который шлёт события в бот.
- [x] Инициализировать `bot/` сервис (Telegraf/Grammy), реализовать команды `/start`, `/today`, `/complete`.
- [x] UI-профиль: кнопка «Подключить Telegram`, отображение статуса и генерация кода.
- [x] Хранить соответствие `telegramId -> botAccessToken` вне памяти бота (бот тянет токен из API при необходимости).

**Примечания**:
- Основной API должен оставаться отзывчивым, поэтому любые длительные операции (Notion fetch) нужно выносить в фон.
- В портфолио подчёркивать: схема БД, миграции, async worker, интеграция с внешним API, UI indicators.
