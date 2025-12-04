export type TaskSyncJob = {
  type: 'task.sync';
  taskId: string;
  direction: 'push' | 'pull';
};

export type JobPayload = TaskSyncJob;
