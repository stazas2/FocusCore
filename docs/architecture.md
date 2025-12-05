# Архитектура FocusCore

## Компоненты

```mermaid
flowchart LR
  subgraph Client
    WEB[React/Vite Web]
    TG[Telegram Bot]
  end

  subgraph Backend
    API[Express API]
    Worker[Queue Workers]
  end

  DB[(PostgreSQL)]
  Notion[(Notion API)]
  Redis[(Redis/Bull)]

  WEB -->|REST| API
  API -->|Prisma| DB
  API -->|enqueue jobs| Redis
  Worker -->|queries| Notion
  Worker -->|updates| DB
  Worker -->|notifications| TG
  TG -->|commands| API
```

## Последовательность: Создание задачи → синк → уведомление

```mermaid
sequenceDiagram
  autonumber
  participant UI as Web клиент
  participant API as Express API
  participant DB as Postgres
  participant Q as Redis Queue
  participant Worker
  participant Notion
  participant Bot as Telegram Bot

  UI->>API: POST /tasks
  API->>DB: INSERT Task (syncStatus=pending)
  API->>Q: enqueue task.sync (push)
  Note over API,Q: ответ 201 сразу после постановки job
  Worker->>DB: SELECT task
  Worker->>Notion: create/update page
  Notion-->>Worker: OK
  Worker->>DB: UPDATE syncStatus=idle, notionSyncedAt=now
  Worker-->>Bot: POST /notify (task_created)
  Bot-->>User: "🆕 Новая задача"
```

## Запуск сервисов

1. **Postgres** — локально или в Docker. Прогоняем `npx prisma migrate dev` внутри `backend/`.
2. **Redis** — `docker start focuscore-redis` (образ `redis:7`).
3. **API** — `cd backend && npm run dev`.
4. **Queue worker** — `cd backend && npm run worker`.
5. **Notion pull worker (опц.)** — `npm run pull-sync`.
6. **Bot** — `cd bot && npm run dev`, переменные `.env` должны совпадать с `TELEGRAM_BOT_SECRET` бекенда.

## SQL примеры

```sql
-- Последние активные задачи с ожиданием синка
SELECT "id", "title", "syncStatus", "lastSyncError"
FROM "Task"
WHERE "syncStatus" != 'idle'
ORDER BY "updatedAt" DESC
LIMIT 10;

-- Лог активности по пользователю
SELECT "entityType", "action", "createdAt"
FROM "ActivityLog"
WHERE "userId" = $1
ORDER BY "createdAt" DESC;

-- Отчёт по задачам из Notion интеграции
SELECT COUNT(*) FILTER (WHERE "status" = 'done') AS done,
       COUNT(*) FILTER (WHERE "status" != 'done') AS backlog
FROM "Task"
WHERE "userId" = $1
  AND DATE("plannedDay") = CURRENT_DATE;
```
