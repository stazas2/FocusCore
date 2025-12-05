import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth';
import { botSecretMiddleware } from '../../middlewares/botSecret';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../middlewares/errorHandler';
import { getDayRange } from '../../utils/dateRange';
import { logActivity } from '../../lib/activityLog';
import { enqueueTaskSync } from '../queue/jobProducer';
import {
  confirmTelegramLink,
  getTelegramStatus,
  requestTelegramLinkCode,
  unlinkTelegram,
  resolveBotToken,
} from './telegram.service';
import {
  telegramCompleteCommandSchema,
  telegramConfirmSchema,
  telegramTodayCommandSchema,
  telegramResolveSchema,
} from './telegram.schemas';

export const telegramRouter = Router();

const resolveLinkByToken = async (botAccessToken: string) => {
  const link = await prisma.telegramLink.findFirst({ where: { botAccessToken, confirmed: true } });
  if (!link) {
    throw new ApiError(404, 'Bot token not found');
  }
  return link;
};

telegramRouter.post('/link', authMiddleware, async (req, res, next) => {
  try {
    const result = await requestTelegramLinkCode(req.user!.userId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

telegramRouter.get('/status', authMiddleware, async (req, res, next) => {
  try {
    const status = await getTelegramStatus(req.user!.userId);
    res.json(status);
  } catch (error) {
    next(error);
  }
});

telegramRouter.post('/unlink', authMiddleware, async (req, res, next) => {
  try {
    await unlinkTelegram(req.user!.userId);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

telegramRouter.post('/confirm', botSecretMiddleware, async (req, res, next) => {
  try {
    const data = telegramConfirmSchema.parse(req.body);
    const result = await confirmTelegramLink(data);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

telegramRouter.post('/resolve', botSecretMiddleware, async (req, res, next) => {
  try {
    const data = telegramResolveSchema.parse(req.body);
    const result = await resolveBotToken(data.telegramId);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

telegramRouter.post('/commands/today', botSecretMiddleware, async (req, res, next) => {
  try {
    const data = telegramTodayCommandSchema.parse(req.body);
    const link = await resolveLinkByToken(data.botAccessToken);
    const targetDate = data.date ? new Date(`${data.date}T00:00:00.000Z`) : new Date();
    const { start, end } = getDayRange(targetDate);

    const tasks = await prisma.task.findMany({
      where: {
        userId: link.userId,
        plannedDay: {
          gte: start,
          lt: end,
        },
      },
      orderBy: [{ status: 'asc' }, { priority: 'desc' }],
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        plannedDay: true,
      },
    });

    res.json({ tasks });
  } catch (error) {
    next(error);
  }
});

telegramRouter.post('/commands/complete', botSecretMiddleware, async (req, res, next) => {
  try {
    const data = telegramCompleteCommandSchema.parse(req.body);
    const link = await resolveLinkByToken(data.botAccessToken);

    const task = await prisma.task.findFirst({
      where: { id: data.taskId, userId: link.userId },
    });

    if (!task) {
      throw new ApiError(404, 'Task not found');
    }

    if (task.status === 'done') {
      return res.json({ status: 'already_completed', taskId: task.id });
    }

    const updated = await prisma.task.update({
      where: { id: task.id },
      data: {
        status: 'done',
        completedAt: new Date(),
        syncStatus: 'pending',
        syncVersion: { increment: 1 },
        lastSyncError: null,
      },
    });

    await logActivity(link.userId, 'task', task.id, 'updated', { status: 'done', source: 'telegram' });
    await enqueueTaskSync(task.id, 'push');

    res.json({ status: 'completed', taskId: updated.id });
  } catch (error) {
    next(error);
  }
});
