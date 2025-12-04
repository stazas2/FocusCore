import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../services/api';
import type { Session } from '../types';

const sessionTypeLabels = {
  pomodoro: 'Помодоро 25/5',
  custom: 'Своя длительность',
};

export const PomodoroPage = () => {
  const { accessToken } = useAuth();
  const [taskId, setTaskId] = useState('');
  const [type, setType] = useState<'pomodoro' | 'custom'>('pomodoro');
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadSessions = async () => {
    if (!accessToken) return;
    try {
      const data = await apiRequest<Session[]>('/sessions/daily', { token: accessToken });
      setSessions(data);
      setActiveSession(data.find((session) => session.status === 'running') ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить сессии');
    }
  };

  useEffect(() => {
    loadSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const handleStart = async (event: FormEvent) => {
    event.preventDefault();
    if (!accessToken) return;
    try {
      const session = await apiRequest<Session>('/sessions/start', {
        method: 'POST',
        token: accessToken,
        body: { taskId: taskId || undefined, type },
      });
      setActiveSession(session);
      setTaskId('');
      await loadSessions();
      window.dispatchEvent(new Event('focuscore:refresh-stats'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось начать сессию');
    }
  };

  const handleFinish = async (status: 'completed' | 'aborted') => {
    if (!accessToken || !activeSession) return;
    try {
      await apiRequest<Session>(`/sessions/${activeSession.id}/finish`, {
        method: 'POST',
        token: accessToken,
        body: { status, notes: notes || undefined },
      });
      setNotes('');
      setActiveSession(null);
      await loadSessions();
      window.dispatchEvent(new Event('focuscore:refresh-stats'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось завершить сессию');
    }
  };

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">ритм</p>
          <h2>Помодоро-сессии</h2>
          <p className="muted">фиксируем каждый запуск и связываем его с задачами, чтобы лента прогресса жила сама.</p>
        </div>
        <div className="highlight-pill">
          <span>За день</span>
          <strong>{sessions.length}</strong>
        </div>
      </header>

      {error && <p className="error">{error}</p>}

      <div className="pomodoro-grid">
        <form className="pomodoro-panel" onSubmit={handleStart}>
          <p className="panel-title">Старт новой сессии</p>
          <label className="input-group">
            <span>ID задачи (необязательно)</span>
            <input value={taskId} onChange={(e) => setTaskId(e.target.value)} placeholder="cuid задачи или оставь пустым" />
          </label>
          <label className="input-group">
            <span>Тип</span>
            <select value={type} onChange={(e) => setType(e.target.value as 'pomodoro' | 'custom')}>
              <option value="pomodoro">Помодоро</option>
              <option value="custom">Своя</option>
            </select>
          </label>
          <button type="submit" className="primary-button" disabled={Boolean(activeSession)}>
            {activeSession ? 'Сессия активна' : 'Начать'}
          </button>
        </form>

        {activeSession && (
          <div className="pomodoro-panel active">
            <p className="panel-title">Текущая сессия</p>
            <p className="muted">{sessionTypeLabels[activeSession.type]}</p>
            <textarea placeholder="Заметки" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <div className="task-actions">
              <button type="button" className="primary-button" onClick={() => handleFinish('completed')}>
                Завершить
              </button>
              <button type="button" className="danger" onClick={() => handleFinish('aborted')}>
                Отменить
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="session-section">
        <h3>Сегодня</h3>
        <ul className="session-list">
          {sessions.map((session) => (
            <li key={session.id} className="session-card">
              <div>
                <p className="session-card__title">{sessionTypeLabels[session.type] ?? session.type}</p>
                <p className="session-card__meta">
                  {new Date(session.startTime).toLocaleTimeString()} —{' '}
                  {session.endTime ? new Date(session.endTime).toLocaleTimeString() : '…'}
                </p>
              </div>
              <span className={`status-badge status-${session.status}`}>{session.status}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};
