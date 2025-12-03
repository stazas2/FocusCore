import { z } from 'zod';

export const startSessionSchema = z.object({
  taskId: z.string().cuid().optional(),
  type: z.enum(['pomodoro', 'custom']),
});

export const finishSessionSchema = z.object({
  status: z.enum(['completed', 'aborted']),
  notes: z.string().optional(),
});

export const dateQuerySchema = z.object({
  date: z.string().date().optional(),
});

export const weeklyQuerySchema = z.object({
  start: z.string().date().optional(),
});

export const sessionIdParamSchema = z.object({
  id: z.string().cuid(),
});
