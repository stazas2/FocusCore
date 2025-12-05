import { Job } from 'bull';
import fetch from 'node-fetch';
import { jobQueue } from '../modules/queue/jobQueue';
import { JobPayload, TelegramNotificationJob } from '../modules/queue/jobTypes';
import { prisma } from '../lib/prisma';
import { createNotionTask, updateNotionTask, deleteNotionTask, syncNotionTasks } from '../modules/integrations/notion.service';
import { env } from '../config/env';

const notifyTelegram = async (payload: TelegramNotificationJob) => {
  if (!env.TELEGRAM_BOT_URL || !env.TELEGRAM_BOT_SECRET) {
    console.warn('[telegram] BOT url or secret is not configured, skipping notification');
    return;
  }

  const link = await prisma.telegramLink.findUnique({ where: { userId: payload.userId } });
  if (!link || !link.confirmed || !link.telegramId || !link.botAccessToken) {
    return;
  }

  await fetch(`${env.TELEGRAM_BOT_URL}/notify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-bot-secret': env.TELEGRAM_BOT_SECRET,
    },
    body: JSON.stringify({
      telegramId: link.telegramId,
      botAccessToken: link.botAccessToken,
      template: payload.template,
      payload: payload.payload,
      username: link.telegramUsername,
    }),
  });

  await prisma.telegramLink.update({
    where: { id: link.id },
    data: { lastPingAt: new Date() },
  });
};

const processJob = async (payload: JobPayload) => {
  if (payload.type === 'task.sync') {
    const task = await prisma.task.findUnique({ where: { id: payload.taskId } });
    if (!task) return;

    try {
      if (payload.direction === 'push') {
        if (!task.notionPageId) {
          const notionPage = await createNotionTask(task.userId, {
            title: task.title,
            description: task.description,
            status: task.status as any,
            plannedDay: task.plannedDay ?? undefined,
            completedAt: task.completedAt ?? undefined,
          });
          await prisma.task.update({
            where: { id: task.id },
            data: {
              notionPageId: notionPage.id,
              notionSyncedAt: new Date(),
              syncStatus: 'idle',
              lastSyncError: null,
            },
          });
        } else {
          await updateNotionTask(task.userId, task.notionPageId, {
            title: task.title,
            description: task.description,
            status: task.status as any,
            plannedDay: task.plannedDay ?? undefined,
            completedAt: task.completedAt ?? undefined,
          });
          await prisma.task.update({
            where: { id: task.id },
            data: { syncStatus: 'idle', notionSyncedAt: new Date(), lastSyncError: null },
          });
        }
      } else if (payload.direction === 'pull') {
        // placeholder for future Notion -> Postgres sync
      }
    } catch (error) {
      await prisma.task.update({
        where: { id: task.id },
        data: {
          syncStatus: 'failed',
          lastSyncError: error instanceof Error ? error.message : 'Notion sync failed',
        },
      });
      throw error;
    }
  } else if (payload.type === 'task.delete') {
    if (!payload.notionPageId) return;
    try {
      await deleteNotionTask(payload.userId, payload.notionPageId);
    } catch (error) {
      console.error('[task.delete] failed', payload.taskId ?? payload.notionPageId, error);
      throw error;
    }
  } else if (payload.type === 'notification.telegram') {
    try {
      await notifyTelegram(payload);
    } catch (error) {
      console.error('[telegram.notification] failed', payload.userId, error);
      throw error;
    }
  } else if (payload.type === 'notion.pull') {
    try {
      await syncNotionTasks(payload.userId, payload.options);
    } catch (error) {
      console.error('[notion.pull] failed', payload.userId, error);
      throw error;
    }
  }
};

jobQueue.process(async (job: Job<JobPayload>) => processJob(job.data));
