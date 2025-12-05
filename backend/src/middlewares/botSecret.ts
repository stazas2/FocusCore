import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { ApiError } from './errorHandler';

export const botSecretMiddleware = (req: Request, _res: Response, next: NextFunction) => {
  if (!env.TELEGRAM_BOT_SECRET) {
    return next(new ApiError(500, 'TELEGRAM_BOT_SECRET is not configured'));
  }

  const secret = req.header('x-bot-secret');
  if (!secret || secret !== env.TELEGRAM_BOT_SECRET) {
    return next(new ApiError(401, 'Invalid bot secret'));
  }

  next();
};
