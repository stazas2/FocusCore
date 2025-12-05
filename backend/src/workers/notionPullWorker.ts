import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { syncNotionTasks } from '../modules/integrations/notion.service';

const interval = env.NOTION_PULL_INTERVAL_MS;

const runSync = async () => {
  const integrations = await prisma.notionIntegration.findMany({ select: { userId: true } });
  for (const integration of integrations) {
    try {
      const result = await syncNotionTasks(integration.userId);
      console.log(`[pull-sync] user=${integration.userId} created=${result.created} updated=${result.updated}`);
    } catch (error) {
      console.error('[pull-sync] failed', integration.userId, error);
    }
  }
};

runSync();
setInterval(runSync, interval);
