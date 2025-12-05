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

export type JobPayload = TaskSyncJob | TaskDeleteJob;
