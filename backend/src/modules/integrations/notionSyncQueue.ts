import { prisma } from '../../lib/prisma';
import { enqueueTaskSync } from '../queue/jobProducer';

export const enqueueFullNotionSync = async (userId: string) => {
  const tasks = await prisma.task.findMany({ where: { userId } });
  await Promise.all(tasks.map((task) => enqueueTaskSync(task.id, 'push')));
};
