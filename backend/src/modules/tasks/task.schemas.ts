import { z } from 'zod';

export const createTaskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  status: z.enum(['todo', 'in_progress', 'done']).default('todo'),
  priority: z.number().int().min(1).max(5),
  plannedDay: z.string().date().optional(),
  goalId: z.string().cuid().optional(),
  notionPageId: z.string().optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
  priority: z.number().int().min(1).max(5).optional(),
  plannedDay: z.string().date().nullable().optional(),
  goalId: z.string().cuid().nullable().optional(),
  notionPageId: z.string().optional(),
});

export const taskQuerySchema = z.object({
  goalId: z.string().cuid().optional(),
  status: z.enum(['todo', 'in_progress', 'done']).optional(),
  date: z.string().date().optional(),
});

export const taskIdParamSchema = z.object({
  id: z.string().cuid(),
});
