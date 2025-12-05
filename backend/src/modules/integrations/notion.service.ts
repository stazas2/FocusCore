import { Client } from '@notionhq/client';
import crypto from 'crypto';
import fetch from 'node-fetch';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../middlewares/errorHandler';
import { env } from '../../config/env';
import { enqueueTaskSync } from '../queue/jobProducer';

export type TaskStatus = 'todo' | 'in_progress' | 'done';

const NOTION_STATUS_TO_LOCAL: Record<string, TaskStatus> = {
  todo: 'todo',
  'to do': 'todo',
  backlog: 'todo',
  'in progress': 'in_progress',
  progress: 'in_progress',
  doing: 'in_progress',
  processing: 'in_progress',
  done: 'done',
  completed: 'done',
  complete: 'done',
};

const LOCAL_TO_NOTION_STATUS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

const normalizeStatus = (value?: string | null): TaskStatus => {
  if (!value) return 'todo';
  const normalized = value.trim().toLowerCase();
  return NOTION_STATUS_TO_LOCAL[normalized] ?? 'todo';
};

const dateOnlyString = (date: Date) => date.toISOString().split('T')[0];

const extractTitle = (properties: Record<string, any>): string => {
  const titleProperty = properties.Name;
  const text = titleProperty?.title ?? [];
  const plain = text.map((block: any) => block.plain_text).join(' ').trim();
  return plain.length > 0 ? plain : 'Без названия';
};

const extractDescription = (properties: Record<string, any>): string | null => {
  const desc = properties.Description;
  if (desc?.rich_text?.length) {
    return desc.rich_text.map((block: any) => block.plain_text).join(' ').trim();
  }
  return null;
};

const extractPlannedDay = (properties: Record<string, any>): Date | null => {
  const dateProp = properties.PlannedDay ?? properties.Date ?? properties.Deadline;
  const value = dateProp?.date?.start;
  return value ? new Date(value) : null;
};

const computeNotionHash = (input: {
  title: string;
  description?: string | null;
  plannedDay?: Date | null;
  status: TaskStatus;
}) => {
  const hash = crypto.createHash('sha1');
  hash.update(input.title ?? '');
  hash.update('::');
  hash.update(input.description ?? '');
  hash.update('::');
  hash.update(input.plannedDay ? input.plannedDay.toISOString() : '');
  hash.update('::');
  hash.update(input.status);
  return hash.digest('hex');
};

const notionApiRequest = async <T>(
  token: string,
  path: string,
  body: Record<string, unknown>,
): Promise<T> => {
  const response = await fetch(`https://api.notion.com/v1/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Notion-Version': '2022-06-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    throw new ApiError(response.status, errorBody?.message?.toString() ?? 'Notion request failed', errorBody);
  }

  return (await response.json()) as T;
};

export const connectNotion = async (userId: string, notionToken: string, databaseId: string) => {
  await prisma.notionIntegration.upsert({
    where: { userId },
    update: { notionToken, databaseId },
    create: { userId, notionToken, databaseId },
  });

  const tasks = await prisma.task.findMany({ where: { userId } });
  await Promise.all(tasks.map((task) => enqueueTaskSync(task.id, 'push')));
};

const getIntegrationContext = async (userId: string) => {
  let integration = await prisma.notionIntegration.findUnique({ where: { userId } });
  if (!integration) {
    if (env.NOTION_TOKEN && env.NOTION_DATABASE_ID) {
      await connectNotion(userId, env.NOTION_TOKEN, env.NOTION_DATABASE_ID);
      integration = await prisma.notionIntegration.findUnique({ where: { userId } });
    } else {
      throw new ApiError(404, 'Notion integration is not connected and env defaults are not set');
    }
  }

  if (!integration) {
    throw new ApiError(500, 'Failed to load Notion integration for user');
  }

  const notion = new Client({ auth: integration.notionToken }) as any;
  return { integration, notion };
};

type TaskPayload = {
  title: string;
  description?: string | null;
  status: TaskStatus;
  plannedDay?: Date | null;
  completedAt?: Date | null;
};

const buildNotionProperties = (payload: TaskPayload) => {
  const properties: Record<string, any> = {
    Name: {
      title: [
        {
          text: {
            content: payload.title.trim().length > 0 ? payload.title : 'Без названия',
          },
        },
      ],
    },
    Status: {
      select: {
        name: LOCAL_TO_NOTION_STATUS[payload.status] ?? LOCAL_TO_NOTION_STATUS.todo,
      },
    },
  };

  properties.Description = {
    rich_text: payload.description
      ? [
          {
            text: { content: payload.description },
          },
        ]
      : [],
  };

  properties.PlannedDay = {
    date: payload.plannedDay ? { start: dateOnlyString(payload.plannedDay) } : null,
  };

  return properties;
};

type SyncOptions = {
  pageSize?: number;
  cursor?: string;
  fullScan?: boolean;
};

type SyncResult = { created: number; updated: number; skipped: number; total: number };

export const createNotionTask = async (userId: string, payload: TaskPayload) => {
  const { notion, integration } = await getIntegrationContext(userId);
  const response = await notion.pages.create({
    parent: { database_id: integration.databaseId },
    properties: buildNotionProperties(payload),
  });
  return response;
};

export const updateNotionTask = async (userId: string, notionPageId: string, payload: TaskPayload) => {
  const { notion } = await getIntegrationContext(userId);
  await notion.pages.update({
    page_id: notionPageId,
    properties: buildNotionProperties(payload),
  });
};

export const deleteNotionTask = async (userId: string, notionPageId: string) => {
  const { notion } = await getIntegrationContext(userId);
  await notion.pages.update({
    page_id: notionPageId,
    archived: true,
  });
};

export const syncNotionTasks = async (
  userId: string,
  optionsOrPageSize?: number | SyncOptions,
): Promise<SyncResult> => {
  const options: SyncOptions =
    typeof optionsOrPageSize === 'number' ? { pageSize: optionsOrPageSize } : optionsOrPageSize ?? {};
  const pageSize = options.pageSize ?? 50;

  const { integration } = await getIntegrationContext(userId);
  let hasMore = true;
  let cursor: string | undefined = options.cursor ?? integration.lastCursor ?? undefined;
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let total = 0;

  const initialSyncAt = options.fullScan ? null : integration.lastSyncAt;

  while (hasMore) {
    const body: Record<string, unknown> = {
      start_cursor: cursor,
      page_size: pageSize,
    };

    if (initialSyncAt) {
      const since = new Date(initialSyncAt.getTime() - 60 * 1000); // небольшое окно для безопасности
      body.filter = {
        timestamp: 'last_edited_time',
        last_edited_time: { on_or_after: since.toISOString() },
      };
    }

    const response = await notionApiRequest<any>(integration.notionToken, `databases/${integration.databaseId}/query`, body);
    total += response.results.length;

    await Promise.all(
      response.results.map(async (page: any) => {
        const notionPageId = page.id;
        const properties = page.properties ?? {};
        const title = extractTitle(properties);
        const description = extractDescription(properties);
        const plannedDay = extractPlannedDay(properties);
        const status = normalizeStatus(properties.Status?.select?.name);
        const lastEdited = page.last_edited_time ? new Date(page.last_edited_time) : new Date();
        const hash = computeNotionHash({ title, description, plannedDay, status });

        const existing = await prisma.task.findUnique({ where: { notionPageId } });
        const baseData = {
          title,
          description,
          plannedDay: plannedDay ?? null,
          status,
          notionSyncedAt: new Date(),
          notionLastHash: hash,
          notionLastEditedAt: lastEdited,
          completedAt: status === 'done' ? new Date(page.last_edited_time ?? new Date()) : null,
        };

        if (existing) {
          if (existing.notionLastHash === hash) {
            await prisma.task.update({
              where: { id: existing.id },
              data: {
                notionSyncedAt: baseData.notionSyncedAt,
                notionLastEditedAt: baseData.notionLastEditedAt,
              },
            });
            skipped += 1;
          } else {
            await prisma.task.update({
              where: { id: existing.id },
              data: baseData,
            });
            updated += 1;
          }
        } else {
          await prisma.task.create({
            data: {
              userId,
              priority: 3,
              notionPageId,
              ...baseData,
            },
          });
          created += 1;
        }
      }),
    );

    hasMore = response.has_more;
    cursor = response.next_cursor ?? undefined;
  }

  await prisma.notionIntegration.update({
    where: { userId },
    data: { lastSyncAt: new Date(), lastCursor: cursor ?? null },
  });

  return { created, updated, skipped, total };
};
