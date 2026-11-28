import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Mail,
  MessagesSquare,
  Search,
  CheckCircle2,
  Archive,
  ArrowLeft,
  ExternalLink,
  User,
  FileText,
  RotateCcw,
} from 'lucide-react';
import {
  inboxChannels,
  type InboxChannel,
  type InboxThread,
} from '../../../shared/inbox/inbox.contracts';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { DataState } from '../../components/ui/DataState';
import { Button } from '../../components/ui/Button';
import { ConfirmationModal } from '../../components/ui/ConfirmationModal';
import { Pagination } from '../../components/ui/Pagination';
import { ChannelIcon } from '../../components/ui/ChannelIcon';
import { apiRequest } from '../../lib/http/api';
import { useApiResource } from '../../lib/http/useApiResource';
import { useLocale } from '../../localization/useLocale';
import { useAuth } from '../auth/useAuth';
import { useQuotationText } from '../quotations/quotation.labels';
import { Conversation, type History } from './Conversation';
import { InboxCrmLink } from './InboxCrmLink';
import { cn } from '../../utils/cn';
import { ContactAvatar } from '../../components/ui/UserAvatar';

interface Directory {
  threads: InboxThread[];
  total: number;
  pageSize: number;
  metrics: { total: number; open: number; closed?: number; unread: number };
}

function formatThreadTime(dateStr: string) {
  if (!dateStr) return '';
  try {
    const date = new Date(dateStr.replace(' ', 'T') + 'Z');
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

export function InboxPage() {
  const { text } = useQuotationText();
  const { isRTL } = useLocale();
  const [filters, setFilters] = useState({ search: '', channel: '', status: '' });
  const [page, setPage] = useState(1);
  const [params, setParams] = useSearchParams();
  const threadId = params.get('thread');
  const leadId = params.get('leadId');
  const [mobileChatOpen, setMobileChatOpen] = useState(Boolean(threadId));

  const query = new URLSearchParams({ page: String(page), pageSize: '50' });
  if (leadId) query.set('leadId', leadId);
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);

  const resource = useApiResource<Directory>(`/inbox?${query}`);
  const { reload } = resource;

  useEffect(() => {
    const timer = window.setInterval(reload, 12000);
    return () => window.clearInterval(timer);
  }, [reload]);

  const listedThread = resource.data?.threads.find((thread) => thread.id === threadId);
  const threadResource = useApiResource<InboxThread>(
    threadId && !listedThread ? `/inbox/${encodeURIComponent(threadId)}` : null,
  );
  const active = listedThread ?? (threadResource.error ? null : threadResource.data);

  const update = (key: keyof typeof filters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const channelConfig: Record<InboxChannel, { label: string; color: string; badge: string }> = {
    web: {
      label: text('Web Chat', 'محادثة الويب'),
      color: 'text-sky-500',
      badge:
        'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300 border-sky-200/60 dark:border-sky-800',
    },
    whatsapp: {
      label: 'WhatsApp',
      color: 'text-emerald-500',
      badge:
        'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800',
    },
    messenger: {
      label: 'Messenger',
      color: 'text-blue-500',
      badge:
        'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200/60 dark:border-blue-800',
    },
    instagram: {
      label: 'Instagram',
      color: 'text-fuchsia-500',
      badge:
        'bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-950/40 dark:text-fuchsia-300 border-fuchsia-200/60 dark:border-fuchsia-800',
    },
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title={text('Inbox', 'صندوق المحادثات')}
        description={text(
          'Customer conversations across your connected channels.',
          'محادثات العملاء عبر قنواتك المتصلة.',
        )}
      />

      {/* 4 Top KPI StatCards */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={text('Total Conversations', 'إجمالي المحادثات')}
          value={resource.data?.metrics.total ?? '—'}
          icon={MessagesSquare}
          iconColor="text-blue-500"
        />
        <StatCard
          label={text('Unread Messages', 'رسائل غير مقروءة')}
          value={resource.data?.metrics.unread ?? '—'}
          icon={Mail}
          iconColor="text-amber-500"
        />
        <StatCard
          label={text('Open', 'المفتوحة')}
          value={resource.data?.metrics.open ?? '—'}
          icon={CheckCircle2}
          iconColor="text-emerald-500"
        />
        <StatCard
          label={text('Closed', 'المغلقة')}
          value={
            resource.data?.metrics.closed ??
            (resource.data?.metrics.total
              ? resource.data.metrics.total - resource.data.metrics.open
              : '0')
          }
          icon={Archive}
          iconColor="text-gray-500"
        />
      </div>

      {/* Unified SaaS Split-Pane Workspace */}
      <div className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)_300px] min-h-[640px]">
        {/* Left Pane: Conversation Threads Directory */}
        <section
          className={cn(
            'flex flex-col border-e border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900',
            mobileChatOpen && active && 'hidden lg:flex',
          )}
        >
          {/* Search & Channel Filters */}
          <div className="p-4 border-b border-gray-100 dark:border-gray-800 space-y-3">
            {leadId && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40">
                <Link
                  className="text-xs font-bold text-blue-700 dark:text-blue-300"
                  to={`/leads/${leadId}`}
                >
                  {text('Lead', 'ليد')} ·{' '}
                  <bdi>
                    {resource.data?.threads.find((t) => t.leadId === leadId)?.leadReference ||
                      `TN-LD-${leadId}`}
                  </bdi>
                </Link>
                <button
                  type="button"
                  className="text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 font-semibold"
                  onClick={() => {
                    setPage(1);
                    setParams(threadId ? { thread: threadId } : {});
                  }}
                >
                  ✕ {text('Clear filter', 'إلغاء الفلتر')}
                </button>
              </div>
            )}

            <div className="relative">
              <Search className="absolute top-1/2 -translate-y-1/2 start-3.5 h-4 w-4 text-gray-400" />
              <input
                aria-label={text('Search customer', 'بحث العميل')}
                value={filters.search}
                maxLength={120}
                onChange={(event) => update('search', event.target.value)}
                placeholder={text('Search by name or reference...', 'ابحث بالاسم أو الرقم...')}
                className="w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/60 ps-10 pe-4 py-2.5 text-xs text-gray-900 dark:text-white placeholder:text-gray-400 focus:border-blue-500 focus:bg-white dark:focus:bg-gray-800 focus:outline-none transition-all shadow-2xs"
              />
            </div>

            {/* Channel filter tabs / chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs select-none no-scrollbar">
              <button
                type="button"
                onClick={() => update('channel', '')}
                className={cn(
                  'px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer',
                  filters.channel === ''
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700',
                )}
              >
                {text('All', 'الكل')}
              </button>
              {inboxChannels.map((ch) => {
                const conf = channelConfig[ch];
                const isSelected = filters.channel === ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => update('channel', ch)}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer',
                      isSelected
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700',
                    )}
                  >
                    <ChannelIcon
                      channel={ch}
                      className="h-3.5 w-3.5 shrink-0"
                      colored={!isSelected}
                    />
                    <span>{conf.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Status tab selector */}
            <div className="flex rounded-xl bg-gray-100 dark:bg-gray-800 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => update('status', '')}
                className={cn(
                  'flex-1 py-1 text-center rounded-lg transition-all cursor-pointer',
                  filters.status === ''
                    ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-2xs font-bold'
                    : 'text-gray-500 dark:text-gray-400',
                )}
              >
                {text('All', 'الكل')}
              </button>
              <button
                type="button"
                onClick={() => update('status', 'open')}
                className={cn(
                  'flex-1 py-1 text-center rounded-lg transition-all cursor-pointer',
                  filters.status === 'open'
                    ? 'bg-white dark:bg-gray-900 text-emerald-600 dark:text-emerald-400 shadow-2xs font-bold'
                    : 'text-gray-500 dark:text-gray-400',
                )}
              >
                {text('Open', 'مفتوحة')}
              </button>
              <button
                type="button"
                onClick={() => update('status', 'closed')}
                className={cn(
                  'flex-1 py-1 text-center rounded-lg transition-all cursor-pointer',
                  filters.status === 'closed'
                    ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-2xs font-bold'
                    : 'text-gray-500 dark:text-gray-400',
                )}
              >
                {text('Closed', 'مغلقة')}
              </button>
            </div>
          </div>

          {/* Threads list */}
          <div className="flex-1 overflow-y-auto divide-y divide-gray-100/80 dark:divide-gray-800/80">
            <DataState {...resource} empty={!resource.data?.threads.length} retry={reload} />

            {resource.data?.threads.map((thread) => {
              const isSelected = active?.id === thread.id;
              const ch = channelConfig[thread.channel];
              return (
                <button
                  key={thread.id}
                  type="button"
                  aria-label={`${thread.contactName} ${ch.label}`}
                  aria-describedby={`inbox-thread-preview-${thread.id}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setParams({ ...(leadId ? { leadId } : {}), thread: thread.id });
                    setMobileChatOpen(true);
                  }}
                  className={cn(
                    'w-full text-start p-3.5 flex items-start gap-3 transition-colors cursor-pointer select-none',
                    isSelected
                      ? 'bg-blue-50/70 dark:bg-blue-950/40 border-s-4 border-blue-600'
                      : 'hover:bg-gray-50/80 dark:hover:bg-gray-800/40 border-s-4 border-transparent',
                  )}
                >
                  {/* Avatar with Status Dot */}
                  <div className="relative shrink-0">
                    <ContactAvatar
                      name={thread.contactName}
                      avatarUrl={thread.customerAvatar}
                      className="h-10 w-10 rounded-2xl"
                    />
                    <span
                      className={cn(
                        'absolute -bottom-0.5 -end-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-gray-900',
                        thread.status === 'open' ? 'bg-emerald-500' : 'bg-gray-400',
                      )}
                    />
                  </div>

                  {/* Thread details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <strong
                        className="text-xs font-bold text-gray-900 dark:text-white truncate"
                        dir="auto"
                      >
                        {thread.contactName}
                      </strong>
                      <time className="text-[10px] text-gray-400 shrink-0">
                        {formatThreadTime(thread.lastMessageAt)}
                      </time>
                    </div>

                    <div className="flex items-center gap-1.5 mb-1">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border',
                          ch.badge,
                        )}
                      >
                        <ChannelIcon
                          channel={thread.channel}
                          className="h-2.5 w-2.5 shrink-0"
                          colored
                        />
                        <span>{ch.label}</span>
                      </span>
                      {thread.customerId && (
                        <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 bidi-isolate">
                          {thread.customerReference || `TN-CU-${thread.customerId}`}
                        </span>
                      )}
                    </div>

                    <p
                      id={`inbox-thread-preview-${thread.id}`}
                      className="text-xs text-gray-500 dark:text-gray-400 truncate leading-relaxed"
                      dir="auto"
                    >
                      {thread.lastMessageBody ? (
                        <>
                          {thread.lastMessageDirection === 'outgoing' && (
                            <span className="text-gray-400 dark:text-gray-500">
                              {isRTL ? 'أنت: ' : 'You: '}
                            </span>
                          )}
                          {thread.lastMessageBody}
                        </>
                      ) : (
                        <span className="italic text-gray-400">
                          {text('No messages yet', 'لا توجد رسائل')}
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Unread badge */}
                  {thread.unread > 0 && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-blue-600 text-white font-bold text-[10px] shadow-xs">
                      {thread.unread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Pagination */}
          {resource.data && resource.data.total > resource.data.pageSize && (
            <Pagination
              compact
              page={page}
              pageSize={resource.data.pageSize}
              total={resource.data.total}
              onPage={(next) => setPage(next)}
            />
          )}
        </section>

        {/* Middle Pane: Chat Workspace */}
        <section
          className={cn(
            'flex flex-col flex-1 min-w-0 bg-white dark:bg-gray-900 border-e border-gray-100 dark:border-gray-800 p-4 lg:p-5',
            !mobileChatOpen && 'hidden lg:flex',
          )}
        >
          <DataState {...threadResource} retry={threadResource.reload} />

          {active ? (
            <StaffConversation
              key={active.id}
              thread={active}
              onBack={() => setMobileChatOpen(false)}
              afterChange={() => {
                reload();
                threadResource.reload();
              }}
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-gray-400">
              <div className="h-16 w-16 rounded-3xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-blue-600 dark:text-blue-400 mb-4 shadow-xs">
                <MessagesSquare className="h-8 w-8" />
              </div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1">
                {text('Select a conversation', 'اختر محادثة')}
              </h3>
              <p className="text-xs text-gray-500 max-w-sm leading-relaxed">
                {text(
                  'Choose a customer conversation from the list to view full history, read messages, and reply.',
                  'اختر محادثة عميل من القائمة الجانبية لقراءة الرسائل والرد ومتابعة التفاصيل.',
                )}
              </p>
            </div>
          )}
        </section>

        {/* Right Pane: Customer & Conversation Inspector (Desktop) */}
        {active && (
          <aside className="hidden xl:flex flex-col p-5 bg-slate-50/40 dark:bg-gray-950/30 space-y-5 overflow-y-auto">
            {/* Customer card */}
            <div className="text-center p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-2xs">
              <ContactAvatar
                name={active.contactName}
                avatarUrl={active.customerAvatar}
                className="mx-auto h-16 w-16 rounded-3xl shadow-md mb-3 border-2 border-white dark:border-gray-800"
              />
              <h4 className="font-bold text-sm text-gray-900 dark:text-white" dir="auto">
                {active.contactName}
              </h4>
              <p className="text-xs text-gray-400 mt-0.5">
                {active.customerEmail || text('Customer', 'عميل')}
              </p>
              {active.customerPhone && (
                <p className="text-xs text-gray-400 mt-0.5" dir="ltr">
                  {active.customerPhone}
                </p>
              )}

              {active.customerId && (
                <div className="mt-3">
                  <Link
                    to={`/customers/${active.customerId}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 text-xs font-bold hover:bg-blue-100 transition-colors"
                  >
                    <User size={13} />
                    <span>{text('View Customer File', 'ملف العميل')}</span>
                    <ExternalLink size={11} />
                  </Link>
                </div>
              )}
            </div>

            {/* Conversation Facts */}
            <div className="space-y-3 rounded-2xl bg-white dark:bg-gray-900 p-4 border border-gray-100 dark:border-gray-800 text-xs">
              <h5 className="font-bold text-gray-900 dark:text-white text-xs mb-2">
                {text('Conversation Details', 'تفاصيل المحادثة')}
              </h5>

              <div className="flex justify-between items-center py-1 border-b border-gray-100 dark:border-gray-800">
                <span className="text-gray-400">{text('Channel', 'القناة')}</span>
                <span className="font-semibold text-gray-800 dark:text-gray-200 capitalize flex items-center gap-1.5">
                  <ChannelIcon channel={active.channel} className="h-3.5 w-3.5 shrink-0" colored />
                  <span>{channelConfig[active.channel]?.label ?? active.channel}</span>
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-gray-100 dark:border-gray-800">
                <span className="text-gray-400">{text('Status', 'الحالة')}</span>
                <span
                  className={cn(
                    'font-bold px-2 py-0.5 rounded-md text-[10px]',
                    active.status === 'open'
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
                  )}
                >
                  {active.status === 'open' ? text('Open', 'مفتوحة') : text('Closed', 'مغلقة')}
                </span>
              </div>

              {active.quotationId && (
                <div className="pt-2">
                  <span className="text-gray-400 block mb-1">
                    {text('Linked Quotation', 'الكوتيشن المرتبط')}
                  </span>
                  <Link
                    to={`/quotations/${active.quotationId}`}
                    className="inline-flex items-center gap-1.5 text-blue-600 hover:underline font-bold text-xs"
                  >
                    <FileText size={13} />
                    <span>{text('Open Quotation', 'فتح الكوتيشن')}</span>
                  </Link>
                </div>
              )}
            </div>

            {/* CRM Link Controls for social threads */}
            {active.channel !== 'web' && (
              <div className="space-y-3 rounded-2xl bg-white dark:bg-gray-900 p-4 border border-gray-100 dark:border-gray-800">
                <h5 className="font-bold text-gray-900 dark:text-white text-xs">
                  {text('Link CRM Record', 'ربط بسجل CRM')}
                </h5>
                <InboxCrmLink
                  kind="lead"
                  threadId={active.id}
                  recordId={active.leadId}
                  previousId={active.leadId}
                  allowEdit={!active.directCustomerId}
                  onSaved={() => {
                    reload();
                    threadResource.reload();
                  }}
                />
                <InboxCrmLink
                  kind="customer"
                  threadId={active.id}
                  recordId={active.customerId}
                  previousId={active.directCustomerId}
                  onSaved={() => {
                    reload();
                    threadResource.reload();
                  }}
                />
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

function StaffConversation({
  thread,
  onBack,
  afterChange,
}: {
  thread: InboxThread;
  onBack: () => void;
  afterChange: () => void;
}) {
  const { text } = useQuotationText();
  const { csrfToken } = useAuth();
  const { id } = thread;
  const [statusChange, setStatusChange] = useState<typeof thread.status | null>(null);
  const [confirmToggleOpen, setConfirmToggleOpen] = useState(false);
  const [error, setError] = useState('');
  const [changing, setChanging] = useState(false);

  const read = useCallback(
    (before?: string) =>
      apiRequest<History>(`/inbox/${id}/messages${before ? `?before=${before}` : ''}`),
    [id],
  );

  const send = useCallback(
    (body: string, requestKey: string) =>
      apiRequest<{ delivery: string }>(`/inbox/${id}/messages`, {
        method: 'POST',
        csrfToken: csrfToken ?? undefined,
        body: { body, requestKey },
      }),
    [csrfToken, id],
  );

  async function update(patch: { status?: typeof thread.status; readThrough?: string }) {
    await apiRequest(`/inbox/${id}`, {
      method: 'PATCH',
      csrfToken: csrfToken ?? undefined,
      body: patch,
    });
    if (patch.status) setStatusChange(patch.status);
    afterChange();
  }

  async function toggle() {
    setError('');
    setChanging(true);
    try {
      await update({ status: (statusChange ?? thread.status) === 'open' ? 'closed' : 'open' });
    } catch {
      setError(
        text('Could not update the conversation. Try again.', 'تعذّر تحديث المحادثة. حاول تاني.'),
      );
    } finally {
      setChanging(false);
    }
  }

  const closed = (statusChange ?? thread.status) === 'closed';

  return (
    <div className="flex flex-col h-full min-w-0">
      {/* Chat Room Header */}
      <header className="mb-4 pb-3.5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="lg:hidden p-1.5 rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
            aria-label={text('Back to list', 'العودة للقائمة')}
          >
            <ArrowLeft size={18} />
          </button>
          <ContactAvatar
            name={thread.contactName}
            avatarUrl={thread.customerAvatar}
            className="h-10 w-10 rounded-2xl shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-sm text-gray-900 dark:text-white truncate" dir="auto">
                {thread.contactName}
              </h2>
              <span
                className={cn(
                  'px-2 py-0.5 rounded-md font-bold text-[10px]',
                  closed
                    ? 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                    : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400',
                )}
              >
                {closed ? text('Closed', 'مغلقة') : text('Open', 'مفتوحة')}
              </span>
            </div>
            <p className="text-[11px] text-gray-400 truncate flex items-center gap-1.5">
              <ChannelIcon channel={thread.channel} className="h-3 w-3 shrink-0" colored />
              <span>
                {thread.customerEmail ||
                  thread.customerPhone ||
                  text('Conversation thread', 'محادثة')}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {thread.quotationId && (
            <Link
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40"
              to={`/quotations/${thread.quotationId}`}
            >
              <FileText size={13} />
              <span className="hidden sm:inline">{text('Open quotation', 'فتح الكوتيشن')}</span>
            </Link>
          )}

          <Button
            variant="outline"
            size="sm"
            loading={changing}
            onClick={() => setConfirmToggleOpen(true)}
            className="text-xs rounded-xl font-bold flex items-center gap-1.5"
          >
            {closed ? (
              <>
                <RotateCcw size={13} />
                <span>{text('Reopen', 'إعادة فتح')}</span>
              </>
            ) : (
              <>
                <Archive size={13} />
                <span>{text('Close', 'إغلاق')}</span>
              </>
            )}
          </Button>

          <ConfirmationModal
            isOpen={confirmToggleOpen}
            onClose={() => setConfirmToggleOpen(false)}
            onConfirm={() => {
              setConfirmToggleOpen(false);
              void toggle();
            }}
            title={
              closed
                ? text('Reopen conversation', 'إعادة فتح المحادثة')
                : text('Close conversation', 'إغلاق المحادثة')
            }
            message={
              closed
                ? text(
                    'Are you sure you want to reopen this conversation?',
                    'هل أنت متأكد من إعادة فتح هذه المحادثة؟',
                  )
                : text(
                    'Are you sure you want to close this conversation?',
                    'هل أنت متأكد من إغلاق هذه المحادثة؟',
                  )
            }
            variant={closed ? 'info' : 'warning'}
          />
        </div>
      </header>

      {error && (
        <p role="alert" className="mb-2 text-xs font-semibold text-rose-600">
          {error}
        </p>
      )}

      {/* Chat Messages and Composer */}
      <div className="flex-1 min-h-0 min-w-0 flex flex-col">
        <Conversation
          text={text}
          read={read}
          send={send}
          closed={closed}
          maxLength={thread.channel === 'web' ? 4000 : 1000}
          onRead={thread.unread ? (readThrough) => update({ readThrough }) : undefined}
        />
      </div>
    </div>
  );
}
