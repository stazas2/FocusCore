import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../middlewares/errorHandler';
import { authMiddleware } from '../../middlewares/auth';
import { getDayRange, getWeekRange } from '../../utils/dateRange';
import {
  dateQuerySchema,
  finishSessionSchema,
  sessionIdParamSchema,
  startSessionSchema,
  weeklyQuerySchema,
} from './session.schemas';

export const sessionRouter = Router();

sessionRouter.use(authMiddleware);

sessionRouter.post('/start', async (req, res, next) => {
  try {
    const data = startSessionSchema.parse(req.body);

    const runningSession = await prisma.session.findFirst({
      where: { userId: req.user!.userId, status: 'running' },
    });

    if (runningSession) {
      throw new ApiError(400, 'Another session is already running');
    }

    if (data.taskId) {
      const task = await prisma.task.findFirst({ where: { id: data.taskId, userId: req.user!.userId } });
      if (!task) {
        throw new ApiError(404, 'Task not found for this user');
      }
    }

    const session = await prisma.session.create({
      data: {
        userId: req.user!.userId,
        taskId: data.taskId,
        type: data.type,
        startTime: new Date(),
        status: 'running',
      },
      include: { task: true },
    });

    res.status(201).json(session);
  } catch (error) {
    next(error);
  }
});

sessionRouter.post('/:id/finish', async (req, res, next) => {
  try {
    const params = sessionIdParamSchema.parse(req.params);
    const body = finishSessionSchema.parse(req.body);

    const session = await prisma.session.findFirst({ where: { id: params.id, userId: req.user!.userId } });

    if (!session) {
      throw new ApiError(404, 'Session not found');
    }

    if (session.status !== 'running') {
      throw new ApiError(400, 'Session already finished');
    }

    const updated = await prisma.session.update({
      where: { id: session.id },
      data: {
        status: body.status,
        notes: body.notes,
        endTime: new Date(),
      },
      include: { task: true },
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

sessionRouter.get('/daily', async (req, res, next) => {
  try {
    const query = dateQuerySchema.parse(req.query);
    const day = query.date ? new Date(`${query.date}T00:00:00.000Z`) : new Date();
    const { start, end } = getDayRange(day);

    const sessions = await prisma.session.findMany({
      where: {
        userId: req.user!.userId,
        startTime: { gte: start, lt: end },
      },
      orderBy: { startTime: 'asc' },
      include: { task: true },
    });

    res.json(sessions);
  } catch (error) {
    next(error);
  }
});

sessionRouter.get('/weekly', async (req, res, next) => {
  try {
    const query = weeklyQuerySchema.parse(req.query);
    const startDate = query.start ? new Date(`${query.start}T00:00:00.000Z`) : new Date();
    const { start, end } = getWeekRange(startDate);

    const sessions = await prisma.session.findMany({
      where: {
        userId: req.user!.userId,
        startTime: { gte: start, lt: end },
      },
      orderBy: { startTime: 'asc' },
      include: { task: true },
    });

    res.json(sessions);
  } catch (error) {
    next(error);
  }
});
