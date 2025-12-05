import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth';
import { ApiError } from '../../middlewares/errorHandler';
import { prisma } from '../../lib/prisma';
import { connectNotion, syncNotionTasks } from './notion.service';
import { enqueueFullNotionSync } from './notionSyncQueue';
import { notionConnectSchema, notionSyncSchema } from './notion.schemas';

export const notionRouter = Router();

notionRouter.use(authMiddleware);

notionRouter.post('/connect', async (req, res, next) => {
  try {
    const data = notionConnectSchema.parse(req.body);
    await connectNotion(req.user!.userId, data.notionToken, data.databaseId);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

notionRouter.post('/sync', async (req, res, next) => {
  try {
    const { pageSize, mode } = notionSyncSchema.parse(req.body ?? {});

    if (mode === 'push') {
      await enqueueFullNotionSync(req.user!.userId);
      return res.json({ status: 'queued' });
    }

    const result = await syncNotionTasks(req.user!.userId, pageSize);
    res.json(result);
  } catch (error) {
    if (error instanceof ApiError) {
      return next(error);
    }
    next(error);
  }
});

notionRouter.get('/status', async (req, res, next) => {
  try {
    const integration = await prisma.notionIntegration.findUnique({ where: { userId: req.user!.userId } });
    const totals = await prisma.task.groupBy({
      by: ['syncStatus'],
      where: { userId: req.user!.userId },
      _count: true,
    });

    res.json({
      connected: Boolean(integration),
      lastSyncAt: integration?.lastSyncAt ?? null,
      totals: totals.reduce<Record<string, number>>((acc, item) => {
        acc[item.syncStatus] = item._count;
        return acc;
      }, {}),
    });
  } catch (error) {
    next(error);
  }
});
