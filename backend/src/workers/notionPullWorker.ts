import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { enqueueNotionPullJob } from '../modules/integrations/notionSyncQueue';

const interval = env.NOTION_PULL_INTERVAL_MS;

const runSync = async () => {
  const integrations = await prisma.notionIntegration.findMany({ select: { userId: true } });
  for (const integration of integrations) {
    try {
      await enqueueNotionPullJob(integration.userId);
      console.log(`[pull-sync] queued notion pull for user=${integration.userId}`);
    } catch (error) {
      console.error('[pull-sync] failed to queue', integration.userId, error);
    }
  }
};

runSync();
setInterval(runSync, interval);
