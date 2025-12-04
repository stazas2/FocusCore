import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth';
import { ApiError } from '../../middlewares/errorHandler';
import {
  dateQuerySchema,
  finishSessionSchema,
  sessionIdParamSchema,
  startSessionSchema,
  weeklyQuerySchema,
} from './session.schemas';
import { dailySessions, finishSession, startSession, weeklySessions } from './session.service';

export const sessionRouter = Router();

sessionRouter.use(authMiddleware);

sessionRouter.post('/start', async (req, res, next) => {
  try {
    const data = startSessionSchema.parse(req.body);
    const session = await startSession(req.user!.userId, data.taskId, data.type);
    res.status(201).json(session);
  } catch (error) {
    if (error instanceof ApiError) return next(error);
    next(new ApiError(400, error instanceof Error ? error.message : 'Unable to start session'));
  }
});

sessionRouter.post('/:id/finish', async (req, res, next) => {
  try {
    const params = sessionIdParamSchema.parse(req.params);
    const body = finishSessionSchema.parse(req.body);
    const session = await finishSession(req.user!.userId, params.id, body.status, body.notes);
    res.json(session);
  } catch (error) {
    if (error instanceof ApiError) return next(error);
    next(new ApiError(400, error instanceof Error ? error.message : 'Unable to finish session'));
  }
});

sessionRouter.get('/daily', async (req, res, next) => {
  try {
    const query = dateQuerySchema.parse(req.query);
    const day = query.date ? new Date(`${query.date}T00:00:00.000Z`) : new Date();
    const sessions = await dailySessions(req.user!.userId, day);
    res.json(sessions);
  } catch (error) {
    next(error);
  }
});

sessionRouter.get('/weekly', async (req, res, next) => {
  try {
    const query = weeklyQuerySchema.parse(req.query);
    const startDate = query.start ? new Date(`${query.start}T00:00:00.000Z`) : new Date();
    const sessions = await weeklySessions(req.user!.userId, startDate);
    res.json(sessions);
  } catch (error) {
    next(error);
  }
});
