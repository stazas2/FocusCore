import { useNotifications } from '../hooks/useNotifications';

export const NotificationStack = () => {
  const { items, remove } = useNotifications();

  if (!items.length) return null;

  return (
    <div className="notification-stack">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`notification notification-${item.type}`}
          onClick={() => remove(item.id)}
        >
          {item.message}
        </button>
      ))}
    </div>
  );
};
