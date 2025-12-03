import { z } from 'zod';

export const statsDateQuery = z.object({
  date: z.string().date().optional(),
});

export const statsWeekQuery = z.object({
  start: z.string().date().optional(),
});
