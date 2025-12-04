import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { logActivity } from '../../lib/activityLog';
import { ApiError } from '../../middlewares/errorHandler';
import { authMiddleware } from '../../middlewares/auth';
import { getDayRange } from '../../utils/dateRange';
import { createTaskSchema, taskIdParamSchema, taskQuerySchema, updateTaskSchema } from './task.schemas';
import {
  createNotionTask,
  deleteNotionTask,
  syncNotionTasks,
  updateNotionTask,
  type TaskStatus,
} from '../integrations/notion.service';

const normalizePlannedDay = (value?: string | null) => {
  if (!value) return null;
  return new Date(`${value}T00:00:00.000Z`);
};

export const taskRouter = Router();

taskRouter.use(authMiddleware);

taskRouter.post('/', async (req, res, next) => {
  try {
    const data = createTaskSchema.parse(req.body);

    if (data.goalId) {
      const goal = await prisma.goal.findFirst({ where: { id: data.goalId, userId: req.user!.userId } });
      if (!goal) {
        throw new ApiError(404, 'Goal not found for this user');
      }
    }

    const plannedDay = normalizePlannedDay(data.plannedDay);
    const completedAt = data.status === 'done' ? new Date() : null;

    const baseTask = await prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        status: data.status,
        priority: data.priority,
        plannedDay,
        completedAt,
        goalId: data.goalId,
        userId: req.user!.userId,
        syncStatus: 'pending',
        lastSyncError: null,
      },
    });

    await logActivity(req.user!.userId, 'task', baseTask.id, 'created', {
      status: data.status,
      plannedDay: plannedDay?.toISOString() ?? null,
    });

    try {
      const notionPage = await createNotionTask(req.user!.userId, {
        title: data.title,
        description: data.description ?? null,
        status: data.status,
        plannedDay,
        completedAt,
      });

      const syncedTask = await prisma.task.update({
        where: { id: baseTask.id },
        data: {
          notionPageId: notionPage.id,
          notionSyncedAt: new Date(),
          syncStatus: 'idle',
          lastSyncError: null,
        },
        include: { goal: true },
      });

      res.status(201).json(syncedTask);
    } catch (error) {
      const failedTask = await prisma.task.update({
        where: { id: baseTask.id },
        data: {
          syncStatus: 'failed',
          lastSyncError: error instanceof Error ? error.message : 'Notion sync failed',
        },
        include: { goal: true },
      });
      await logActivity(req.user!.userId, 'task', baseTask.id, 'sync_failed', {
        reason: failedTask.lastSyncError,
      });
      res.status(201).json(failedTask);
    }
  } catch (error) {
    next(error);
  }
});

taskRouter.get('/', async (req, res, next) => {
  try {
    await syncNotionTasks(req.user!.userId);
    const query = taskQuerySchema.parse(req.query);
    const where: Prisma.TaskWhereInput = { userId: req.user!.userId };

    if (query.goalId) {
      where.goalId = query.goalId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.date) {
      const { start, end } = getDayRange(new Date(`${query.date}T00:00:00.000Z`));
      where.plannedDay = { gte: start, lt: end };
    }

    const tasks = await prisma.task.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { goal: true },
    });

    res.json(tasks);
  } catch (error) {
    next(error);
  }
});

taskRouter.patch('/:id', async (req, res, next) => {
  try {
    const params = taskIdParamSchema.parse(req.params);
    const data = updateTaskSchema.parse(req.body);

    const task = await prisma.task.findFirst({ where: { id: params.id, userId: req.user!.userId } });
    if (!task) {
      throw new ApiError(404, 'Task not found');
    }

    if (data.goalId) {
      const goal = await prisma.goal.findFirst({ where: { id: data.goalId, userId: req.user!.userId } });
      if (!goal) {
        throw new ApiError(404, 'Goal not found for this user');
      }
    }

    const nextPlannedDay = data.plannedDay === undefined ? task.plannedDay : normalizePlannedDay(data.plannedDay);
    const nextStatus = (data.status ?? task.status) as TaskStatus;
    const statusToDone = task.status !== 'done' && nextStatus === 'done';
    const statusFromDone = task.status === 'done' && nextStatus !== 'done';
    const nextCompletedAt = statusToDone ? new Date() : statusFromDone ? null : task.completedAt;

    const updatedTask = await prisma.task.update({
      where: { id: task.id },
      data: {
        title: data.title ?? task.title,
        description: data.description ?? task.description,
        status: nextStatus,
        priority: data.priority ?? task.priority,
        plannedDay: nextPlannedDay,
        completedAt: nextCompletedAt,
        goalId: data.goalId === undefined ? task.goalId : data.goalId,
        syncStatus: 'pending',
        syncVersion: { increment: 1 },
        lastSyncError: null,
      },
    });

    await logActivity(req.user!.userId, 'task', task.id, 'updated', {
      status: nextStatus,
    });

    try {
      if (updatedTask.notionPageId) {
        await updateNotionTask(req.user!.userId, updatedTask.notionPageId, {
          title: updatedTask.title,
          description: updatedTask.description,
          status: nextStatus,
          plannedDay: nextPlannedDay ?? null,
          completedAt: nextCompletedAt ?? undefined,
        });
      }
      const finalTask = await prisma.task.update({
        where: { id: task.id },
        data: {
          syncStatus: 'idle',
          notionSyncedAt: new Date(),
          lastSyncError: null,
        },
        include: { goal: true },
      });
      res.json(finalTask);
    } catch (error) {
      const failedTask = await prisma.task.update({
        where: { id: task.id },
        data: {
          syncStatus: 'failed',
          lastSyncError: error instanceof Error ? error.message : 'Notion sync failed',
        },
        include: { goal: true },
      });
      await logActivity(req.user!.userId, 'task', task.id, 'sync_failed', { reason: failedTask.lastSyncError });
      res.json(failedTask);
    }
  } catch (error) {
    next(error);
  }
});

taskRouter.delete('/:id', async (req, res, next) => {
  try {
    const params = taskIdParamSchema.parse(req.params);
    const task = await prisma.task.findFirst({ where: { id: params.id, userId: req.user!.userId } });
    if (!task) {
      throw new ApiError(404, 'Task not found');
    }

    await prisma.task.update({
      where: { id: task.id },
      data: { syncStatus: 'pending', lastSyncError: null },
    });

    try {
      if (task.notionPageId) {
        await deleteNotionTask(req.user!.userId, task.notionPageId);
      }
      await prisma.task.delete({ where: { id: task.id } });
      await logActivity(req.user!.userId, 'task', task.id, 'deleted');
      res.status(204).send();
    } catch (error) {
      await prisma.task.update({
        where: { id: task.id },
        data: { syncStatus: 'failed', lastSyncError: error instanceof Error ? error.message : 'Notion sync failed' },
      });
      next(new ApiError(502, 'Failed to remove task from Notion'));
    }
  } catch (error) {
    next(error);
  }
});

export { normalizePlannedDay };
