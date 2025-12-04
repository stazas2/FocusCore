import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../hooks/useAuth';
import { apiRequest } from '../services/api';
import type { Task, TaskStatus } from '../types';

interface CreateTaskPayload {
  title: string;
  priority: number;
  plannedDay?: string;
  goalId?: string;
}

export const TasksPage = () => {
  const { accessToken } = useAuth();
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать задачу');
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось обновить задачу');
    }
  };

  const deleteTask = async (id: string) => {
    if (!accessToken) return;
    try {
      await apiRequest(`/tasks/${id}`, { method: 'DELETE', token: accessToken });
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить задачу');
    }
  };

  return (
    <section>
      <h2>Задачи</h2>
      {error && <p className="error">{error}</p>}
      <form className="task-form" onSubmit={handleCreate}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Новая задача" required />
        <input type="date" value={plannedDay} onChange={(e) => setPlannedDay(e.target.value)} />
        <label>
          Приоритет
          <input type="number" min={1} max={5} value={priority} onChange={(e) => setPriority(Number(e.target.value))} />
        </label>
        <button type="submit">Добавить</button>
      </form>

      <div className="filters">
        <label>
          Дата
          <input type="date" value={filterDate} onChange={(e) => setFilterDate(e.target.value)} />
        </label>
        <label>
          Статус
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value as TaskStatus | '')}>
            <option value="">Все</option>
            <option value="todo">К выполнению</option>
            <option value="in_progress">В работе</option>
            <option value="done">Готово</option>
          </select>
        </label>
        <button type="button" onClick={loadTasks} disabled={loading}>
          Обновить
        </button>
      </div>

      {loading ? (
        <p>Загрузка...</p>
      ) : (
        <ul className="task-list">
          {tasks.map((task) => (
            <li key={task.id} className="card">
              <header>
                <strong>{task.title}</strong>
                <span className={`status ${task.status}`}>{task.status}</span>
              </header>
              {task.plannedDay && <p>День: {task.plannedDay.slice(0, 10)}</p>}
              <p>Приоритет: {task.priority}</p>
              <div className="task-actions">
                {task.status !== 'done' && (
                  <button type="button" onClick={() => updateStatus(task.id, 'done')}>
                    Завершить
                  </button>
                )}
                {task.status === 'todo' && (
                  <button type="button" onClick={() => updateStatus(task.id, 'in_progress')}>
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
