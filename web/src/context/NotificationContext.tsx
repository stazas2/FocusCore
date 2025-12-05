import { createContext, useCallback, useMemo, useState, type ReactNode } from 'react';

export type NotificationVariant = 'success' | 'error' | 'info';

export type NotificationItem = {
  id: string;
  message: string;
  type: NotificationVariant;
};

type NotificationContextValue = {
  notify: (input: { message: string; type?: NotificationVariant; timeoutMs?: number }) => void;
  remove: (id: string) => void;
  items: NotificationItem[];
};

export const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

const defaultTimeout = 3500;

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
  const [items, setItems] = useState<NotificationItem[]>([]);

  const remove = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    ({ message, type = 'info', timeoutMs = defaultTimeout }: { message: string; type?: NotificationVariant; timeoutMs?: number }) => {
      const id = (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Date.now().toString()) as string;
      setItems((current) => [...current, { id, message, type }]);

      window.setTimeout(() => remove(id), timeoutMs);
    },
    [remove],
  );

  const value = useMemo(
    () => ({
      notify,
      remove,
      items,
    }),
    [items, notify, remove],
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};
