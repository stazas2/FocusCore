import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { prisma } from '../../lib/prisma';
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
    const notionPage = await createNotionTask(req.user!.userId, {
      title: data.title,
      description: data.description ?? null,
      status: data.status,
      plannedDay,
    });

    const isDone = data.status === 'done';

    const task = await prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        status: data.status,
        priority: data.priority,
        plannedDay,
        completedAt: isDone ? new Date() : null,
        goalId: data.goalId,
        userId: req.user!.userId,
        notionPageId: notionPage.id,
        notionSyncedAt: new Date(),
      },
      include: { goal: true },
    });

    res.status(201).json(task);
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

    if (!task.notionPageId) {
      throw new ApiError(400, 'Task is not linked to Notion');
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

    await updateNotionTask(req.user!.userId, task.notionPageId, {
      title: data.title ?? task.title,
      description: data.description ?? task.description,
      status: nextStatus,
      plannedDay: nextPlannedDay ?? null,
    });

    const updated = await prisma.task.update({
      where: { id: task.id },
      data: {
        title: data.title ?? task.title,
        description: data.description ?? task.description,
        status: nextStatus,
        priority: data.priority ?? task.priority,
        plannedDay: nextPlannedDay,
        completedAt: nextCompletedAt,
        goalId: data.goalId === undefined ? task.goalId : data.goalId,
        notionSyncedAt: new Date(),
      },
      include: { goal: true },
    });

    res.json(updated);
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

    if (!task.notionPageId) {
      throw new ApiError(400, 'Task is not linked to Notion');
    }

    await deleteNotionTask(req.user!.userId, task.notionPageId);
    await prisma.task.delete({ where: { id: task.id } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export { normalizePlannedDay };
