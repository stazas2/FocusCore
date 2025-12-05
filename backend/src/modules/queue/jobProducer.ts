import { jobQueue } from './jobQueue';
import {
  JobPayload,
  TaskSyncJob,
  TaskDeleteJob,
  TelegramNotificationJob,
  TelegramNotificationTemplate,
  NotionPullJob,
} from './jobTypes';

const enqueue = async (payload: JobPayload) => jobQueue.add(payload, { attempts: 3, backoff: 5000 });

export const enqueueTaskSync = async (taskId: string, direction: TaskSyncJob['direction']) =>
  enqueue({ type: 'task.sync', taskId, direction });

export const enqueueTaskDelete = async (userId: string, notionPageId: string, taskId?: string) =>
  enqueue({ type: 'task.delete', userId, notionPageId, taskId } satisfies TaskDeleteJob);

export const enqueueTelegramNotification = async (
  userId: string,
  template: TelegramNotificationTemplate,
  payload: Record<string, unknown>,
) => enqueue({ type: 'notification.telegram', userId, template, payload } satisfies TelegramNotificationJob);

export const enqueueNotionPull = async (userId: string, options?: NotionPullJob['options']) =>
  enqueue({ type: 'notion.pull', userId, options } satisfies NotionPullJob);
