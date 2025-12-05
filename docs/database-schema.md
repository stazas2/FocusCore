# Схема базы данных FocusCore

## Обзор

База данных PostgreSQL является **основным источником данных** (source of truth) для всего приложения FocusCore. Notion выступает в роли интеграции/зеркала для синхронизации задач.

## Диаграмма связей (ERD)

```
┌─────────────────┐
│      User       │
├─────────────────┤
│ id (PK)         │
│ email (UQ)      │
│ passwordHash    │
│ username        │
│ createdAt       │
└────────┬────────┘
         │
         ├──────────────┐
         │              │
    ┌────▼─────┐   ┌────▼────────────────┐
    │   Goal   │   │  PomodoroConfig     │
    ├──────────┤   ├─────────────────────┤
    │ id (PK)  │   │ id (PK)             │
    │ userId   │   │ userId (UQ, FK)     │
    │ title    │   │ workMinutes         │
    │ ...      │   │ shortBreakMinutes   │
    └────┬─────┘   │ longBreakMinutes    │
         │         │ longBreakEvery      │
    ┌────▼─────┐   └─────────────────────┘
    │   Task   │
    ├──────────┤        ┌─────────────────────┐
    │ id (PK)  │        │ NotionIntegration   │
    │ userId   │        ├─────────────────────┤
    │ goalId   │        │ id (PK)             │
    │ title    │        │ userId (UQ, FK)     │
    │ ...      │        │ notionToken         │
    └────┬─────┘        │ databaseId          │
         │              │ lastSyncAt          │
    ┌────▼────────┐     └─────────────────────┘
    │  Session    │
    ├─────────────┤     ┌─────────────────────┐
    │ id (PK)     │     │   TelegramLink      │
    │ userId      │     ├─────────────────────┤
    │ taskId      │     │ id (PK)             │
    │ type        │     │ userId (UQ, FK)     │
    │ ...         │     │ telegramUsername(UQ)│
    └─────────────┘     │ confirmed           │
                        │ createdAt           │
                        └─────────────────────┘
```

## Таблицы

### User
**Описание**: Пользователи системы

| Поле | Тип | Описание | Ограничения |
|------|-----|----------|-------------|
| id | String (cuid) | Уникальный идентификатор | PRIMARY KEY |
| email | String | Email пользователя | UNIQUE, NOT NULL |
| passwordHash | String | Хеш пароля | NOT NULL |
| username | String | Имя пользователя | NULLABLE |
| createdAt | DateTime | Время регистрации | DEFAULT now() |

**Связи**:
- One-to-Many: Goal, Task, Session
- One-to-One: PomodoroConfig, NotionIntegration, TelegramLink

---

### Goal
**Описание**: Цели пользователей

| Поле | Тип | Описание | Ограничения |
|------|-----|----------|-------------|
| id | String (cuid) | Уникальный идентификатор | PRIMARY KEY |
| userId | String | ID пользователя | FK → User.id, NOT NULL |
| title | String | Название цели | NOT NULL |
| description | String | Описание цели | NULLABLE |
| status | String | Статус цели | NOT NULL |
| createdAt | DateTime | Время создания | DEFAULT now() |

**Связи**:
- Many-to-One: User
- One-to-Many: Task

**Возможные значения status**: `active`, `completed`, `archived`

---

### Task
**Описание**: Задачи пользователей (основная рабочая сущность)

| Поле | Тип | Описание | Ограничения |
|------|-----|----------|-------------|
| id | String (cuid) | Уникальный идентификатор | PRIMARY KEY |
| userId | String | ID пользователя | FK → User.id, NOT NULL |
| goalId | String | ID связанной цели | FK → Goal.id, NULLABLE |
| title | String | Название задачи | NOT NULL |
| description | String | Описание задачи | NULLABLE |
| status | String | Статус задачи | NOT NULL |
| priority | Int | Приоритет (1-5) | NOT NULL |
| plannedDay | DateTime | Запланированный день | NULLABLE |
| completedAt | DateTime | Время завершения | NULLABLE |
| notionPageId | String | ID страницы в Notion | UNIQUE, NULLABLE |
| notionSyncedAt | DateTime | Время последней синхронизации с Notion | NULLABLE |
| notionLastHash | String | Хеш страницы (для пропуска неизменённых записей) | NULLABLE |
| notionLastEditedAt | DateTime | Последнее значение `last_edited_time` из Notion | NULLABLE |
| createdAt | DateTime | Время создания | DEFAULT now() |

**Связи**:
- Many-to-One: User, Goal
- One-to-Many: Session

**Возможные значения status**: `todo`, `in_progress`, `completed`, `archived`

**Индексы**:
- UNIQUE: notionPageId

---

### Session
**Описание**: Рабочие сессии (Pomodoro и др.)

| Поле | Тип | Описание | Ограничения |
|------|-----|----------|-------------|
| id | String (cuid) | Уникальный идентификатор | PRIMARY KEY |
| userId | String | ID пользователя | FK → User.id, NOT NULL |
| taskId | String | ID связанной задачи | FK → Task.id, NULLABLE |
| type | String | Тип сессии | NOT NULL |
| startTime | DateTime | Время начала | NOT NULL |
| endTime | DateTime | Время окончания | NULLABLE |
| status | String | Статус сессии | NOT NULL |
| notes | String | Заметки | NULLABLE |

**Связи**:
- Many-to-One: User, Task

**Возможные значения type**: `work`, `short_break`, `long_break`
**Возможные значения status**: `active`, `completed`, `cancelled`

---

### PomodoroConfig
**Описание**: Конфигурация Pomodoro для пользователя

| Поле | Тип | Описание | Ограничения |
|------|-----|----------|-------------|
| id | String (cuid) | Уникальный идентификатор | PRIMARY KEY |
| userId | String | ID пользователя | FK → User.id, UNIQUE, NOT NULL |
| workMinutes | Int | Длительность рабочей сессии (мин) | NOT NULL |
| shortBreakMinutes | Int | Длительность короткого перерыва (мин) | NOT NULL |
| longBreakMinutes | Int | Длительность длинного перерыва (мин) | NOT NULL |
| longBreakEvery | Int | Количество сессий до длинного перерыва | NOT NULL |

**Связи**:
- One-to-One: User

**Стандартные значения**: 25/5/15/4 (работа/короткий/длинный/каждые N)

---

### NotionIntegration
**Описание**: Интеграция с Notion (токен и настройки)

| Поле | Тип | Описание | Ограничения |
|------|-----|----------|-------------|
| id | String (cuid) | Уникальный идентификатор | PRIMARY KEY |
| userId | String | ID пользователя | FK → User.id, UNIQUE, NOT NULL |
| notionToken | String | OAuth токен Notion | NOT NULL |
| databaseId | String | ID базы данных Notion | NOT NULL |
| lastSyncAt | DateTime | Время последней синхронизации | NULLABLE |
| lastCursor | String | Сохранённый `next_cursor` для продолжения pull | NULLABLE |

**Связи**:
- One-to-One: User

---

### TelegramLink
**Описание**: Связь с Telegram аккаунтом

| Поле | Тип | Описание | Ограничения |
|------|-----|----------|-------------|
| id | String (cuid) | Уникальный идентификатор | PRIMARY KEY |
| userId | String | ID пользователя | FK → User.id, UNIQUE, NOT NULL |
| telegramUsername | String | Username в Telegram | UNIQUE, NULLABLE |
| telegramId | String | ID чата/пользователя в Telegram | UNIQUE, NULLABLE |
| confirmed | Boolean | Подтверждена ли связь | DEFAULT false |
| linkCode | String | Одноразовый код для линковки | UNIQUE, NULLABLE |
| linkCodeExpiresAt | DateTime | Истечение кода | NULLABLE |
| botAccessToken | String | Токен, которым бот авторизуется в API | UNIQUE, NULLABLE |
| lastPingAt | DateTime | Последнее взаимодействие с ботом | NULLABLE |
| createdAt | DateTime | Время создания связи | DEFAULT now() |

**Связи**:
- One-to-One: User

## Миграции

### 0001_init
Инициализация базы данных: создание всех основных таблиц (User, Goal, Task, Session, PomodoroConfig, NotionIntegration, TelegramLink) с первичными ключами, индексами и внешними ключами.

### 0002_add_task_completed_at
Добавление поля `completedAt` в таблицу `Task` для отслеживания времени завершения задач. Это поле используется для статистики и аналитики.

### 0003_sync_fields_activity_log
Расширение таблицы `Task` полями `syncStatus`, `syncVersion`, `lastSyncError`, добавление таблицы `ActivityLog`, индексов для статистики и синхронизации.

### 0004_telegram_link_fields
Добавление полей в `TelegramLink` для полноценной интеграции бота: `telegramId`, `linkCode`, `botAccessToken`, `lastPingAt`, возможность повторной привязки по коду.

### 0005_notion_hash_fields
Добавление `notionLastHash`/`notionLastEditedAt` в `Task` и `lastCursor` в `NotionIntegration` для оптимизации pull-синхронизации и избежания лишних обновлений.

## Планируемые изменения

В рамках рефакторинга архитектуры (Postgres как источник, Notion как интеграция) планируется:

1. **Добавление полей синхронизации в Task**:
   - `syncStatus` (enum: pending, synced, failed)
   - `syncVersion` (int) - версия для отслеживания изменений
   - `lastSyncError` (string) - последняя ошибка синхронизации

2. **Новая таблица SyncQueue**:
   - Очередь заданий на синхронизацию с Notion
   - Поля: taskId, direction (push/pull), payload, retries, status

3. **Новая таблица ActivityLog**:
   - Логирование действий пользователя
   - Поля: userId, action, entityType, entityId, metadata, timestamp

4. **Индексы для оптимизации**:
   - `Task(userId, status)`
   - `Task(userId, plannedDay)`
   - `Task(completedAt)` для статистики
   - `Session(userId, startTime)` для истории

## Примеры запросов

### Получить завершенные задачи за день
```sql
SELECT * FROM "Task"
WHERE "userId" = $1
  AND DATE("completedAt") = $2
  AND "status" = 'completed';
```

### Получить статистику сессий пользователя
```sql
SELECT
  type,
  COUNT(*) as count,
  AVG(EXTRACT(EPOCH FROM ("endTime" - "startTime"))/60) as avg_duration_min
FROM "Session"
WHERE "userId" = $1
  AND "status" = 'completed'
  AND DATE("startTime") = $2
GROUP BY type;
```

### Найти задачи, требующие синхронизации
```sql
SELECT * FROM "Task"
WHERE "notionPageId" IS NOT NULL
  AND ("notionSyncedAt" IS NULL OR "notionSyncedAt" < "updatedAt");
```

### Последние события ActivityLog
```sql
SELECT "entityType", "action", "metadata", "createdAt"
FROM "ActivityLog"
WHERE "userId" = $1
ORDER BY "createdAt" DESC
LIMIT 20;
```

### Статус интеграции Telegram
```sql
SELECT "telegramUsername", "confirmed", "lastPingAt"
FROM "TelegramLink"
WHERE "userId" = $1;
```

### Очередь задач, ожидающих синхронизацию
```sql
SELECT "id", "title", "status", "syncStatus", "lastSyncError"
FROM "Task"
WHERE "syncStatus" != 'idle'
ORDER BY "updatedAt" DESC;
```
