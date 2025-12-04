import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const navLinks = [
  { to: '/', label: 'Дашборд', description: 'сводка' },
  { to: '/tasks', label: 'Задачи', description: 'фокус лист' },
  { to: '/pomodoro', label: 'Помодоро', description: 'сессии' },
];

export const AppLayout = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand__dot" />
          <div>
            <p className="brand__title">FocusCore</p>
            <p className="brand__subtitle">твоё пространство фокуса</p>
          </div>
        </div>
        <nav className="sidebar-nav">
          {navLinks.map((link) => (
            <NavLink key={link.to} to={link.to} end className={({ isActive }) => (isActive ? 'nav-item active' : 'nav-item')}>
              <span className="nav-item__title">{link.label}</span>
              <span className="nav-item__description">{link.description}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-pill">
            <div className="avatar">{user?.email?.[0]?.toUpperCase()}</div>
            <div>
              <p className="user-pill__name">{user?.email}</p>
              <p className="user-pill__role">creator mode</p>
            </div>
          </div>
          <button type="button" className="logout-button" onClick={logout}>
            <span>↩</span>
            <span>Выйти</span>
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="workspace-header">
          <div>
            <p className="workspace-label">Сегодня</p>
            <h1>Концентрация без хаоса</h1>
          </div>
          <div className="workspace-actions">
            <button type="button" className="primary-button" onClick={() => navigate('/tasks')}>
              Создать задачу
            </button>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
