# FocusCore — план разработки

> Каждую задачу выполняем аккуратно, прогоняем проверки (линт, миграции, ручное тестирование) и оставляем только необходимые комментарии в коде; README обновляем по мере прогресса.

## 0. Архитектура и стек

- **Язык**: TypeScript.
- **Backend v1**: Express + Prisma + PostgreSQL, JWT (access+refresh), валидация через Zod (или Joi).
- **Backend v2**: NestJS (после стабилизации Express API).
- **ORM**: Prisma (общая для Express и Nest).
- **Web**: React + Vite (без SSR для скорости).
- **Bot**: Node.js (telegraf/grammy) — отдельный сервис.
- **Интеграции**: Notion API и Telegram.
- **Источник задач**: основная БД задач остаётся в Notion; FocusCore синхронизирует данные и управляет статусами поверх неё.
- **Монорепо**:
  ```
  focuscore/
    backend/   # Express → Nest
    web/       # React-клиент
    bot/       # Telegram-бот
    docs/      # схемы, заметки, TODO
  ```

## 1. Фаза 1 — модель данных и базовый скелет

### 1.1 Инициализация backend

1. Создать репозиторий `focuscore` и базовую структуру каталогов.
2. В `backend/`: `npm init -y`.
3. Установить зависимости: `typescript`, `ts-node-dev`, `express`, `dotenv`, `zod`, `prisma`, `@prisma/client`, `jsonwebtoken`, `bcrypt`.
4. Настроить `tsconfig.json`, скрипты в `package.json`, `.env` (например, `DATABASE_URL`, `JWT_SECRET`).
5. Создать `src/index.ts` и `/health` endpoint через Express.
6. Проверить запуск локально, описать команды в README.

### 1.2 Prisma-схема

1. `npx prisma init`, прописать `DATABASE_URL`.
2. Добавить модели `User`, `Goal`, `Task`, `Session`, `PomodoroConfig`, `NotionIntegration`, `TelegramLink` (по заданному описанию). В `Task` предусмотреть поле для `notionPageId`/`notionTaskId`, чтобы однозначно ссылаться на записи в Notion.
3. Выполнить `npx prisma migrate dev` (фиксируем миграцию в git).
4. Обновить документацию (`docs/` + README) с описанием моделей и миграций.

## 2. Фаза 2 — Express API v1 (MVP)

### 2.1 Базовая структура

- `src/app.ts`, `src/index.ts`, директории `config/`, `middlewares/`, `modules/{auth,users,goals,tasks,sessions,stats,integrations}`.
- Общие middlewares: логирование, обработка ошибок, валидация.
- Минимальные тесты или ручные проверки эндпоинтов.

### 2.2 Auth-модуль

- `POST /auth/register` — email+password → новый пользователь.
- `POST /auth/login` — выдача пары access/refresh.
- `POST /auth/refresh` — обновление access по refresh.
- Auth middleware для проверки JWT и подстановки `req.user`.
- Валидировать тела запросов Zod/celebrate.

### 2.3 Goals & Tasks

- Goals: `POST`, `GET`, `PATCH /:id`, `DELETE /:id`.
- Tasks: `POST`, `GET` (фильтры по дате/goal/status), `PATCH /:id`, `DELETE /:id`.
- Учитывать поля `plannedDay`, `goalId`, статусы, приоритеты.
- При операциях с задачами хранить и возвращать информацию о связанной записи в Notion (ID, статус синка).
- Обновить README/API-доки.

### 2.4 Помодоро-сессии

- `POST /sessions/start` (body: `taskId?`, `type` = `"pomodoro"|"custom"`).
- `POST /sessions/:id/finish` (`status`, `notes?`).
- `GET /sessions/daily?date=YYYY-MM-DD`, `GET /sessions/weekly?start=YYYY-MM-DD`.
- Проверить переходы статусов, ограничения на параллельные сессии.

### 2.5 Статистика

- `GET /stats/daily`: завершённые задачи, количество помодоро, суммарное фокус-время.
- `GET /stats/weekly`: агрегирование по дням.
- Документировать формат ответов, покрыть тестами бизнес-логику.

## 3. Фаза 3 — Web (React + Vite)

### 3.1 Инициализация

- В `web/`: `npm create vite@latest` (React+TS), подключить UI-библиотеку (MUI/Chakra/Tailwind).
- Настроить `.env`, сервис для запросов к API, обработку токенов (localStorage или httpOnly cookie через прокси).
- README обновить инструкциями по запуску клиента.

### 3.2 Функционал

- **Auth**: страницы логина/регистрации, хранение токена, обработка ошибок.
- **Dashboard**: приветствие, статистика за день (todo/done задачи, количество сессий).
- **Tasks/Goals**: списки/таблицы, фильтр «сегодня», CRUD-операции, перенос задач между днями, завершение, удаление.
- **Pomodoro**: таймер, управление статусами (старт/стоп/пауза), настройки интервалов (чтение/запись PomodoroConfig), создание/завершение Session через API.
- Проверить все пользовательские сценарии end-to-end.

## 4. Фаза 4 — интеграция с Notion

### 4.1 Подготовка

- В Notion создать database и интеграцию с доступом к ней (это основной источник задач, FocusCore выступает в роли синхронизатора и интерфейса).
- В `NotionIntegration` хранить `notionToken`, `databaseId`, `lastSyncAt`.
- Документировать процесс подключения и требования.

### 4.2 API интеграции

- `POST /integrations/notion/connect` — сохранить токен и databaseId.
- `POST /integrations/notion/sync` — импорт последних задач (Notion → FocusCore), маппинг `title/status/plannedDay`, обновление/создание записей.
- Логировать конфликты, предусмотреть дальнейший двусторонний sync.

## 5. Фаза 5 — Telegram-бот

### 5.1 Линк пользователя

- В вебе пользователь вводит `telegramUsername` → создаётся `TelegramLink` (`confirmed = false`).
- Бот (`bot/`, telegraf/grammy): `/start` → запрос кода/токена, сверка с бекендом, `confirmed = true`.
- Проверить сценарий «веб → бот → подтверждение».

### 5.2 Уведомления и действия

- node-cron/воркер для ежедневных уведомлений: задачи на сегодня, количество помодоро.
- Опционально — нотификации о старте/конце сессий.
- Быстрые кнопки: «Начать фокус-сессию 25 мин», «Завершить задачу N».
- Описать расписание и конфигурацию в `docs/`.

## 6. Фаза 6 — миграция на NestJS

### 6.1 Структура Nest-приложения

- Модули: `Auth`, `Users`, `Goals`, `Tasks`, `Sessions`, `Stats`, `Integrations`, `Notifications`.
- Prisma заворачиваем в `PrismaService` с DI.
- Контроллеры/сервисы переписываем с использованием декораторов Nest.

### 6.2 Стратегия перехода

- Поднять Nest рядом (другой порт) или постепенно переносить модули (Auth → Users → Tasks → Sessions → …).
- Проверять совместимость API и корректность миграций.
- Финально переключить клиент и бота на Nest, удалить Express после подтверждения стабильности.

## 7. Фаза 7 — дополнительные фичи (бэклог)

1. **Музыкальный режим** — интеграция аудио/плейлистов, привязка к режимам фокуса.
2. **Горячие клавиши** — глобальные хоткеи (позже Electron-обёртка).
3. **3D-дизайн таймера** — визуальный компонент (Three.js) в клиенте.

## Документация и контроль качества

- README хранит актуальный статус, команды запуска, переменные окружения, чеклист проверок.
- `docs/` содержит схемы БД, диаграммы архитектуры, roadmap и заметки по интеграциям.
- После каждого шага: прогоняем тесты/линты, проверяем миграции и фиксируем выводы в git-коммитах с понятными сообщениями.
