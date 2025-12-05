import { z } from 'zod';

export const telegramConfirmSchema = z.object({
  linkCode: z.string().min(4),
  telegramId: z.string().min(1),
  telegramUsername: z.string().optional(),
});

export const telegramTodayCommandSchema = z.object({
  botAccessToken: z.string().min(1),
  date: z.string().optional(),
});

export const telegramCompleteCommandSchema = z.object({
  botAccessToken: z.string().min(1),
  taskId: z.string().min(1),
});

export const telegramResolveSchema = z.object({
  telegramId: z.string().min(1),
});
