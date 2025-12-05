import express from 'express';
import cors from 'cors';
import { authRouter } from './modules/auth/auth.routes';
import { goalRouter } from './modules/goals/goal.routes';
import { taskRouter } from './modules/tasks/task.routes';
import { sessionRouter } from './modules/sessions/session.routes';
import { statsRouter } from './modules/stats/stats.routes';
import { notionRouter } from './modules/integrations/notion.routes';
import { telegramRouter } from './modules/integrations/telegram.routes';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/auth', authRouter);
app.use('/goals', goalRouter);
app.use('/tasks', taskRouter);
app.use('/sessions', sessionRouter);
app.use('/stats', statsRouter);
app.use('/integrations/notion', notionRouter);
app.use('/integrations/telegram', telegramRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export { app };
