import crypto from 'crypto';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  requestTelegramLinkCode,
  confirmTelegramLink,
  notifyTelegramTaskEvent,
} from '../telegram.service';
import { prisma } from '../../../lib/prisma';
import { enqueueTelegramNotification } from '../../queue/jobProducer';

vi.mock('../../../lib/prisma', () => ({
  prisma: {
    telegramLink: {
      upsert: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

vi.mock('../../queue/jobProducer', () => ({
  enqueueTelegramNotification: vi.fn(),
}));

type TelegramLinkMock = {
  upsert: ReturnType<typeof vi.fn>;
  findFirst: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  deleteMany: ReturnType<typeof vi.fn>;
  findUnique: ReturnType<typeof vi.fn>;
};

const telegramLinkMock = prisma.telegramLink as unknown as TelegramLinkMock;

describe('telegram.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('generates link code and persists it via upsert', async () => {
    const expiresAt = new Date('2025-01-01T00:00:00.000Z');
    telegramLinkMock.upsert.mockResolvedValue({
      id: 'link-1',
      userId: 'user-1',
      botAccessToken: 'bot-token',
      linkCode: 'DEADBEEF',
      linkCodeExpiresAt: expiresAt,
      confirmed: false,
      createdAt: new Date(),
      telegramUsername: null,
      telegramId: null,
      lastPingAt: null,
    });

    vi.spyOn(crypto, 'randomBytes').mockImplementation((size: number) => {
      if (size === 4) {
        return Buffer.from('01020304', 'hex');
      }
      return Buffer.alloc(size, 1);
    });

    const result = await requestTelegramLinkCode('user-1');
    expect(result).toEqual({ code: 'DEADBEEF', expiresAt });
    expect(telegramLinkMock.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1' },
        update: expect.objectContaining({
          linkCode: expect.any(String),
          botAccessToken: expect.any(String),
        }),
      }),
    );
  });

  it('confirms telegram link and returns bot token', async () => {
    const future = new Date(Date.now() + 60_000);
    telegramLinkMock.findFirst.mockResolvedValue({
      id: 'link-1',
      userId: 'user-1',
      botAccessToken: 'bot-token',
      linkCodeExpiresAt: future,
    });
    telegramLinkMock.update.mockResolvedValue({
      id: 'link-1',
      userId: 'user-1',
      botAccessToken: 'bot-token',
    });

    const result = await confirmTelegramLink({
      linkCode: 'ABCD',
      telegramId: '123',
      telegramUsername: 'focus_user',
    });

    expect(telegramLinkMock.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'link-1' },
        data: expect.objectContaining({
          telegramId: '123',
          telegramUsername: 'focus_user',
          confirmed: true,
          linkCode: null,
          linkCodeExpiresAt: null,
        }),
      }),
    );
    expect(result).toEqual({ userId: 'user-1', botAccessToken: 'bot-token' });
  });

  it('enqueues telegram notification only for confirmed links', async () => {
    telegramLinkMock.findUnique.mockResolvedValueOnce(null);

    await notifyTelegramTaskEvent('user-1', 'task_created', {
      id: 'task-1',
      title: 'Focus',
      status: 'todo',
      plannedDay: null,
    });
    expect(enqueueTelegramNotification).not.toHaveBeenCalled();

    telegramLinkMock.findUnique.mockResolvedValueOnce({
      confirmed: true,
      telegramId: '123',
    });

    await notifyTelegramTaskEvent('user-1', 'task_completed', {
      id: 'task-1',
      title: 'Focus',
      status: 'done',
      plannedDay: null,
    });
    expect(enqueueTelegramNotification).toHaveBeenCalledWith(
      'user-1',
      'task_completed',
      expect.objectContaining({ taskId: 'task-1' }),
    );
  });
});
