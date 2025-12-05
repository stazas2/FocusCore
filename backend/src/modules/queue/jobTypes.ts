export type TaskSyncJob = {
  type: 'task.sync';
  taskId: string;
  direction: 'push' | 'pull';
};

export type TaskDeleteJob = {
  type: 'task.delete';
  userId: string;
  notionPageId: string;
  taskId?: string;
};

export type TelegramNotificationTemplate = 'task_created' | 'task_completed' | 'task_deleted';

export type TelegramNotificationJob = {
  type: 'notification.telegram';
  userId: string;
  template: TelegramNotificationTemplate;
  payload: Record<string, unknown>;
};

export type NotionPullJob = {
  type: 'notion.pull';
  userId: string;
  options?: {
    pageSize?: number;
    fullScan?: boolean;
  };
};

export type JobPayload = TaskSyncJob | TaskDeleteJob | TelegramNotificationJob | NotionPullJob;
