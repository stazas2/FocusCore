# FocusCore — web-клиент

React + TypeScript + Vite (SPA) для управления задачами и помодоро-сессиями.

## Подготовка

1. Скопируйте `.env.example` → `.env` и укажите `VITE_API_URL` (по умолчанию `http://localhost:4000`).
2. Установите зависимости: `npm install` (Node 20+ рекомендуется для Vite 7).
3. Запустите dev-сервер: `npm run dev`.
4. Production-сборка: `npm run build`.

## Структура

- `src/context/AuthContext.tsx` — хранение пользователя и JWT (access/refresh) с LocalStorage.
- `src/services/api.ts` — тонкий fetch-клиент с обработкой ошибок.
- `src/pages/` — основные страницы (Login, Dashboard, Tasks, Pomodoro).
- `src/components/` — `AppLayout`, `ProtectedRoute` и общие блоки.
- `src/routes/AppRoutes.tsx` — роутинг, подключение контекста.

## Функционал

- **Auth**: логин/регистрация, хранение токенов, автоматический редирект на защищённые страницы.
- **Dashboard**: запрос `/stats/daily`, карточки по задачам/сессиям/фокусу.
- **Tasks**: список задач с фильтрами по дате/статусу, форма добавления, обновление статуса, удаление.
- **Pomodoro**: запуск/завершение сессий, заметки, список сегодняшних сессий.

Дальше: подключить реальные интеграции (Notion/Telegram) и расширить UI (например, список целей, weekly stats, компоненты для Pomodoro таймера).
