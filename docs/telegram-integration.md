# Telegram-интеграция (бот + backend)

## Цели
- Telegram-бот — отдельный Node/TS сервис (`bot/`), не обращается напрямую к БД.
- Backend остаётся источником правды: бот только вызывает API или принимает уведомления из очереди.
- Пользователь вручную линкует аккаунт → подтверждаем `telegramId`, выдаём токен для запросов от бота.

## Архитектура
```
Telegram API <-> bot/ (Telegraf/Grammy) <-> backend REST (auth, tasks, sessions)
                                         ^             |
                                         |             v
                                 Redis (Bull queue) <-+  (notification jobs)
```

### Основные компоненты
1. **TelegramLink**: расширяем модель (Prisma) полями `telegramId`, `linkCode`, `expiresAt`, `lastPingAt`.
2. **REST-эндпоинты**:
   - `POST /integrations/telegram/link` — сгенерировать `linkCode`, TTL 10 мин.
   - `POST /integrations/telegram/confirm` — бот присылает `linkCode` и `telegramId`, бекенд подтверждает связь.
   - `POST /integrations/telegram/webhook` (опц.) — если хотим принимать команды через бекенд (webhook → queue).
   - `POST /integrations/telegram/unlink` — отвязать пользователя.
3. **Очереди**:
   - `notification.telegram` — создаём job при событиях (`task.created`, `task.completed`, дневной дайджест).
   - Worker в `backend/src/workers/telegramNotifier.ts` тянет job, делает POST в бот (`BOT_WEBHOOK_URL/notify`) или пишет напрямую в Redis pub/sub (если бот слушает).
4. **Bot service**:
   - Команды `/start <code>`, `/today`, `/focus`, `/complete <id>`.
   - Хранит `BOT_API_TOKEN` (чтобы backend доверял запросам бота).
   - Endpoints: `POST /bot/task-update` (бекенд уведомляет бота), `POST /bot/push` (бекенд → бот).

## Потоки
### Линковка
1. Пользователь в вебе жмёт «Подключить Telegram».
2. Front вызывает `POST /integrations/telegram/link`.
3. API создаёт `TelegramLink` с `linkCode`, возвращает его фронту.
4. Пользователь в Telegram открывает бота, вводит `/start <linkCode>`.
5. Бот вызывает `POST /integrations/telegram/confirm` с `linkCode`, `telegramId`, `username`.
6. Backend помечает `confirmed=true`, выдаёт `botAccessToken` (хранит у себя). Бот сохраняет соответствие `telegramId -> botAccessToken`.

### Push уведомления
1. Любое событие (task created/completed, pomodoro finished) логируется через `ActivityLog`.
2. Service/handler выбрасывает `notification.telegram` job с payload `{ userId, template, data }`.
3. Worker тянет job, конвертирует в текст и делает POST в бот `POST /bot/notify` с подписью `BOT_SHARED_SECRET`.
4. Бот отправляет сообщение через Telegram API.

### Pull команды
1. Пользователь пишет `/today`.
2. Бот достаёт `botAccessToken` (или хранит refresh flow), делает `GET /tasks?date=today` от имени пользователя.
3. Форматирует ответ и отправляет в чат.

## Планы реализации
1. **База / Prisma**:
   - Добавить `telegramId` (string), `linkCode`, `linkCodeExpiresAt`, `botAccessToken`, `lastNotifiedAt`.
   - Индекс по `telegramId`.
2. **Backend**:
   - Router `src/modules/integrations/telegram.routes.ts`.
   - Service `telegram.service.ts` с логикой link/confirm/unlink + отправка job в очередь.
   - Worker `telegramNotifier`.
3. **Bot**:
   - Новый пакет `bot/` (Node 20, TypeScript, `grammy` + `axios`).
   - Хранить `.env` (`BOT_TOKEN`, `BACKEND_URL`, `BOT_SHARED_SECRET`).
   - Реализовать команды `/start`, `/today`, `/complete`, `/focus`.
   - HTTP endpoint `/notify` (express/fastify) → бот отправляет сообщение в соответствующий чат.
4. **Frontend**:
   - В профиле: показать статус интеграции, кнопку «Сгенерировать код», таймер валидности, инструкции.
5. **Документация**:
   - Обновить README (backend), добавить секцию «Telegram Bot».
   - Нарисовать sequence диаграмму линковки/уведомлений.
