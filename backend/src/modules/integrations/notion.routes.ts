import { Router } from 'express';
import { authMiddleware } from '../../middlewares/auth';
import { ApiError } from '../../middlewares/errorHandler';
import { connectNotion, syncNotionTasks } from './notion.service';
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
    const { pageSize } = notionSyncSchema.parse(req.body ?? {});
    const result = await syncNotionTasks(req.user!.userId, pageSize);
    res.json(result);
  } catch (error) {
    if (error instanceof ApiError) {
      return next(error);
    }
    next(error);
  }
});
