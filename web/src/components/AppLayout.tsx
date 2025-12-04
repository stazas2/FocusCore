import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const navLinks = [
  { to: '/', label: 'Дашборд' },
  { to: '/tasks', label: 'Задачи' },
  { to: '/pomodoro', label: 'Помодоро' },
];

export const AppLayout = () => {
  const { user, logout } = useAuth();

  return (
    <div className="layout">
      <aside className="sidebar">
        <h1>FocusCore</h1>
        <nav>
          {navLinks.map((link) => (
            <NavLink key={link.to} to={link.to} end>
              {({ isActive }) => <span className={isActive ? 'active' : ''}>{link.label}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="user-info">
          <p>{user?.email}</p>
          <button type="button" onClick={logout}>
            Выйти
          </button>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
};
