import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, CheckCircle2, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useLocale } from '../../localization/useLocale';
import { pickDirectionalValue } from '../../localization/direction';
import type { ToastAction } from '../../hooks/useToast';

export interface ToastProps {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
  duration?: number;
  placement?: 'bottom-center';
  action?: ToastAction;
  onClose: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({
  id,
  type,
  title,
  message,
  duration = 5000,
  placement,
  action,
  onClose,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const { direction, t } = useLocale();

  const handleClose = useCallback(() => {
    setIsLeaving(true);
    setTimeout(() => {
      onClose(id);
    }, 280);
  }, [id, onClose]);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 15);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        handleClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, handleClose]);

  const config = {
    success: {
      icon: <CheckCircle2 className="h-5 w-5" />,
      badge:
        'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-500/30',
      borderAccent: 'border-s-emerald-500',
      progress: 'bg-emerald-500',
    },
    error: {
      icon: <AlertCircle className="h-5 w-5" />,
      badge:
        'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-500/30',
      borderAccent: 'border-s-rose-500',
      progress: 'bg-rose-500',
    },
    warning: {
      icon: <AlertTriangle className="h-5 w-5" />,
      badge:
        'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-200/80 dark:border-amber-500/30',
      borderAccent: 'border-s-amber-500',
      progress: 'bg-amber-500',
    },
    info: {
      icon: <Info className="h-5 w-5" />,
      badge:
        'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-500/30',
      borderAccent: 'border-s-blue-500',
      progress: 'bg-blue-500',
    },
  }[type];

  return (
    <div
      role={type === 'error' || type === 'warning' ? 'alert' : 'status'}
      className={cn(
        'pointer-events-auto relative w-full overflow-hidden rounded-2xl p-4 transition-all duration-300 ease-out select-none',
        'bg-white dark:bg-[#0B1437]',
        'border border-gray-200/90 dark:border-gray-800 shadow-xl shadow-black/10 dark:shadow-[0_16px_40px_rgba(0,0,0,0.7)]',
        'border-s-4',
        config.borderAccent,
        isVisible && !isLeaving
          ? 'translate-x-0 translate-y-0 opacity-100 scale-100'
          : placement === 'bottom-center'
            ? 'translate-y-4 opacity-0 scale-95'
            : pickDirectionalValue(
                direction,
                'translate-x-8 opacity-0 scale-95',
                '-translate-x-8 opacity-0 scale-95',
              ),
      )}
    >
      <div className="flex items-start gap-3.5">
        <div className={cn('p-2 rounded-xl shrink-0 shadow-xs', config.badge)}>{config.icon}</div>

        <div className="flex-1 min-w-0 pt-0.5">
          <p className="text-sm font-bold text-gray-900 dark:text-white leading-snug break-words">
            {title}
          </p>
          {message && (
            <p
              className="mt-1 text-xs text-gray-600 dark:text-gray-300 font-medium leading-relaxed break-words"
              dir="auto"
            >
              {message}
            </p>
          )}
          {action && (
            <div className="mt-2.5 pt-1.5 border-t border-gray-100 dark:border-gray-800/80">
              {action.href ? (
                <Link
                  to={action.href}
                  onClick={handleClose}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
                >
                  <span>{action.label}</span>
                  <span className={cn(direction === 'rtl' ? 'rotate-180' : '')}>&rarr;</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    action.onClick?.();
                    handleClose();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                >
                  <span>{action.label}</span>
                  <span className={cn(direction === 'rtl' ? 'rotate-180' : '')}>&rarr;</span>
                </button>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label={t('common.close')}
          onClick={handleClose}
          className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors shrink-0 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {duration > 0 && (
        <div className="absolute inset-x-0 bottom-0 h-1 bg-gray-100 dark:bg-gray-800/80 overflow-hidden">
          <div
            className={cn('h-full transition-all ease-linear', config.progress)}
            style={{
              animation: `toast-progress ${duration}ms linear forwards`,
            }}
          />
        </div>
      )}
    </div>
  );
};
