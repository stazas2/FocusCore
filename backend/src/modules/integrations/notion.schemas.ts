import { z } from 'zod';

export const notionConnectSchema = z.object({
  notionToken: z.string().min(1),
  databaseId: z.string().min(1),
});

export const notionSyncSchema = z.object({
  pageSize: z.number().int().min(1).max(100).optional(),
  mode: z.enum(['push', 'pull']).optional(),
});
