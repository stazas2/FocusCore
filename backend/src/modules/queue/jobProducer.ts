import { jobQueue } from './jobQueue';
import { JobPayload, TaskSyncJob, TaskDeleteJob } from './jobTypes';

const enqueue = async (payload: JobPayload) => jobQueue.add(payload, { attempts: 3, backoff: 5000 });

export const enqueueTaskSync = async (taskId: string, direction: TaskSyncJob['direction']) =>
  enqueue({ type: 'task.sync', taskId, direction });

export const enqueueTaskDelete = async (userId: string, notionPageId: string, taskId?: string) =>
  enqueue({ type: 'task.delete', userId, notionPageId, taskId } satisfies TaskDeleteJob);
