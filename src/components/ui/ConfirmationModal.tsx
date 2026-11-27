import React from 'react';
import { createPortal } from 'react-dom';
import { X, AlertCircle, HelpCircle, CheckCircle, AlertTriangle } from 'lucide-react';
import { Button } from './Button';
import { cn } from '../../utils/cn';
import { useLocale } from '../../localization/useLocale';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'success' | 'info';
  isLoading?: boolean;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  variant = 'info',
  isLoading = false,
}) => {
  const { isRTL, t } = useLocale();
  if (!isOpen) return null;

  const resolvedConfirmText = confirmText ?? t('common.yes');
  const resolvedCancelText = cancelText ?? t('common.no');

  const getVariantStyles = () => {
    switch (variant) {
      case 'danger':
        return {
          icon: <AlertCircle className="h-6 w-6 text-red-600 dark:text-red-400" />,
          bg: 'bg-red-100 dark:bg-red-950/40',
          button: 'bg-red-600 hover:bg-red-700 text-white',
        };
      case 'warning':
        return {
          icon: <AlertTriangle className="h-6 w-6 text-amber-600 dark:text-amber-400" />,
          bg: 'bg-amber-100 dark:bg-amber-950/40',
          button: 'bg-amber-600 hover:bg-amber-700 text-white',
        };
      case 'success':
        return {
          icon: <CheckCircle className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />,
          bg: 'bg-emerald-100 dark:bg-emerald-950/40',
          button: 'bg-emerald-600 hover:bg-emerald-700 text-white',
        };
      default:
        return {
          icon: <HelpCircle className="h-6 w-6 text-blue-600 dark:text-blue-400" />,
          bg: 'bg-blue-100 dark:bg-blue-950/40',
          button: 'bg-blue-600 hover:bg-blue-700 text-white',
        };
    }
  };

  const styles = getVariantStyles();

  return createPortal(
    <div className="fixed inset-0 z-[200] overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4">
        {/* Backdrop */}
        <div className="fixed inset-0 bg-black/50 transition-opacity" onClick={onClose} />

        {/* Modal Content */}
        <div
          className={cn(
            'relative w-full max-w-md transform overflow-hidden rounded-3xl bg-white dark:bg-gray-900 p-6 text-left align-middle shadow-2xl transition-all border border-gray-100 dark:border-gray-800',
            isRTL && 'text-right',
          )}
        >
          <div
            className={cn(
              'flex items-start space-x-4',
              isRTL && 'flex-row-reverse space-x-reverse',
            )}
          >
            <div
              className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl ${styles.bg}`}
            >
              {styles.icon}
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1.5">{title}</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed font-medium">
                {message}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors p-1"
              aria-label={t('common.close')}
            >
              <X size={18} />
            </button>
          </div>

          <div
            className={cn(
              'ui-modal-actions mt-6 flex justify-end gap-3',
              isRTL && 'flex-row-reverse justify-start',
            )}
          >
            <Button
              variant="outline"
              onClick={onClose}
              className="px-6 py-2 font-bold"
              disabled={isLoading}
            >
              {resolvedCancelText}
            </Button>
            <Button
              onClick={onConfirm}
              className={`px-7 py-2 font-bold text-white shadow-md transition-all active:scale-95 ${styles.button}`}
              loading={isLoading}
              disabled={isLoading}
            >
              {resolvedConfirmText}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
