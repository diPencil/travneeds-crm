import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Send, Check, CheckCheck, Clock, AlertCircle } from 'lucide-react';
import type { InboxMessage, MessageDelivery } from '../../../shared/inbox/inbox.contracts';
import { Button } from '../../components/ui/Button';
import { ConfirmationModal } from '../../components/ui/ConfirmationModal';
import { ApiError } from '../../lib/http/api';
import { cn } from '../../utils/cn';

export interface History {
  status?: 'open' | 'closed';
  messages: InboxMessage[];
  hasOlder: boolean;
}
type Text = (en: string, ar: string) => string;
const deliveryNames: Record<MessageDelivery, [string, string]> = {
  received: ['Received', 'واردة'],
  sending: ['Sending', 'جارٍ الإرسال'],
  sent: ['Sent', 'مُرسلة'],
  delivered: ['Delivered', 'وصلت'],
  read: ['Read', 'مقروءة'],
  failed: ['Failed', 'فشل الإرسال'],
  unknown: ['Delivery uncertain', 'التسليم غير مؤكد'],
};

export function Conversation({
  text,
  read,
  send,
  guest = false,
  closed,
  onRead,
  maxLength = 4000,
}: {
  text: Text;
  read: (before?: string) => Promise<History>;
  send: (body: string, requestKey: string) => Promise<{ delivery?: string }>;
  guest?: boolean;
  closed?: boolean;
  onRead?: (id: string) => Promise<void>;
  maxLength?: number;
}) {
  void guest;
  const [history, setHistory] = useState<History | null>(null);
  const [older, setOlder] = useState<History | null>(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [confirmReadOpen, setConfirmReadOpen] = useState(false);
  const [body, setBody] = useState('');
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const refresh = useCallback(async () => {
    try {
      const result = await read();
      setHistory(result);
      setRefreshFailed(false);
    } catch {
      setRefreshFailed(true);
    }
  }, [read]);

  useEffect(() => {
    let active = true;
    let timer: number;
    async function load() {
      await refresh();
      if (active) timer = window.setTimeout(() => void load(), 5000);
    }
    void load();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [refresh]);

  const messages = [...(older?.messages ?? []), ...(history?.messages ?? [])].filter(
    (message, index, all) => all.findIndex((entry) => entry.id === message.id) === index,
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function submit() {
    if (sending || !body.trim()) return;
    setSending(true);
    setError('');
    try {
      const result = await send(body.trim(), requestKey);
      setBody('');
      setRequestKey(crypto.randomUUID());
      if (composerRef.current) {
        composerRef.current.style.height = 'auto';
      }
      if (result.delivery === 'failed' || result.delivery === 'unknown') {
        setError(
          text(
            'Check the provider delivery status before sending again.',
            'راجع حالة التسليم عند مزوّد القناة قبل إعادة الإرسال.',
          ),
        );
      }
      await refresh();
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.code === 'MESSAGE_WINDOW_CLOSED'
          ? text('This channel’s reply window has expired.', 'انتهت مدة الرد المسموحة للقناة.')
          : text(
              'Could not send the message. Check the conversation and retry.',
              'تعذّر إرسال الرسالة. راجع المحادثة وحاول تاني.',
            ),
      );
    } finally {
      setSending(false);
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submit();
    }
  };

  async function loadOlder() {
    const first = older?.messages[0] ?? history?.messages[0];
    if (!first) return;
    try {
      const result = await read(first.id);
      setOlder((previous) => ({
        ...result,
        messages: [...result.messages, ...(previous?.messages ?? [])],
      }));
    } catch {
      setError(
        text(
          'Could not load earlier messages. Try again.',
          'تعذّر تحميل الرسائل السابقة. حاول تاني.',
        ),
      );
    }
  }

  const incoming = [...messages].reverse().find((message) => message.direction === 'incoming');
  const isClosed = closed || history?.status === 'closed';

  const formatMessageTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr.replace(' ', 'T') + 'Z');
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return dateStr;
    }
  };

  const getDeliveryIcon = (delivery: MessageDelivery) => {
    const label = text(
      deliveryNames[delivery]?.[0] ?? 'Sent',
      deliveryNames[delivery]?.[1] ?? 'مُرسلة',
    );
    switch (delivery) {
      case 'read':
        return (
          <span title={label}>
            <CheckCheck className="h-3.5 w-3.5 text-blue-200" />
          </span>
        );
      case 'delivered':
        return (
          <span title={label}>
            <CheckCheck className="h-3.5 w-3.5 text-blue-300" />
          </span>
        );
      case 'sent':
        return (
          <span title={label}>
            <Check className="h-3.5 w-3.5 text-blue-300" />
          </span>
        );
      case 'sending':
        return (
          <span title={label}>
            <Clock className="h-3 w-3 text-blue-300 animate-spin" />
          </span>
        );
      case 'failed':
        return (
          <span title={label}>
            <AlertCircle className="h-3.5 w-3.5 text-red-300" />
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 min-w-0">
      {refreshFailed && (
        <div
          role="alert"
          className="mb-3 rounded-xl bg-red-50 p-2.5 text-xs font-semibold text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center justify-between"
        >
          <span>{text('Could not refresh the conversation.', 'تعذّر تحديث المحادثة.')}</span>
          <button
            type="button"
            className="underline font-bold cursor-pointer"
            onClick={() => void refresh()}
          >
            {text('Retry', 'إعادة المحاولة')}
          </button>
        </div>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 bg-slate-50/50 dark:bg-gray-950/40 rounded-2xl border border-gray-100 dark:border-gray-800">
        {(older?.hasOlder ?? history?.hasOlder) && (
          <div className="text-center py-1">
            <Button
              variant="outline"
              size="sm"
              type="button"
              className="text-xs rounded-xl border-gray-200 bg-white shadow-xs dark:bg-gray-900"
              onClick={() => void loadOlder()}
            >
              {text('Load earlier messages', 'تحميل الرسائل السابقة')}
            </Button>
          </div>
        )}

        {!history && !refreshFailed && (
          <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
            {text('Loading conversation…', 'جارٍ تحميل المحادثة…')}
          </div>
        )}

        {history && !messages.length && (
          <div className="flex flex-col items-center justify-center h-48 text-gray-400">
            <p className="text-sm font-medium">
              {text('No messages yet in this conversation.', 'لا توجد رسائل بعد في هذه المحادثة.')}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              {text('Start by typing a message below.', 'ابدأ بكتابة رد أو رسالة أدناه.')}
            </p>
          </div>
        )}

        {messages.map((message) => {
          const isOutgoing = message.direction === 'outgoing';
          return (
            <div
              key={message.id}
              className={cn('flex flex-col', isOutgoing ? 'items-end' : 'items-start')}
            >
              <div
                className={cn(
                  'max-w-[82%] px-4 py-2.5 shadow-xs transition-all',
                  isOutgoing
                    ? 'rounded-2xl rounded-tr-xs bg-blue-600 text-white'
                    : 'rounded-2xl rounded-tl-xs bg-white dark:bg-gray-800 text-gray-900 dark:text-white border border-gray-100 dark:border-gray-700/60',
                )}
              >
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed" dir="auto">
                  {message.body}
                </p>
                <div
                  className={cn(
                    'mt-1.5 flex items-center gap-1.5 text-[10px]',
                    isOutgoing ? 'text-blue-100 justify-end' : 'text-gray-400 justify-start',
                  )}
                >
                  <time>{formatMessageTime(message.createdAt)}</time>
                  {isOutgoing && (
                    <span className="flex items-center gap-0.5">
                      {getDeliveryIcon(message.delivery)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Mark as Read Action */}
      {onRead && incoming && (
        <div className="py-1 px-1 flex justify-start">
          <button
            type="button"
            className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
            onClick={() => setConfirmReadOpen(true)}
          >
            ✓ {text('Mark as read', 'تحديد كمقروءة')}
          </button>
        </div>
      )}

      <ConfirmationModal
        isOpen={confirmReadOpen}
        onClose={() => setConfirmReadOpen(false)}
        onConfirm={() => {
          setConfirmReadOpen(false);
          if (incoming && onRead) {
            void onRead(incoming.id).catch(() =>
              setError(
                text(
                  'Could not update the read status. Try again.',
                  'تعذّر تحديث حالة القراءة. حاول تاني.',
                ),
              ),
            );
          }
        }}
        title={text('Mark as read', 'تحديد كمقروءة')}
        message={text(
          'Are you sure you want to mark this conversation as read?',
          'هل أنت متأكد من تحديد هذه المحادثة كمقروءة؟',
        )}
        variant="info"
      />

      {error && (
        <div
          role="alert"
          className="mt-2 rounded-xl bg-red-50 p-2.5 text-xs font-semibold text-red-600 dark:bg-red-950/40 dark:text-red-400"
        >
          {error}
        </div>
      )}

      {/* Composer */}
      <div className="mt-3">
        {isClosed ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-center text-xs font-semibold text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
            {text(
              'This conversation is closed. Reopen it to reply.',
              'هذه المحادثة مغلقة. أعد فتحها لإرسال رد جديد.',
            )}
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
            className="flex items-center gap-2.5 w-full min-w-0"
          >
            <div className="relative flex-1 min-w-0">
              <textarea
                ref={composerRef}
                rows={1}
                value={body}
                onChange={(event) => {
                  setBody(event.target.value);
                  setRequestKey(crypto.randomUUID());
                  const el = event.target;
                  el.style.height = 'auto';
                  el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
                }}
                onKeyDown={handleKeyDown}
                maxLength={maxLength}
                placeholder={text(
                  'Write a message (Press Enter to send)...',
                  'اكتب رسالة (اضغط Enter للإرسال)...',
                )}
                disabled={sending}
                className="block w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-800 px-4 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:border-blue-500 focus:outline-none transition-all resize-none shadow-xs h-[46px] min-h-[46px] max-h-[120px] leading-normal"
                dir="auto"
              />
              {body.length > 0 && (
                <div className="absolute end-3 bottom-2 text-[10px] text-gray-400 select-none bg-white/80 dark:bg-gray-800/80 px-1 rounded">
                  {body.length} / {maxLength}
                </div>
              )}
            </div>
            <Button
              type="submit"
              loading={sending}
              disabled={!body.trim() || !history || refreshFailed}
              className="h-[46px] px-5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center justify-center gap-1.5 shadow-sm shrink-0 self-center"
            >
              <Send size={15} />
              <span>{text('Send', 'إرسال')}</span>
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
