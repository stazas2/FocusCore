import { prisma } from '../../lib/prisma';
import { enqueueNotionPull, enqueueTaskSync } from '../queue/jobProducer';

export const enqueueFullNotionSync = async (userId: string) => {
  const tasks = await prisma.task.findMany({ where: { userId } });
  await Promise.all(tasks.map((task) => enqueueTaskSync(task.id, 'push')));
};

export const enqueueNotionPullJob = async (userId: string, options?: { pageSize?: number; fullScan?: boolean }) =>
  enqueueNotionPull(userId, options);
