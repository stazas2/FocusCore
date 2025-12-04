import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export const LoginPage = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ email, password, username });
      }
      const redirectPath = (location.state as { from?: Location })?.from?.pathname ?? '/';
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось выполнить запрос');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <p className="eyebrow">focuscore</p>
        <h1>Управляй энергией, а не хаосом</h1>
        <p>Ведём задачи в Notion, фиксим помодоро и даём ясную сводку каждого дня.</p>
      </div>
      <form className="auth-card" onSubmit={handleSubmit}>
        <h2>{mode === 'login' ? 'Добро пожаловать' : 'Создать профиль'}</h2>
        <p className="muted">{mode === 'login' ? 'войдите по email и паролю' : 'выберите почту и ник'}</p>
        {error && <p className="error">{error}</p>}
        <label className="input-group">
          <span>Email</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="input-group">
          <span>Пароль</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        </label>
        {mode === 'register' && (
          <label className="input-group">
            <span>Username</span>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} minLength={3} />
          </label>
        )}
        <button type="submit" className="primary-button" disabled={loading}>
          {loading ? 'Отправка...' : mode === 'login' ? 'Войти' : 'Создать аккаунт'}
        </button>
        <p className="muted">
          {mode === 'login' ? 'Нет аккаунта?' : 'Уже есть аккаунт?'}
          <button
            type="button"
            className="link-button"
            onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
          >
            {mode === 'login' ? 'Зарегистрироваться' : 'Войти'}
          </button>
        </p>
      </form>
    </div>
  );
};
