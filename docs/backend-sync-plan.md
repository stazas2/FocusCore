# План: Postgres как источник, Notion как интеграция

> Цель: сделать Postgres основой домена (tasks/goals/sessions), а Notion — интеграцией/зеркалом. План можно выполнять по этапам, отмечая чекбоксы.

## 1. Актуальное состояние
- [x] Документировать текущую схему БД (диаграмма + описания полей) в `docs/`.
- [x] Зафиксировать миграции (`0001_init`, `0002_add_task_completed_at`, `0003_sync_fields_activity_log`) в README/плане, проверить, что `prisma migrate dev` проходит.
- [ ] Обновить README (backend) с явной формулировкой: «Postgres — источник, Notion — интеграция».

## 2. Слой доменной логики (Postgres)
- [x] Пересмотреть модели (`Task`, `Goal`, `Session`, `Integration`, `PomodoroConfig`):
  - [x] Добавить `SyncStatus`/`syncVersion` (позволит отслеживать состояние по Notion).
  - [x] Настроить индексы по `userId + status`, `completedAt`, `plannedDay`.
- [x] Добавить таблицу `ActivityLog` (actions: task_created, task_completed, session_started, sync_success/failure).
- [ ] Реализовать сервисы на Prisma (например, `TaskService`, `SessionService`) с чёткими методами для CRUD и изменений статусов.
- [x] API `/tasks` / `/stats` переводим полностью на Postgres данные (без необходимости синка прям в хендлерах).

## 3. Синхронизация с Notion
- [ ] Создать модуль `notion-sync`:
  - `SyncQueue` (таблица/очередь) — задания на синк (`taskId`, `direction`, `payload`, `retries`).
  - Worker/cron (node script или независимый process) который:
    1. Берёт задания (`sync to Notion`/`sync from Notion`).
    2. Выполняет их с учётом rate limits.
    3. Обновляет `syncStatus`, `lastSyncAt`, логирует ошибки.
  - Эндпоинты `/integrations/notion/connect`, `/sync` должны ставить задания в очередь, а не синхронно обходить весь Notion.
- [ ] Определить синх-сценарии:
  - `task_created/updated/deleted` → добавить задание «push to Notion».
  - Периодический «pull from Notion» (например, раз в 5 минут) → обновлять локальные задачи (сохранить `lastKnownHash`).
- [ ] Добавить retry/Dead-letter (например, 3 попытки).
- [ ] Обновить `docs/notion-columns.md` с учётом очереди и sync-статусов.

## 4. API/Frontend адаптация
- [ ] `/tasks`:
  - CRUD всегда работает с Postgres.
  - В ответах включаем `syncStatus`, `lastSyncAt`, флаг `pendingSync`.
  - Фронт показывает маркеры (например, «синхронизация идёт»).
- [ ] `/stats` и `/dashboard` опираются только на локальные поля (используя `completedAt`, `plannedDay` и т.д.).
- [ ] UI: добавить панель интеграций (показывать статус Notion, ошибку, кнопку «повторить синк»).
- [ ] Добавить уведомления на фронте, если sync error (по данным API).

## 5. Документация и портфолио
- [ ] Обновить README (backend) с описанием архитектуры (Postgres ↔ Worker ↔ Notion).
- [ ] Добавить диаграммы (Sequence/Component) в `docs/`.
- [ ] Подготовить примеры запросов SQL (например, подсчёт завершённых задач, лог активности).
- [ ] В разделе «Deployment» описать, как запускать worker, cron, какие переменные.

## 6. Дополнительно (по желанию)
- [ ] Добавить `EventEmitter`/webhooks для синка (например, `task.completed` → queue job).
- [ ] Сделать CLI/скрипт для «полной ресинхронизации Notion ↔ Postgres».
- [ ] Покрыть критичные сервисы тестами (unit + integration).
- [ ] Настроить monitoring (логирование sync job, alert на ошибки).

**Примечания**:
- Основной API должен оставаться отзывчивым, поэтому любые длительные операции (Notion fetch) нужно выносить в фон.
- В портфолио подчёркивать: схема БД, миграции, async worker, интеграция с внешним API, UI indicators.
