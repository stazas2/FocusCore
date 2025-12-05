export type GoalStatus = 'active' | 'paused' | 'done';
export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type SessionStatus = 'running' | 'completed' | 'aborted';
export type SessionType = 'pomodoro' | 'custom';

export interface User {
  id: string;
  email: string;
  username: string | null;
}

export interface Goal {
  id: string;
  title: string;
  description?: string | null;
  status: GoalStatus;
  createdAt: string;
}

export type SyncStatus = 'idle' | 'pending' | 'failed';

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: number;
  plannedDay?: string | null;
  completedAt?: string | null;
  goalId?: string | null;
  notionPageId?: string | null;
  createdAt: string;
  syncStatus: SyncStatus;
  notionSyncedAt?: string | null;
  lastSyncError?: string | null;
  goal?: Goal | null;
}

export interface Session {
  id: string;
  taskId?: string | null;
  type: SessionType;
  startTime: string;
  endTime?: string | null;
  status: SessionStatus;
  notes?: string | null;
}

export interface DailyStats {
  date: string;
  tasksCompleted: number;
  pomodoroSessions: number;
  totalFocusMinutes: number;
}

export interface WeeklyStatsDay extends DailyStats {}

export interface WeeklyStatsResponse {
  start: string;
  end: string;
  days: WeeklyStatsDay[];
}

export interface IntegrationStatus {
  connected: boolean;
  lastSyncAt: string | null;
  totals: Record<SyncStatus, number>;
}

export interface TelegramStatus {
  connected: boolean;
  telegramUsername: string | null;
  linkCode: string | null;
  linkCodeExpiresAt: string | null;
  lastPingAt: string | null;
}
