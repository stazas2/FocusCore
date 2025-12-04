import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../services/api';
import type { DailyStats } from '../types';

export const DashboardPage = () => {
  const { accessToken } = useAuth();
  const [stats, setStats] = useState<DailyStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      if (!accessToken) return;
      setLoading(true);
      setError(null);
      try {
        const response = await apiRequest<DailyStats>('/stats/daily', { token: accessToken });
        setStats(response);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Не удалось загрузить статистику');
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [accessToken]);

  return (
    <section>
      <h2>Дашборд</h2>
      {loading && <p>Загрузка...</p>}
      {error && <p className="error">{error}</p>}
      {stats && (
        <div className="stats-grid">
          <article className="card">
            <h3>Дата</h3>
            <p>{stats.date}</p>
          </article>
          <article className="card">
            <h3>Задач завершено</h3>
            <p>{stats.tasksCompleted}</p>
          </article>
          <article className="card">
            <h3>Помодоро-сессий</h3>
            <p>{stats.pomodoroSessions}</p>
          </article>
          <article className="card">
            <h3>Фокус (мин)</h3>
            <p>{stats.totalFocusMinutes}</p>
          </article>
        </div>
      )}
    </section>
  );
};
