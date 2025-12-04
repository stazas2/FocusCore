import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { authMiddleware } from '../../middlewares/auth';
import { formatISODate, getDayRange, getWeekRange } from '../../utils/dateRange';
import { statsDateQuery, statsWeekQuery } from './stats.schemas';

const calculateFocusMinutes = (sessions: { startTime: Date; endTime: Date | null }[]) => {
  const totalMs = sessions.reduce((sum, session) => {
    if (!session.endTime) return sum;
    return sum + (session.endTime.getTime() - session.startTime.getTime());
  }, 0);

  return Math.round(totalMs / 60000);
};

export const statsRouter = Router();

statsRouter.use(authMiddleware);

statsRouter.get('/daily', async (req, res, next) => {
  try {
    const query = statsDateQuery.parse(req.query);
    const day = query.date ? new Date(`${query.date}T00:00:00.000Z`) : new Date();
    const { start, end } = getDayRange(day);

    const [tasksCompleted, sessions] = await Promise.all([
      prisma.task.count({
        where: {
          userId: req.user!.userId,
          status: 'done',
          OR: [
            { completedAt: { gte: start, lt: end } },
            {
              AND: [{ completedAt: null }, { plannedDay: { gte: start, lt: end } }],
            },
          ],
        },
      }),
      prisma.session.findMany({
        where: {
          userId: req.user!.userId,
          startTime: { gte: start, lt: end },
        },
      }),
    ]);

    const pomodoroSessions = sessions.filter((session) => session.type === 'pomodoro').length;
    const totalFocusMinutes = calculateFocusMinutes(sessions);

    res.json({
      date: formatISODate(start),
      tasksCompleted,
      pomodoroSessions,
      totalFocusMinutes,
    });
  } catch (error) {
    next(error);
  }
});

statsRouter.get('/weekly', async (req, res, next) => {
  try {
    const query = statsWeekQuery.parse(req.query);
    const startDate = query.start ? new Date(`${query.start}T00:00:00.000Z`) : new Date();
    const { start, end } = getWeekRange(startDate);

    const [tasks, sessions] = await Promise.all([
      prisma.task.findMany({
        where: {
          userId: req.user!.userId,
          status: 'done',
          OR: [
            { completedAt: { gte: start, lt: end } },
            {
              AND: [{ completedAt: null }, { plannedDay: { gte: start, lt: end } }],
            },
          ],
        },
        select: { plannedDay: true, completedAt: true },
      }),
      prisma.session.findMany({
        where: {
          userId: req.user!.userId,
          startTime: { gte: start, lt: end },
        },
      }),
    ]);

    const result: Record<string, { tasksCompleted: number; pomodoroSessions: number; totalFocusMinutes: number }> = {};

    for (let i = 0; i < 7; i += 1) {
      const date = new Date(start);
      date.setUTCDate(start.getUTCDate() + i);
      result[formatISODate(date)] = { tasksCompleted: 0, pomodoroSessions: 0, totalFocusMinutes: 0 };
    }

    tasks.forEach((task) => {
      const baseDate = task.completedAt ?? task.plannedDay;
      if (!baseDate) return;
      const key = formatISODate(baseDate);
      if (result[key]) {
        result[key].tasksCompleted += 1;
      }
    });

    const sessionsByDay: Record<string, { startTime: Date; endTime: Date | null; type: string }[]> = {};

    Object.keys(result).forEach((day) => {
      sessionsByDay[day] = [];
    });

    sessions.forEach((session) => {
      const key = formatISODate(session.startTime);
      if (sessionsByDay[key]) {
        sessionsByDay[key].push(session);
      }
    });

    Object.entries(sessionsByDay).forEach(([day, items]) => {
      result[day].pomodoroSessions = items.filter((s) => s.type === 'pomodoro').length;
      result[day].totalFocusMinutes = calculateFocusMinutes(items);
    });

    const ordered = Object.keys(result)
      .sort()
      .map((date) => ({ date, ...result[date] }));

    res.json({ start: formatISODate(start), end: formatISODate(end), days: ordered });
  } catch (error) {
    next(error);
  }
});
