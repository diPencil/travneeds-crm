import { useState, useCallback } from 'react';

export interface ToastAction {
  label: string;
  onClick?: () => void;
  href?: string;
}

export interface ToastData {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
  duration?: number;
  placement?: 'bottom-center';
  action?: ToastAction;
}

export const useToast = () => {
  const [toasts, setToasts] = useState<ToastData[]>([]);

  const addToast = useCallback((toast: Omit<ToastData, 'id'>) => {
    const id = crypto.randomUUID();
    const newToast: ToastData = {
      id,
      duration: 5000,
      ...toast,
    };

    setToasts((prev) => [...prev, newToast]);
    return id;
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const success = useCallback(
    (title: string, message?: string, duration?: number, action?: ToastAction) => {
      return addToast({ type: 'success', title, message, duration, action });
    },
    [addToast],
  );

  const saved = useCallback(
    (duration?: number) => {
      const isRTL = typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
      return addToast({ type: 'success', title: isRTL ? 'تم الحفظ' : 'Saved', duration });
    },
    [addToast],
  );

  const error = useCallback(
    (title: string, message?: string, duration?: number) => {
      return addToast({ type: 'error', title, message, duration });
    },
    [addToast],
  );

  const info = useCallback(
    (title: string, message?: string, duration?: number) => {
      return addToast({ type: 'info', title, message, duration });
    },
    [addToast],
  );

  const warning = useCallback(
    (title: string, message?: string, duration?: number) => {
      return addToast({ type: 'warning', title, message, duration });
    },
    [addToast],
  );

  return {
    toasts,
    addToast,
    removeToast,
    success,
    saved,
    error,
    info,
    warning,
  };
};
