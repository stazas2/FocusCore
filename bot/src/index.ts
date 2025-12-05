import dotenv from 'dotenv';
import express from 'express';
import fetch from 'node-fetch';
import { Bot, Context } from 'grammy';

dotenv.config();

const BOT_TOKEN = process.env.BOT_TOKEN;
const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:4000';
const BOT_SECRET = process.env.BOT_SECRET;
const PORT = Number(process.env.BOT_PORT ?? 5050);

if (!BOT_TOKEN) {
  throw new Error('BOT_TOKEN is not defined');
}

if (!BOT_SECRET) {
  throw new Error('BOT_SECRET is not defined');
}

type TaskSummary = {
  id: string;
  title: string;
  status: string;
  priority: number;
  plannedDay: string | null;
};

const accessTokens = new Map<number, string>();
const lastTaskLists = new Map<number, TaskSummary[]>();

const rememberToken = (telegramId: number, token: string) => {
  accessTokens.set(telegramId, token);
};

const callBackend = async <T>(path: string, body: Record<string, unknown>): Promise<T> => {
  const response = await fetch(`${BACKEND_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-bot-secret': BOT_SECRET,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    const message = (errorBody?.message as string | undefined) ?? response.statusText;
    throw new Error(message);
  }

  return (await response.json()) as T;
};

const bot = new Bot(BOT_TOKEN);

type CommandContext = Context & { match?: string };

const fetchTokenForUser = async (telegramId: number) => {
  const result = await callBackend<{ userId: string; botAccessToken: string }>('/integrations/telegram/resolve', {
    telegramId: telegramId.toString(),
  });
  rememberToken(telegramId, result.botAccessToken);
  return result.botAccessToken;
};

const ensureLinked = async (ctx: CommandContext) => {
  const userId = ctx.from?.id;
  if (!userId) {
    await ctx.reply('Не удалось определить ваш Telegram ID.');
    return null;
  }

  let token = accessTokens.get(userId);
  if (!token) {
    try {
      token = await fetchTokenForUser(userId);
    } catch (error) {
      await ctx.reply(
        'Сначала подключи аккаунт: в вебе сгенерируй код, затем отправь `/start <код>`.',
        { parse_mode: 'MarkdownV2' },
      );
      return null;
    }
  }
  return token;
};

bot.command('start', async (ctx) => {
  const userId = ctx.from?.id;
  const code = ctx.match?.trim();

  if (!userId) {
    await ctx.reply('Не удалось определить ваш Telegram ID.');
    return;
  }

  if (!code) {
    await ctx.reply('Чтобы связать аккаунт, введи `/start <код>` из профиля в вебе.', { parse_mode: 'MarkdownV2' });
    return;
  }

  try {
    const result = await callBackend<{ userId: string; botAccessToken: string }>(
      '/integrations/telegram/confirm',
      {
        linkCode: code,
        telegramId: userId.toString(),
        telegramUsername: ctx.from?.username ?? null,
      },
    );

    rememberToken(userId, result.botAccessToken);
    await ctx.reply('Готово! Теперь можно использовать команды /today и /complete.');
  } catch (error) {
    await ctx.reply(`Не удалось подтвердить код: ${(error as Error).message}`);
  }
});

bot.command('today', async (ctx) => {
  const token = await ensureLinked(ctx);
  if (!token) return;

  try {
    const data = await callBackend<{ tasks: TaskSummary[] }>('/integrations/telegram/commands/today', { botAccessToken: token });

    if (!data.tasks.length) {
      await ctx.reply('На сегодня нет запланированных задач.');
      return;
    }

    if (ctx.from?.id) {
      lastTaskLists.set(ctx.from.id, data.tasks);
    }

    const lines = data.tasks.map((task, index) => {
      const statusEmoji = task.status === 'done' ? '✅' : task.status === 'in_progress' ? '🟡' : '⬜️';
      return `${index + 1}. ${statusEmoji} [${task.priority}] ${task.title}`;
    });

    await ctx.reply(`Задачи на сегодня:\n${lines.join('\n')}`);
  } catch (error) {
    await ctx.reply(`Ошибка при загрузке задач: ${(error as Error).message}`);
  }
});

bot.command('complete', async (ctx) => {
  const token = await ensureLinked(ctx);
  if (!token) return;

  const argument = ctx.match?.trim();
  if (!argument) {
    await ctx.reply('Укажи номер или ID задачи: `/complete 2` либо `/complete <taskId>`.', { parse_mode: 'MarkdownV2' });
    return;
  }

  let taskId = argument;
  const numeric = Number(argument);
  if (!Number.isNaN(numeric) && Number.isInteger(numeric) && numeric > 0) {
    const userId = ctx.from?.id;
    const list = userId ? lastTaskLists.get(userId) : undefined;
    const task = list?.[numeric - 1];
    if (!task) {
      await ctx.reply('Не нашёл задачу по такому номеру. Обнови список через /today.');
      return;
    }
    taskId = task.id;
  }

  try {
    const result = await callBackend<{ status: string; taskId: string }>(
      '/integrations/telegram/commands/complete',
      { botAccessToken: token, taskId },
    );

    if (result.status === 'already_completed') {
      await ctx.reply('Эта задача уже завершена.');
    } else {
      await ctx.reply('Задача завершена, синк с Notion запущен.');
    }
  } catch (error) {
    await ctx.reply(`Не удалось завершить задачу: ${(error as Error).message}`);
  }
});

bot.command('help', async (ctx) => {
  await ctx.reply('Команды:\n/start <код> — привязка\n/today — список задач на сегодня\n/complete <taskId> — отметить задачу выполненной');
});

bot.catch((err) => {
  console.error('[bot] error', err.error);
});

bot.start().then(() => console.log('Telegram bot started'));

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

const formatNotification = (template: string, payload: Record<string, unknown>) => {
  switch (template) {
    case 'task_created':
      return `🆕 Новая задача: ${payload.title}`;
    case 'task_completed':
      return `✅ Задача выполнена: ${payload.title}`;
    case 'task_deleted':
      return `🗑️ Задача удалена: ${payload.title}`;
    default:
      return `🔔 Уведомление: ${payload.title ?? 'обновление'}`;
  }
};

app.post('/notify', async (req, res) => {
  const secret = req.header('x-bot-secret');
  if (secret !== BOT_SECRET) {
    return res.status(401).json({ message: 'Invalid secret' });
  }

  const { telegramId, botAccessToken, template, payload } = req.body as {
    telegramId?: string;
    botAccessToken?: string;
    template?: string;
    payload?: Record<string, unknown>;
  };

  if (!telegramId || !botAccessToken || !template) {
    return res.status(400).json({ message: 'Invalid notification payload' });
  }

  const chatId = Number(telegramId);
  rememberToken(chatId, botAccessToken);
  lastTaskLists.delete(chatId);

  try {
    await bot.api.sendMessage(chatId, formatNotification(template, payload ?? {}));
    res.json({ delivered: true });
  } catch (error) {
    console.error('[bot] failed to deliver notification', error);
    res.status(500).json({ message: 'Failed to deliver' });
  }
});

app.listen(PORT, () => {
  console.log(`Bot HTTP server listening on ${PORT}`);
});
