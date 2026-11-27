import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, MessageSquare, Send } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { apiRequest, ApiError } from '../../lib/http/api';
import { useAuth } from '../auth/useAuth';
import { useLocale } from '../../localization/useLocale';
import { cn } from '../../utils/cn';

interface SendMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: {
    id: string;
    referenceCode?: string | null;
    fullName: string;
    email?: string | null;
    phone?: string | null;
  };
  onSuccess: (threadId: string) => void;
}

export const SendMessageModal: React.FC<SendMessageModalProps> = ({
  isOpen,
  onClose,
  customer,
  onSuccess,
}) => {
  const { isRTL } = useLocale();
  const { csrfToken } = useAuth();
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || sending || !csrfToken) return;

    setSending(true);
    setError('');
    try {
      const res = await apiRequest<{ threadId: string }>(
        `/inbox/customers/${encodeURIComponent(customer.id)}/messages`,
        {
          method: 'POST',
          csrfToken,
          body: {
            body: trimmed,
            requestKey: crypto.randomUUID(),
          },
        },
      );
      setBody('');
      onSuccess(res.threadId);
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'NOT_FOUND'
          ? isRTL
            ? 'العميل غير موجود أو تمت أرشفته'
            : 'Customer not found or archived'
          : isRTL
            ? 'تعذر إرسال الرسالة، يرجى المحاولة لاحقاً'
            : 'Failed to send message, please try again',
      );
    } finally {
      setSending(false);
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[200] overflow-y-auto">
      <div className="flex min-h-screen items-center justify-center p-4">
        {/* Clean backdrop without blur */}
        <div className="fixed inset-0 bg-black/50 transition-opacity" onClick={onClose} />

        {/* Modal content */}
        <div
          className={cn(
            'relative w-full max-w-lg transform overflow-hidden rounded-3xl bg-white dark:bg-gray-900 p-6 text-left align-middle shadow-2xl transition-all border border-gray-100 dark:border-gray-800',
            isRTL && 'text-right',
          )}
        >
          <div
            className={cn(
              'flex items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-800',
              isRTL && 'flex-row-reverse',
            )}
          >
            <div className={cn('flex items-center gap-3', isRTL && 'flex-row-reverse')}>
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {isRTL ? 'إرسال رسالة إلى العميل' : 'Send Message to Customer'}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                  {customer.fullName} · {customer.referenceCode || `TN-CU-${customer.id}`}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors p-1 rounded-xl cursor-pointer"
              aria-label={isRTL ? 'إغلاق' : 'Close'}
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="customer-message-body"
                className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1.5"
              >
                {isRTL ? 'نص الرسالة' : 'Message Content'}
              </label>
              <textarea
                id="customer-message-body"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={4000}
                placeholder={
                  isRTL
                    ? 'اكتب رسالتك للعميل هنا ليتم إضافتها في صندوق المحادثات...'
                    : 'Type your message to the customer here to be added in inbox...'
                }
                className="w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50 px-4 py-3 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:border-blue-500 focus:bg-white dark:focus:bg-gray-800 focus:outline-none transition-all resize-none"
                autoFocus
              />
              <div
                className={cn(
                  'mt-1 flex justify-between text-[11px] text-gray-400',
                  isRTL && 'flex-row-reverse',
                )}
              >
                <span>{isRTL ? 'تظهر الرسالة في صندوق المحادثات' : 'Appears in Inbox'}</span>
                <span>{body.length} / 4000</span>
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/40 p-3 text-xs font-semibold text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <div
              className={cn(
                'flex justify-end gap-3 pt-2',
                isRTL && 'flex-row-reverse justify-start',
              )}
            >
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={sending}
                className="px-5 py-2 font-bold"
              >
                {isRTL ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button
                type="submit"
                disabled={!body.trim() || sending}
                loading={sending}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 font-bold flex items-center gap-2 shadow-xs"
              >
                <Send className="h-4 w-4" />
                <span>{isRTL ? 'إرسال الرسالة' : 'Send Message'}</span>
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body,
  );
};
