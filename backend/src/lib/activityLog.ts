import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export type ActivityMetadata = Prisma.InputJsonValue;

export const logActivity = async (
  userId: string,
  entityType: string,
  entityId: string,
  action: string,
  metadata?: ActivityMetadata,
) => {
  try {
    await prisma.activityLog.create({
      data: {
        userId,
        entityType,
        entityId,
        action,
        metadata: metadata ?? Prisma.JsonNull,
      },
    });
  } catch (error) {
    // лог не критичен, поэтому просто выводим предупреждение
    console.warn('Activity log failed', error);
  }
};
