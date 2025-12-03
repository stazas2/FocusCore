import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../middlewares/errorHandler';
import { authMiddleware } from '../../middlewares/auth';
import { getDayRange } from '../../utils/dateRange';
import { createTaskSchema, taskIdParamSchema, taskQuerySchema, updateTaskSchema } from './task.schemas';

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

    const task = await prisma.task.create({
      data: {
        title: data.title,
        description: data.description,
        status: data.status,
        priority: data.priority,
        plannedDay: normalizePlannedDay(data.plannedDay) ?? undefined,
        goalId: data.goalId,
        userId: req.user!.userId,
        notionPageId: data.notionPageId,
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

    const updated = await prisma.task.update({
      where: { id: task.id },
      data: {
        ...data,
        plannedDay: data.plannedDay === undefined ? task.plannedDay : normalizePlannedDay(data.plannedDay),
        goalId: data.goalId === undefined ? task.goalId : data.goalId,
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

    await prisma.task.delete({ where: { id: task.id } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

export { normalizePlannedDay };
