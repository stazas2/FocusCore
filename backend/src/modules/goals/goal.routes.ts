import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../middlewares/errorHandler';
import { authMiddleware } from '../../middlewares/auth';
import { createGoalSchema, goalIdParamSchema, updateGoalSchema } from './goal.schemas';

export const goalRouter = Router();

goalRouter.use(authMiddleware);

goalRouter.post('/', async (req, res, next) => {
  try {
    const body = createGoalSchema.parse(req.body);
    const goal = await prisma.goal.create({
      data: {
        title: body.title,
        description: body.description,
        status: body.status,
        userId: req.user!.userId,
      },
    });
    res.status(201).json(goal);
  } catch (error) {
    next(error);
  }
});

goalRouter.get('/', async (req, res, next) => {
  try {
    const goals = await prisma.goal.findMany({
      where: { userId: req.user!.userId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(goals);
  } catch (error) {
    next(error);
  }
});

goalRouter.patch('/:id', async (req, res, next) => {
  try {
    const params = goalIdParamSchema.parse(req.params);
    const data = updateGoalSchema.parse(req.body);

    const goal = await prisma.goal.findFirst({
      where: { id: params.id, userId: req.user!.userId },
    });

    if (!goal) {
      throw new ApiError(404, 'Goal not found');
    }

    const updated = await prisma.goal.update({
      where: { id: goal.id },
      data,
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

goalRouter.delete('/:id', async (req, res, next) => {
  try {
    const params = goalIdParamSchema.parse(req.params);

    const goal = await prisma.goal.findFirst({
      where: { id: params.id, userId: req.user!.userId },
    });

    if (!goal) {
      throw new ApiError(404, 'Goal not found');
    }

    await prisma.goal.delete({ where: { id: goal.id } });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});
