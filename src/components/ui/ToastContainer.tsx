import React from 'react';
import { Toast } from './Toast';
import { useToastContext } from '../../hooks/useToastContext';
import { useLocale } from '../../localization/useLocale';
import { pickDirectionalValue } from '../../localization/direction';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useToastContext();
  const { direction } = useLocale();

  return (
    <>
      <div
        className={pickDirectionalValue(
          direction,
          'fixed top-20 sm:top-24 right-4 sm:right-6 z-[9999] flex flex-col gap-3 max-w-[calc(100vw-2rem)] sm:max-w-md w-full pointer-events-none',
          'fixed top-20 sm:top-24 left-4 sm:left-6 z-[9999] flex flex-col gap-3 max-w-[calc(100vw-2rem)] sm:max-w-md w-full pointer-events-none',
        )}
      >
        {toasts
          .filter((toast) => !toast.placement)
          .map((toast) => (
            <Toast key={toast.id} {...toast} onClose={removeToast} />
          ))}
      </div>
      <div className="pointer-events-none fixed inset-x-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-[9999] bottom-6 flex flex-col items-center gap-3 max-w-[calc(100vw-2rem)] sm:max-w-md w-full">
        {toasts
          .filter((toast) => toast.placement === 'bottom-center')
          .map((toast) => (
            <Toast key={toast.id} {...toast} onClose={removeToast} />
          ))}
      </div>
    </>
  );
};
