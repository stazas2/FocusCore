# Добавление новых колонок Notion в FocusCore

> Краткая памятка, чтобы не забыть все места, которые нужно править при поддержке новых колонок в Notion.

1. **Notion база**
   - Создаём поле в базе Notion с нужным типом (select/date/...).
   - Обновляем интеграцию/доступы, если поле завязано на другом workspace.

2. **Prisma-схема (`backend/prisma/schema.prisma`)**
   - Добавляем новое поле в модель `Task` (или другую сущность).
   - Запускаем `npx prisma migrate dev --name add_<field>` (или `migrate diff` в офлайн-режиме).

3. **Notion парсинг (`backend/src/modules/integrations/notion.service.ts`)**
   - В функциях `extract...` и `buildNotionProperties`:
     - Прочитать новое свойство из `page.properties`.
     - Преобразовать в тип Prisma/доменной модели.
     - При создании/обновлении страниц в Notion проставлять значение обратно.
   - Обновить `TaskPayload` и места, где оно используется.

4. **Маршруты и схемы (`backend/src/modules/tasks/...`)**
   - В `task.schemas.ts` добавить поле в `createTaskSchema`/`updateTaskSchema`.
   - В `task.routes.ts` передавать новое значение при создании/обновлении (и в Prisma, и в вызовах `createNotionTask`/`updateNotionTask`).

5. **API-ответы**
   - Убедиться, что `prisma.task.findMany`/`findFirst` выбирают новое поле.
   - Если поле нужно на фронте — расширить типы API (`web/src/types/...`), сервисы и UI.

6. **Документация**
   - README/plan: описать обязательные колонки Notion (добавить новую) и подход к синку.

7. **Проверки**
   - Прогнать `npm run build` в backend/web.
   - Через Postman/фронт проверить, что создание/обновление задач отражается в Notion и обратно.

Эта последовательность покрывает оба направления синхронизации — новые поля появятся в FocusCore и будут корректно отправляться в Notion.***
