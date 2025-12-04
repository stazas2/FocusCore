import { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../services/api';
import type { DailyStats } from '../types';

const inspiration = [
  { title: 'Энергия', description: 'коротко оценивай своё состояние перед стартом' },
  { title: 'Ритуалы', description: 'создай мини-процедуру входа в фокус (чай, плейлист, дыхание)' },
  { title: 'Рефлексия', description: 'в конце дня записывай один инсайт или благодарность' },
];

export const DashboardPage = () => {
  const { accessToken } = useAuth();
  const [stats, setStats] = useState<DailyStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
    fetchStats();
  }, [accessToken]);

  useEffect(() => {
    const handler = () => {
      fetchStats();
    };
    window.addEventListener('focuscore:refresh-stats', handler as EventListener);
    return () => window.removeEventListener('focuscore:refresh-stats', handler as EventListener);
  }, [accessToken]);

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">обзор</p>
          <h2>День в цифрах</h2>
          <p className="muted">видишь прогресс — легче удерживать фокус, не обесценивая маленькие шаги.</p>
        </div>
        <div className="highlight-pill">
          <span>Дата</span>
          <strong>{stats?.date ?? '—'}</strong>
        </div>
      </header>

      {loading && <p className="muted">Собираем статистику…</p>}
      {error && <p className="error">{error}</p>}

      {stats && (
        <div className="stat-grid">
          <article className="stat-card accent">
            <p className="stat-label">Задачи завершено</p>
            <h3>{stats.tasksCompleted}</h3>
            <p className="stat-hint">осталось выделить 3 top-приоритета</p>
          </article>
          <article className="stat-card">
            <p className="stat-label">Помодоро-сессий</p>
            <h3>{stats.pomodoroSessions}</h3>
            <p className="stat-hint">серия ≥ 4 — отличный тонус</p>
          </article>
          <article className="stat-card">
            <p className="stat-label">Фокус (мин)</p>
            <h3>{stats.totalFocusMinutes}</h3>
            <p className="stat-hint">сохраняй зазор для отдыха</p>
          </article>
        </div>
      )}

      <div className="guides-grid">
        {inspiration.map((item) => (
          <article key={item.title} className="guide-card">
            <p className="guide-title">{item.title}</p>
            <p className="guide-description">{item.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
};
