import Queue from 'bull';
import { env } from '../../config/env';
import { JobPayload } from './jobTypes';

const redisUrl = env.REDIS_URL || 'redis://127.0.0.1:6379';

export const jobQueue = new Queue<JobPayload>('focuscore-jobs', redisUrl);
