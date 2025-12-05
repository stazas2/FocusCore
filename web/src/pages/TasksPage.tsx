import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../services/api';
import type { Task, TaskStatus } from '../types';
import { useNotifications } from '../hooks/useNotifications';

interface CreateTaskPayload {
  title: string;
  priority: number;
  plannedDay?: string;
  goalId?: string;
}

const statusLabels: Record<TaskStatus, string> = {
  todo: 'к выполнению',
  in_progress: 'в процессе',
  done: 'готово',
};

const syncLabels = {
  idle: 'синхронизировано',
  pending: 'в очереди',
  failed: 'ошибка синка',
};

export const TasksPage = () => {
  const { accessToken } = useAuth();
  const { notify } = useNotifications();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState<TaskStatus | ''>('');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState(3);
  const [plannedDay, setPlannedDay] = useState('');

  const loadTasks = async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams();
      if (filterDate) query.append('date', filterDate);
      if (filterStatus) query.append('status', filterStatus);
      const url = `/tasks${query.toString() ? `?${query.toString()}` : ''}`;
      const data = await apiRequest<Task[]>(url, { token: accessToken });
      setTasks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить задачи');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, filterDate, filterStatus]);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!accessToken) return;
    try {
      const payload: CreateTaskPayload = { title, priority };
      if (plannedDay) payload.plannedDay = plannedDay;
      await apiRequest<Task>('/tasks', {
        method: 'POST',
        token: accessToken,
        body: payload,
      });
      setTitle('');
      setPriority(3);
      setPlannedDay('');
      await loadTasks();
      notify({ type: 'success', message: 'Задача создана' });
      window.dispatchEvent(new Event('focuscore:refresh-stats'));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось создать задачу';
      setError(message);
      notify({ type: 'error', message });
    }
  };

  const updateStatus = async (id: string, status: TaskStatus) => {
    if (!accessToken) return;
    try {
      await apiRequest<Task>(`/tasks/${id}`, {
        method: 'PATCH',
        token: accessToken,
        body: { status },
      });
      await loadTasks();
      notify({ type: 'success', message: 'Статус задачи обновлён' });
      window.dispatchEvent(new Event('focuscore:refresh-stats'));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось обновить задачу';
      setError(message);
      notify({ type: 'error', message });
    }
  };

  const deleteTask = async (id: string) => {
    if (!accessToken) return;
    setError(null);
    const previousTasks = tasks;
    setTasks((current) => current.filter((task) => task.id !== id));
    try {
      await apiRequest(`/tasks/${id}`, { method: 'DELETE', token: accessToken });
      notify({ type: 'success', message: 'Задача удалена' });
      window.dispatchEvent(new Event('focuscore:refresh-stats'));
    } catch (err) {
      setTasks(previousTasks);
      const message = err instanceof Error ? err.message : 'Не удалось удалить задачу';
      setError(message);
      notify({ type: 'error', message });
    }
  };

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">фокус-лист</p>
          <h2>Простая доска задач</h2>
          <p className="muted">каждый элемент уходит в Notion и возвращается с синхронизацией.</p>
        </div>
        <div className="highlight-pill">
          <span>Всего</span>
          <strong>{tasks.length}</strong>
        </div>
      </header>

      {error && <p className="error">{error}</p>}

      <div className="task-board">
        <form className="task-form" onSubmit={handleCreate}>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Название задачи"
            required
          />
          <div className="task-form__row">
            <label className="input-group">
              <span>Дата</span>
              <input type="date" value={plannedDay} onChange={(e) => setPlannedDay(e.target.value)} />
            </label>
            <label className="input-group">
              <span>Приоритет</span>
              <input type="number" min={1} max={5} value={priority} onChange={(e) => setPriority(Number(e.target.value))} />
            </label>
          </div>
          <button type="submit" className="primary-button">
            Добавить
          </button>
        </form>

        <div className="filters">
          <label className="input-group">
            <span>Дата</span>
            <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
          </label>
          <label className="input-group">
            <span>Статус</span>
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as TaskStatus | '')}>
              <option value="">Все</option>
              <option value="todo">К выполнению</option>
              <option value="in_progress">В работе</option>
              <option value="done">Готово</option>
            </select>
          </label>
          <button type="button" className="ghost-button" onClick={loadTasks} disabled={loading}>
            Обновить
          </button>
        </div>
      </div>

      {loading ? (
        <p className="muted">Синхронизируем список…</p>
      ) : (
        <ul className="task-list">
          {tasks.map((task) => (
            <li key={task.id} className="task-card">
              <div className="task-card__header">
                <div>
                  <p className="task-card__title">{task.title}</p>
                  <p className="task-card__meta">
                    приоритет {task.priority} · {task.goal?.title ?? 'без цели'}
                  </p>
                </div>
                <span className={`status-badge status-${task.status}`}>{statusLabels[task.status]}</span>
              </div>
              <div className="task-card__body">
                {task.description && <p className="task-card__description">{task.description}</p>}
                {task.plannedDay && <p className="task-card__date">{task.plannedDay.slice(0, 10)}</p>}
                <p className={`sync-badge sync-${task.syncStatus}`}>
                  {syncLabels[task.syncStatus]}
                  {task.syncStatus === 'failed' && task.lastSyncError ? ` · ${task.lastSyncError}` : ''}
                </p>
              </div>
              <div className="task-actions">
                {task.status !== 'done' && (
                  <button type="button" className="primary-button" onClick={() => updateStatus(task.id, 'done')}>
                    Завершить
                  </button>
                )}
                {task.status === 'todo' && (
                  <button type="button" className="ghost-button" onClick={() => updateStatus(task.id, 'in_progress')}>
                    В работу
                  </button>
                )}
                <button type="button" className="danger" onClick={() => deleteTask(task.id)}>
                  Удалить
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
