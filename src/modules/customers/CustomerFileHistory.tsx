import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import type {
  CustomerFilePage,
  CustomerFileSection,
} from '../../../shared/crm/customer-file.contracts';
import { formatFinanceMoney } from '../../../shared/finance/money';
import { DataState } from '../../components/ui/DataState';
import { getQuotationStatusVariant } from '../quotations/quotationStatus';
import { StatusBadge, type BadgeVariant } from '../../components/ui/StatusBadge';
import { Pagination } from '../../components/ui/Pagination';
import { TableIndexHeader, TableIndexCell } from '../../components/ui/TableHeaderCell';
import { useApiResource } from '../../lib/http/useApiResource';
import { getIntlLocale } from '../../localization/config';
import { formatDate, formatDateTime, formatNumber } from '../../utils/format';
import { auditLabel } from '../audit/audit.format';
import { crmLabel } from '../crm/crm.labels';
import { useQuotationText } from '../quotations/quotation.labels';

const labels: Record<string, [string, string]> = {
  lead: ['Lead', 'ليد'],
  customer: ['Customer', 'عميل'],
  quotation: ['Quotation', 'كوتيشن'],
  booking: ['Booking', 'حجز'],
  email: ['Email', 'بريد إلكتروني'],
  message: ['Chat', 'محادثة'],
  payment: ['Payment', 'دفعة'],
  invoice: ['Invoice', 'فاتورة'],
  incoming: ['Incoming', 'واردة'],
  outgoing: ['Outgoing', 'صادرة'],
  received: ['Received', 'تم الاستلام'],
  sent: ['Sent', 'تم الإرسال'],
  delivered: ['Delivered', 'تم التسليم'],
  read: ['Read', 'مقروءة'],
  sending: ['Sending', 'جارٍ الإرسال'],
  failed: ['Failed', 'فشل'],
  unknown: ['Unconfirmed', 'غير مؤكد'],
  pending: ['Pending', 'معلق'],
  confirmed: ['Confirmed', 'مؤكد'],
  completed: ['Completed', 'مكتمل'],
  cancelled: ['Cancelled', 'ملغى'],
  verified: ['Verified', 'مؤكد'],
  issued: ['Issued', 'صادرة'],
  void: ['Void', 'ملغى'],
  customer_receipt: ['Receipt', 'تحصيل'],
  customer_refund: ['Refund', 'رد مبلغ'],
  invoice_recorded: ['Invoice recorded', 'تم تسجيل فاتورة'],
  link_created: ['Share link created', 'تم إنشاء رابط مشاركة'],
  link_revoked: ['Share link revoked', 'تم إلغاء رابط المشاركة'],
};

const tones: Record<string, BadgeVariant> = {
  cancelled: 'rose',
  failed: 'rose',
  void: 'rose',
  declined: 'rose',
  verified: 'emerald',
  confirmed: 'blue',
  completed: 'emerald',
  delivered: 'emerald',
  read: 'emerald',
  issued: 'emerald',
  pending: 'amber',
  sending: 'amber',
  unknown: 'amber',
};

const rowLink =
  'rounded font-semibold text-blue-700 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 dark:text-blue-300';

interface TableRow {
  key: string;
  cells: ReactNode[];
}
type Copy = ReturnType<typeof useQuotationText>;

function historyTable(data: CustomerFilePage, copy: Copy) {
  const { t, text, label, locale, isRTL } = copy;
  const named = (value: string) => (labels[value] ? text(...labels[value]) : label(value));
  const date = (value: string | null) => (value ? <bdi>{formatDate(value, { locale })}</bdi> : '—');
  const time = (value: string | null) =>
    value ? <bdi>{formatDateTime(value, { locale })}</bdi> : '—';
  const money = (amount: string, currency: string) => (
    <bdi className="whitespace-nowrap">
      {formatFinanceMoney(amount, currency, getIntlLocale(locale))} · {currency}
    </bdi>
  );
  const badge = (status: string, name = named(status)) => (
    <StatusBadge variant={tones[status] ?? 'blue'}>{name}</StatusBadge>
  );
  const reference = (path: string, name: string) => (
    <Link className={rowLink} to={path}>
      <bdi>{name}</bdi>
    </Link>
  );
  const status = text('Status', 'الحالة');
  const createdAt = text('Recorded at', 'تاريخ التسجيل');
  const rows = <Row extends { id: string }>(
    records: Row[],
    cells: (row: Row) => ReactNode[],
  ): TableRow[] => records.map((row) => ({ key: row.id, cells: cells(row) }));

  switch (data.section) {
    case 'timeline':
      return {
        headers: [
          createdAt,
          text('Type', 'النوع'),
          text('Activity', 'النشاط'),
          text('Reference', 'المرجع'),
          text('By', 'بواسطة'),
        ],
        rows: rows(data.rows, (row) => [
          time(row.createdAt),
          badge(row.category),
          row.category === 'email' && row.event === 'sent'
            ? text('Accepted by mail server', 'قبله خادم البريد')
            : labels[row.event]
              ? named(row.event)
              : auditLabel(row.event, t),
          <bdi>{row.reference || '—'}</bdi>,
          row.operator || '—',
        ]),
      };
    case 'leads':
      return {
        headers: [
          text('Lead', 'الليد'),
          text('Source', 'المصدر'),
          status,
          text('Assigned to', 'المسؤول'),
          createdAt,
          text('Converted at', 'تاريخ التحويل'),
        ],
        rows: rows(data.rows, (row) => [
          <div>
            <bdi>{row.name}</bdi>
            <div className="text-xs">
              {reference(`/leads/${row.id}`, row.referenceCode || `TN-LD-${row.id}`)}
            </div>
          </div>,
          crmLabel(row.source, isRTL),
          <div className="flex flex-wrap gap-1">
            {badge(row.status, crmLabel(row.status, isRTL))}
            {row.archivedAt && <StatusBadge>{text('Archived', 'مؤرشف')}</StatusBadge>}
          </div>,
          row.assignedName || '—',
          time(row.createdAt),
          time(row.convertedAt),
        ]),
      };
    case 'quotations':
      return {
        headers: [
          text('Quotation', 'الكوتيشن'),
          text('Revision', 'النسخة'),
          status,
          text('Share links', 'روابط المشاركة'),
          text('Email accepted at', 'وقت قبول إرسال البريد'),
          createdAt,
        ],
        rows: data.rows.map((row) => ({
          key: `${row.id}:${row.version}`,
          cells: [
            <div>
              {reference(`/quotations/${row.id}?version=${row.version}`, row.reference)}
              <div className="text-xs" dir="auto">
                {(isRTL ? row.titleAr || row.titleEn : row.titleEn || row.titleAr) || '—'}
              </div>
            </div>,
            formatNumber(row.version, { locale }),
            row.status ? (
              <StatusBadge variant={getQuotationStatusVariant(row.status)}>
                {label(row.status)}
              </StatusBadge>
            ) : (
              <StatusBadge>{text('Previous revision', 'نسخة سابقة')}</StatusBadge>
            ),
            formatNumber(row.sharedLinks, { locale }),
            row.lastSentAt
              ? time(row.lastSentAt)
              : text('No accepted email recorded', 'لا يوجد بريد مقبول للإرسال'),
            time(row.createdAt),
          ],
        })),
      };
    case 'bookings':
      return {
        headers: [
          text('Booking', 'الحجز'),
          text('Quotation', 'الكوتيشن'),
          status,
          text('Travel dates', 'مواعيد الرحلة'),
          text('Booking value', 'قيمة الحجز'),
          createdAt,
        ],
        rows: rows(data.rows, (row) => [
          reference(`/bookings/${row.id}`, row.reference),
          row.bookingSource === 'catalogue' ? (
            text('From Catalogue', 'من الكتالوج')
          ) : (
            <span>
              <bdi>{row.quotationReference}</bdi> · {text('v', 'نسخة ')}
              {formatNumber(row.quotationVersion, { locale })}
            </span>
          ),
          badge(row.status),
          <span className="whitespace-nowrap">
            {date(row.startDate)}
            {row.endDate && <> – {date(row.endDate)}</>}
          </span>,
          money(row.amount, row.currency),
          time(row.createdAt),
        ]),
      };
    case 'payments':
      return {
        headers: [
          text('Booking', 'الحجز'),
          text('Transaction', 'المعاملة'),
          status,
          text('Amount', 'المبلغ'),
          text('Method', 'الطريقة'),
          text('Reference', 'المرجع'),
          text('Settled on', 'تاريخ التسوية'),
          createdAt,
        ],
        rows: rows(data.rows, (row) => [
          <bdi>{row.bookingReference}</bdi>,
          named(row.purpose),
          badge(row.status),
          money(row.amount, row.currency),
          row.method,
          <bdi>{row.reference || '—'}</bdi>,
          date(row.settledOn),
          time(row.createdAt),
        ]),
      };
    case 'invoices':
      return {
        headers: [
          text('Invoice', 'الفاتورة'),
          text('Booking', 'الحجز'),
          status,
          text('Amount', 'المبلغ'),
          text('Due on', 'الاستحقاق'),
          createdAt,
        ],
        rows: rows(data.rows, (row) => [
          reference(
            `/finance/invoices/${row.id}`,
            row.number ?? `${text('Draft', 'مسودة')} #${row.id}`,
          ),
          <bdi>{row.bookingReference || '—'}</bdi>,
          badge(row.status),
          money(row.amount, row.currency),
          date(row.dueOn),
          time(row.createdAt),
        ]),
      };
    case 'inbox':
      return {
        headers: [
          text('Message', 'الرسالة'),
          text('Channel', 'القناة'),
          text('Direction', 'الاتجاه'),
          status,
          createdAt,
        ],
        rows: rows(data.rows, (row) => [
          <div className="min-w-48 max-w-xl whitespace-pre-wrap break-words" dir="auto">
            {row.body}
          </div>,
          reference(`/inbox?thread=${row.threadId}`, t(`inbox.channels.${row.channel}`)),
          named(row.direction),
          badge(row.delivery),
          time(row.createdAt),
        ]),
      };
    case 'emails':
      return {
        headers: [
          text('Subject', 'الموضوع'),
          text('Recipient', 'المستلم'),
          text('Quotation revision', 'نسخة الكوتيشن'),
          status,
          createdAt,
          text('Finished at', 'وقت انتهاء المحاولة'),
        ],
        rows: rows(data.rows, (row) => [
          <span className="break-words" dir="auto">
            {row.subject}
          </span>,
          <bdi>{row.recipient}</bdi>,
          <span>
            <bdi>{row.quotationReference}</bdi> · {formatNumber(row.quotationVersion, { locale })}
          </span>,
          badge(
            row.status,
            row.status === 'sent' ? text('Accepted by mail server', 'قبله خادم البريد') : undefined,
          ),
          time(row.createdAt),
          time(row.finishedAt),
        ]),
      };
  }
}

function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (!node) return '';
  if (Array.isArray(node)) return node.map(extractText).join(' ');
  if (typeof node === 'object' && 'props' in node && node.props) {
    return extractText((node.props as { children?: ReactNode }).children);
  }
  return '';
}

export function CustomerFileHistory({
  customerId,
  section,
  page: propPage,
  title,
}: {
  customerId: string;
  section: CustomerFileSection;
  page?: number;
  title: string;
}) {
  const copy = useQuotationText();
  const { isRTL } = copy;
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');

  const urlPage = Number(searchParams.get('page'));
  const page = Number.isInteger(urlPage) && urlPage >= 1 ? urlPage : (propPage ?? 1);
  const urlPageSize = Number(searchParams.get('pageSize'));
  const pageSize = [10, 20, 30, 40, 50].includes(urlPageSize) ? urlPageSize : 10;

  const resource = useApiResource<CustomerFilePage>(
    `/crm/customers/${customerId}/file/${section}?page=${page}&pageSize=${pageSize}`,
  );
  const data = resource.error ? null : resource.data;
  const table = data?.rows.length ? historyTable(data, copy) : null;

  const handlePage = (nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(nextPage));
    setSearchParams(next, { replace: true });
  };

  const handlePageSize = (nextSize: number) => {
    const next = new URLSearchParams(searchParams);
    next.set('pageSize', String(nextSize));
    next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const rows = table?.rows ?? [];
  const query = searchQuery.trim().toLowerCase();
  const displayedRows = query
    ? rows.filter((row) =>
        row.cells.some((cell) => extractText(cell).toLowerCase().includes(query)),
      )
    : rows;
  const totalCount = query ? displayedRows.length : (data?.total ?? 0);

  return (
    <section aria-labelledby="customer-file-section" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 id="customer-file-section" className="text-lg font-bold text-slate-900 dark:text-white">
          {title}
        </h2>
        {Boolean(data?.rows.length || searchQuery) && (
          <div className="relative w-full sm:w-64">
            <Search
              size={15}
              className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isRTL ? 'بحث في السجلات...' : 'Search records...'}
              className="w-full ps-9 pe-8 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500 transition-all shadow-2xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>
        )}
      </div>

      {table && displayedRows.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <table aria-labelledby="customer-file-section" className="table-premium w-full">
            <thead>
              <tr>
                <TableIndexHeader />
                {table.headers.map((heading) => (
                  <th key={heading} scope="col">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {displayedRows.map((row, index) => (
                <tr key={row.key}>
                  <TableIndexCell index={index} page={page} pageSize={pageSize} />
                  {row.cells.map((cell, cIdx) => (
                    <td key={table.headers[cIdx]}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {searchQuery && displayedRows.length === 0 && table && (
        <div className="p-8 text-center text-sm text-slate-500 bg-slate-50/50 dark:bg-slate-800/20 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
          {isRTL ? 'لا توجد نتائج مطابقة للبحث' : 'No matching records found'}
        </div>
      )}

      <DataState {...resource} empty={data?.rows.length === 0} retry={resource.reload} />

      {data && totalCount > 0 && (
        <div className="pt-2">
          <Pagination
            page={page}
            pageSize={pageSize}
            total={totalCount}
            onPage={handlePage}
            onPageSize={handlePageSize}
            pageSizeOptions={[10, 20, 30, 50]}
            showPageSize={true}
            cardFooter={true}
          />
        </div>
      )}
    </section>
  );
}
