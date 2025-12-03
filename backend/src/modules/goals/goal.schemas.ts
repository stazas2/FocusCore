import { z } from 'zod';

export const createGoalSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  status: z.enum(['active', 'paused', 'done']).default('active'),
});

export const updateGoalSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  status: z.enum(['active', 'paused', 'done']).optional(),
});

export const goalIdParamSchema = z.object({
  id: z.string().cuid(),
});
