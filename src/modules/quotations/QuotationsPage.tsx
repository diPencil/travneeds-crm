import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText,
  Plus,
  CheckCircle2,
  Send,
  CalendarClock,
  ClipboardList,
  Eye,
  Pencil,
  Download,
  XCircle,
  Clock3,
} from 'lucide-react';
import type {
  QuotationDirectory,
  QuotationSummary,
} from '../../../shared/quotations/quotation.contracts';
import { quotationTypes, quotationStatuses } from '../../../shared/quotations/quotation.contracts';
import { formatFinanceMoney } from '../../../shared/finance/money';
import { useApiResource } from '../../lib/http/useApiResource';
import { useToastContext } from '../../hooks/useToastContext';
import { apiRequest, ApiError } from '../../lib/http/api';
import { downloadQuotationPdf } from './quotation.api';
import { useCsvExport } from '../../hooks/useCsvExport';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { StatCard } from '../../components/ui/StatCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DataState } from '../../components/ui/DataState';
import { Pagination } from '../../components/ui/Pagination';
import {
  TableHeaderCell,
  TableIndexHeader,
  TableIndexCell,
} from '../../components/ui/TableHeaderCell';
import { useTableSort } from '../../hooks/useTableSort';
import { useQuotationText } from './quotation.labels';

export function QuotationsPage() {
  const { text, label, isRTL } = useQuotationText();
  const navigate = useNavigate();
  const toast = useToastContext();
  const exportCsv = useCsvExport();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [query, setQuery] = useState({
    search: '',
    status: '',
    type: '',
    page: '1',
    pageSize: '50',
  });
  const resource = useApiResource<QuotationDirectory>('/quotations?' + new URLSearchParams(query));
  const data = resource.error ? null : resource.data;

  async function handleExport() {
    setExporting(true);
    setExportError('');
    try {
      const exportParams = new URLSearchParams({
        ...query,
        exportAll: 'true',
      });
      const res = await apiRequest<QuotationDirectory>(`/quotations?${exportParams.toString()}`);
      const rows = [
        [
          isRTL ? 'المرجع' : 'Reference',
          isRTL ? 'العميل' : 'Customer',
          isRTL ? 'العنوان' : 'Title',
          isRTL ? 'النوع' : 'Type',
          isRTL ? 'الحالة' : 'Status',
          isRTL ? 'العملة' : 'Currency',
          isRTL ? 'الإجمالي' : 'Total',
          isRTL ? 'صالح حتى' : 'Valid Until',
          isRTL ? 'الإصدار' : 'Version',
        ],
        ...res.quotations.map((q) => [
          q.reference,
          q.customerName,
          q.title[isRTL ? 'ar' : 'en'] || q.title[isRTL ? 'en' : 'ar'] || '',
          label(q.type),
          label(q.status),
          q.currency,
          q.total,
          q.validUntil,
          String(q.version),
        ]),
      ];
      exportCsv('quotations.csv', rows);
    } catch {
      setExportError(isRTL ? 'تعذر تصدير الكوتيشنات' : 'Could not export quotations');
    } finally {
      setExporting(false);
    }
  }
  const { sortKey, sortDirection, toggleSort, sortedItems } = useTableSort(
    data?.quotations ?? [],
    '',
    'asc',
    {
      title: (item) => item.title[isRTL ? 'ar' : 'en'] || item.title[isRTL ? 'en' : 'ar'] || '',
      total: (item) => Number(item.total) || 0,
    },
  );
  const icons = {
    total: FileText,
    draft: ClipboardList,
    ready: CheckCircle2,
    sent: Send,
    accepted: CheckCircle2,
    booked: CalendarClock,
    expired: Clock3,
    declined: XCircle,
  };
  const filter = (key: keyof typeof query, value: string) =>
    setQuery((previous) => ({ ...previous, page: '1', [key]: value }));

  async function handleDownloadPdf(item: QuotationSummary) {
    if (downloadingId) return;
    setDownloadingId(item.id);
    const lang = isRTL ? 'ar' : 'en';
    try {
      await downloadQuotationPdf(
        `/quotations/${item.id}/pdf?version=${item.version}&locale=${lang}`,
        `quotation-${item.reference}-${lang}.pdf`,
      );
      toast.success(
        isRTL ? 'تم بدء تحميل ملف PDF' : 'PDF download started',
        isRTL ? `عرض السعر ${item.reference}` : `Quotation ${item.reference}`,
      );
    } catch (error) {
      if (error instanceof ApiError && error.code === 'PDF_ENGINE_UNAVAILABLE') {
        toast.info(
          isRTL
            ? 'يرجى فتح الكوتيشن واستخدام خيار الطباعة لحفظ PDF'
            : 'Please open the quotation and choose Print to save as PDF',
        );
      } else {
        toast.error(
          isRTL ? 'تعذر تحميل ملف PDF' : 'Failed to download PDF',
          isRTL ? 'يرجى المحاولة مرة أخرى' : 'Please try again',
        );
      }
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="w-full pb-8 space-y-6">
      <PageHeader
        title={text('Quotations', 'الكوتيشنات')}
        description={text(
          'Customer proposals, trip plans and hotel stays in one workflow.',
          'عروض أسعار العملاء وبرامج الرحلات والإقامات الفندقية في مسار واحد.',
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              className="bg-white/10 text-white border-transparent hover:bg-white/20"
              disabled={!data || Boolean(resource.error)}
              loading={exporting}
              title={text('Export all matching quotations', 'تصدير كل الكوتيشنات المطابقة')}
              onClick={handleExport}
            >
              <Download size={16} />
              {text('Export', 'تصدير')}
            </Button>
            <Button
              className="bg-white text-blue-600 hover:bg-gray-50"
              onClick={() => navigate('/quotations/new')}
            >
              <Plus size={16} />
              {text('New Quotation', 'كوتيشن جديد')}
            </Button>
          </div>
        }
      />
      {exportError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {exportError}
        </div>
      )}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {(Object.keys(icons) as (keyof typeof icons)[]).map((key) => (
          <StatCard
            key={key}
            label={key === 'total' ? text('Total Quotations', 'إجمالي الكوتيشنات') : label(key)}
            value={data?.metrics[key] ?? '—'}
            icon={icons[key]}
          />
        ))}
      </div>
      <div className="bg-white dark:bg-gray-900 rounded-3xl p-5 grid md:grid-cols-[1fr_220px_220px] gap-4">
        <Input
          aria-label={text('Search quotations', 'بحث الكوتيشنات')}
          placeholder={text(
            'Search reference, title or customer...',
            'ابحث بالرقم أو العنوان أو العميل...',
          )}
          value={query.search}
          onChange={(event) => filter('search', event.target.value)}
        />
        <Select
          aria-label={text('Status', 'الحالة')}
          value={query.status}
          onChange={(event) => filter('status', event.target.value)}
        >
          <option value="">{text('All statuses', 'كل الحالات')}</option>
          {quotationStatuses.map((status) => (
            <option key={status} value={status}>
              {label(status)}
            </option>
          ))}
        </Select>
        <Select
          aria-label={text('Trip type', 'نوع الرحلة')}
          value={query.type}
          onChange={(event) => filter('type', event.target.value)}
        >
          <option value="">{text('All trip types', 'كل أنواع الرحلات')}</option>
          {quotationTypes.map((type) => (
            <option key={type} value={type}>
              {label(type)}
            </option>
          ))}
        </Select>
      </div>
      <div className="table-container">
        <table className="table-premium">
          <thead>
            <tr>
              <TableIndexHeader />
              <TableHeaderCell
                sortable
                active={sortKey === 'reference'}
                direction={sortDirection}
                onSort={() => toggleSort('reference')}
              >
                {text('Quotation', 'الكوتيشن')}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'customerName'}
                direction={sortDirection}
                onSort={() => toggleSort('customerName')}
              >
                {text('Customer', 'العميل')}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'type'}
                direction={sortDirection}
                onSort={() => toggleSort('type')}
              >
                {text('Trip type', 'نوع الرحلة')}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'total'}
                direction={sortDirection}
                onSort={() => toggleSort('total')}
              >
                {text('Total', 'الإجمالي')}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'validUntil'}
                direction={sortDirection}
                onSort={() => toggleSort('validUntil')}
              >
                {text('Validity', 'الصلاحية')}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'status'}
                direction={sortDirection}
                onSort={() => toggleSort('status')}
              >
                {text('Status', 'الحالة')}
              </TableHeaderCell>
              <th>{text('Actions', 'الإجراءات')}</th>
            </tr>
          </thead>
          <tbody>
            {sortedItems.map((item, index) => (
              <tr key={item.id}>
                <TableIndexCell index={index} page={data?.page} pageSize={data?.pageSize} />
                <td>
                  <Link className="font-bold text-blue-600" to={`/quotations/${item.id}`}>
                    <bdi>{item.reference}</bdi>
                  </Link>
                  <p className="text-sm mt-1">
                    {item.title[isRTL ? 'ar' : 'en'] || item.title[isRTL ? 'en' : 'ar'] || '—'}
                  </p>
                </td>
                <td>{item.customerName || '—'}</td>
                <td>{label(item.type)}</td>
                <td className="font-bold">
                  <bdi>
                    {formatFinanceMoney(item.total, item.currency, isRTL ? 'ar-EG' : 'en-US')}
                  </bdi>
                </td>
                <td>
                  <bdi>{item.validUntil || '—'}</bdi>
                </td>
                <td>
                  <StatusBadge
                    variant={
                      item.status === 'booked' || item.status === 'accepted'
                        ? 'emerald'
                        : item.status === 'declined' || item.status === 'expired'
                          ? 'rose'
                          : 'blue'
                    }
                  >
                    {label(item.status)}
                  </StatusBadge>
                </td>
                <td>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`${text('View', 'عرض')} ${item.reference}`}
                      title={text('View details', 'عرض التفاصيل')}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/quotations/${item.id}`);
                      }}
                    >
                      <Eye size={16} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`${text('Edit', 'تعديل')} ${item.reference}`}
                      title={
                        item.status === 'booked'
                          ? text(
                              'Booked quotations cannot be edited',
                              'لا يمكن تعديل عرض سعر محجوز',
                            )
                          : text('Edit quotation', 'تعديل الكوتيشن')
                      }
                      disabled={item.status === 'booked'}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (item.status !== 'booked') {
                          navigate(`/quotations/${item.id}/edit`);
                        }
                      }}
                    >
                      <Pencil size={16} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`${text('Download PDF', 'تحميل PDF')} ${item.reference}`}
                      title={text('Download PDF', 'تحميل PDF')}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDownloadPdf(item);
                      }}
                      disabled={downloadingId === item.id}
                    >
                      <Download
                        size={16}
                        className={downloadingId === item.id ? 'animate-pulse' : ''}
                      />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <DataState {...resource} empty={!data?.quotations.length} retry={resource.reload} />
      </div>
      {data && (
        <Pagination
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          onPage={(next) => filter('page', String(next))}
          onPageSize={(size) => filter('pageSize', String(size))}
        />
      )}
    </div>
  );
}
