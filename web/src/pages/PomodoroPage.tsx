import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../services/api';
import type { Session } from '../types';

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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось завершить сессию');
    }
  };

  return (
    <section>
      <h2>Помодоро</h2>
      {error && <p className="error">{error}</p>}
      <form className="pomodoro-form" onSubmit={handleStart}>
        <input value={taskId} onChange={(e) => setTaskId(e.target.value)} placeholder="ID задачи (опционально)" />
        <select value={type} onChange={(e) => setType(e.target.value as 'pomodoro' | 'custom')}>
          <option value="pomodoro">Помодоро</option>
          <option value="custom">Своя</option>
        </select>
        <button type="submit" disabled={Boolean(activeSession)}>
          {activeSession ? 'Сессия активна' : 'Начать'}
        </button>
      </form>

      {activeSession && (
        <div className="card">
          <h3>Текущая сессия</h3>
          <p>Тип: {activeSession.type}</p>
          <textarea placeholder="Заметки" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="task-actions">
            <button type="button" onClick={() => handleFinish('completed')}>
              Завершить
            </button>
            <button type="button" className="danger" onClick={() => handleFinish('aborted')}>
              Отменить
            </button>
          </div>
        </div>
      )}

      <h3>Сегодня</h3>
      <ul className="session-list">
        {sessions.map((session) => (
          <li key={session.id} className="card">
            <strong>{session.type}</strong>
            <p>Статус: {session.status}</p>
            <p>Начало: {new Date(session.startTime).toLocaleTimeString()}</p>
            {session.endTime && <p>Конец: {new Date(session.endTime).toLocaleTimeString()}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
};
