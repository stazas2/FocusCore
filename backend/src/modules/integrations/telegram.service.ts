import crypto from 'crypto';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../middlewares/errorHandler';
import { enqueueTelegramNotification } from '../queue/jobProducer';
import type { TelegramNotificationTemplate } from '../queue/jobTypes';

const LINK_CODE_TTL_MS = 10 * 60 * 1000;

const generateCode = () => crypto.randomBytes(4).toString('hex').toUpperCase();
const generateToken = () => crypto.randomBytes(24).toString('hex');

export const requestTelegramLinkCode = async (userId: string) => {
  const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS);
  const linkCode = generateCode();
  const botAccessToken = generateToken();

  const link = await prisma.telegramLink.upsert({
    where: { userId },
    update: {
      linkCode,
      linkCodeExpiresAt: expiresAt,
      confirmed: false,
      telegramId: null,
      telegramUsername: null,
      botAccessToken,
    },
    create: {
      userId,
      linkCode,
      linkCodeExpiresAt: expiresAt,
      botAccessToken,
    },
  });

  return {
    code: link.linkCode!,
    expiresAt: link.linkCodeExpiresAt!,
  };
};

export const getTelegramStatus = async (userId: string) => {
  const link = await prisma.telegramLink.findUnique({ where: { userId } });
  return {
    connected: Boolean(link?.confirmed && link.telegramId),
    telegramUsername: link?.telegramUsername ?? null,
    linkCode: link?.linkCode ?? null,
    linkCodeExpiresAt: link?.linkCodeExpiresAt ?? null,
    lastPingAt: link?.lastPingAt ?? null,
  };
};

export const unlinkTelegram = async (userId: string) => {
  await prisma.telegramLink.deleteMany({ where: { userId } });
};

type ConfirmInput = {
  linkCode: string;
  telegramId: string;
  telegramUsername?: string | null;
};

export const confirmTelegramLink = async ({ linkCode, telegramId, telegramUsername }: ConfirmInput) => {
  const link = await prisma.telegramLink.findFirst({ where: { linkCode } });

  if (!link || !link.linkCodeExpiresAt) {
    throw new ApiError(404, 'Link code not found');
  }

  if (link.linkCodeExpiresAt.getTime() < Date.now()) {
    throw new ApiError(400, 'Link code expired');
  }

  const updated = await prisma.telegramLink.update({
    where: { id: link.id },
    data: {
      telegramId,
      telegramUsername: telegramUsername ?? null,
      confirmed: true,
      linkCode: null,
      linkCodeExpiresAt: null,
      lastPingAt: new Date(),
    },
  });

  if (!updated.botAccessToken) {
    throw new ApiError(500, 'Bot access token missing for this link');
  }

  return {
    userId: updated.userId,
    botAccessToken: updated.botAccessToken,
  };
};

export const resolveBotToken = async (telegramId: string) => {
  const link = await prisma.telegramLink.findFirst({
    where: { telegramId },
  });

  if (!link || !link.confirmed || !link.botAccessToken) {
    throw new ApiError(404, 'Telegram account is not linked');
  }

  return { userId: link.userId, botAccessToken: link.botAccessToken };
};

type TaskLike = {
  id: string;
  title: string;
  status: string;
  plannedDay: Date | null;
};

export const notifyTelegramTaskEvent = async (
  userId: string,
  template: TelegramNotificationTemplate,
  task: TaskLike,
) => {
  const link = await prisma.telegramLink.findUnique({
    where: { userId },
    select: { confirmed: true, telegramId: true },
  });

  if (!link || !link.confirmed || !link.telegramId) {
    return;
  }

  await enqueueTelegramNotification(userId, template, {
    taskId: task.id,
    title: task.title,
    status: task.status,
    plannedDay: task.plannedDay ? task.plannedDay.toISOString() : null,
  });
};
