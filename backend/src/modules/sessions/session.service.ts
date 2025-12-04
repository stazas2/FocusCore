import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { logActivity } from '../../lib/activityLog';

export const startSession = async (userId: string, taskId: string | undefined, type: string) => {
  if (taskId) {
    const task = await prisma.task.findFirst({ where: { id: taskId, userId } });
    if (!task) {
      throw new Error('Task not found');
    }
  }

  const running = await prisma.session.findFirst({ where: { userId, status: 'running' } });
  if (running) {
    throw new Error('Another session is already running');
  }

  const session = await prisma.session.create({
    data: {
      userId,
      taskId,
      type,
      startTime: new Date(),
      status: 'running',
    },
    include: { task: true },
  });

  await logActivity(userId, 'session', session.id, 'started', {
    taskId,
    type,
  });

  return session;
};

export const finishSession = async (
  userId: string,
  sessionId: string,
  status: 'completed' | 'aborted',
  notes?: string,
) => {
  const session = await prisma.session.findFirst({ where: { id: sessionId, userId } });
  if (!session) {
    throw new Error('Session not found');
  }

  if (session.status !== 'running') {
    throw new Error('Session already finished');
  }

  const updated = await prisma.session.update({
    where: { id: session.id },
    data: {
      status,
      notes,
      endTime: new Date(),
    },
    include: { task: true },
  });

  await logActivity(userId, 'session', session.id, 'finished', {
    status,
  });

  return updated;
};

export const dailySessions = (userId: string, day: Date) => {
  const start = new Date(day);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);

  return prisma.session.findMany({
    where: {
      userId,
      startTime: { gte: start, lt: end },
    },
    include: { task: true },
    orderBy: { startTime: 'asc' },
  });
};

export const weeklySessions = (userId: string, startDate: Date) => {
  const start = new Date(startDate);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);

  return prisma.session.findMany({
    where: {
      userId,
      startTime: { gte: start, lt: end },
    },
    include: { task: true },
    orderBy: { startTime: 'asc' },
  });
};
