import { useEffect, useState } from 'react';
import { Search, Printer, X, Eye } from 'lucide-react';
import { usePortal } from './usePortal';
import { useLocale } from '../../localization/useLocale';
import { Card, CardContent } from '../../components/ui/Card';
import { getQuotationStatusVariant } from '../quotations/quotationStatus';
import { useQuotationText } from '../quotations/quotation.labels';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Pagination } from '../../components/ui/Pagination';
import { usePagination } from '../../hooks/usePagination';
import type {
  PortalQuotationRecord,
  PortalQuotationDetail,
} from '../../../shared/portal/portal.contracts';

export function PortalQuotationsPage() {
  const { label: quotationLabel } = useQuotationText();
  const { portalFetch } = usePortal();
  const { isRTL } = useLocale();
  const [quotations, setQuotations] = useState<PortalQuotationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedQuote, setSelectedQuote] = useState<PortalQuotationDetail | null>(null);
  const [fetchingDetail, setFetchingDetail] = useState(false);

  useEffect(() => {
    portalFetch<PortalQuotationRecord[]>('/quotations')
      .then((data) => setQuotations(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [portalFetch]);

  const viewQuote = async (id: string) => {
    setFetchingDetail(true);
    try {
      const data = await portalFetch<PortalQuotationDetail>(`/quotations/${id}`);
      setSelectedQuote(data);
    } catch {
      // ignore
    } finally {
      setFetchingDetail(false);
    }
  };

  const filtered = quotations.filter((q) => {
    const term = search.toLowerCase();
    return q.reference.toLowerCase().includes(term) || q.title.toLowerCase().includes(term);
  });

  const pagination = usePagination(filtered, 10);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {isRTL ? 'عروض الأسعار والرحلات' : 'Quotations & Travel Proposals'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isRTL
              ? 'استعرض جميع عروض الأسعار والبرامج السياحية المقدمة لشركتك.'
              : 'Review all proposals and travel itineraries tailored for your company.'}
          </p>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs">
        <CardContent className="p-4 sm:p-5">
          <div className="relative">
            <Search className="absolute top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 start-4" />
            <Input
              aria-label={isRTL ? 'بحث في عروض الأسعار' : 'Search quotations'}
              placeholder={
                isRTL ? 'ابحث بالرقم المرجعي أو العنوان…' : 'Search by reference or title…'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 bg-slate-50 dark:bg-slate-950 border-0 rounded-2xl font-medium ps-11"
            />
          </div>
        </CardContent>
      </Card>

      {/* Quotations List Table */}
      <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 text-slate-500 text-xs uppercase tracking-wider font-bold">
                <th className="py-4 px-6 text-start">{isRTL ? 'الرقم المرجعي' : 'Reference'}</th>
                <th className="py-4 px-6 text-start">{isRTL ? 'عنوان الرحلة' : 'Trip Title'}</th>
                <th className="py-4 px-6 text-start">{isRTL ? 'نوع الرحلة' : 'Trip Type'}</th>
                <th className="py-4 px-6 text-start">{isRTL ? 'إجمالي السعر' : 'Total Price'}</th>
                <th className="py-4 px-6 text-start">{isRTL ? 'صالح حتى' : 'Validity'}</th>
                <th className="py-4 px-6 text-start">{isRTL ? 'الحالة' : 'Status'}</th>
                <th className="py-4 px-6 text-center">{isRTL ? 'الإجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    {isRTL ? 'جاري تحميل عروض الأسعار…' : 'Loading quotations…'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    {isRTL ? 'لم يتم العثور على أي عروض أسعار.' : 'No quotations found.'}
                  </td>
                </tr>
              ) : (
                pagination.pagedItems.map((q) => (
                  <tr
                    key={q.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-850/50 transition-colors"
                  >
                    <td className="py-4 px-6 font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                      {q.reference}
                    </td>
                    <td className="py-4 px-6 font-semibold text-slate-900 dark:text-slate-100 max-w-xs truncate">
                      {q.title}
                    </td>
                    <td className="py-4 px-6 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {q.tripType}
                    </td>
                    <td className="py-4 px-6 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {q.total ? `${q.total} ${q.currency}` : '—'}
                    </td>
                    <td className="py-4 px-6 text-slate-500 whitespace-nowrap">
                      {q.validUntil || '—'}
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap">
                      <StatusBadge variant={getQuotationStatusVariant(q.status)}>
                        {quotationLabel(q.status)}
                      </StatusBadge>
                    </td>
                    <td className="py-4 px-6 text-center whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void viewQuote(q.id)}
                        disabled={fetchingDetail}
                        className="rounded-xl border-slate-200 dark:border-slate-800 gap-1.5 font-semibold text-xs h-8 px-3"
                      >
                        <Eye size={14} />
                        <span>{isRTL ? 'عرض' : 'View'}</span>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > 0 && (
          <Pagination
            page={pagination.page}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onPage={pagination.setPage}
            onPageSize={pagination.setPageSize}
            pageSizeOptions={[5, 10, 20]}
            cardFooter
          />
        )}
      </Card>

      {/* Quotation Detail Modal */}
      {selectedQuote && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-scale-in">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  {isRTL ? 'تفاصيل عرض السعر' : 'Quotation Details'}
                </span>
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {selectedQuote.reference} — {selectedQuote.title}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  className="rounded-xl border-slate-200 dark:border-slate-800 gap-1.5 font-semibold text-xs"
                >
                  <Printer size={14} />
                  <span>{isRTL ? 'طباعة' : 'Print'}</span>
                </Button>
                <button
                  onClick={() => setSelectedQuote(null)}
                  className="h-9 w-9 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {/* Summary Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-xs text-slate-400 block mb-1">
                    {isRTL ? 'النوع' : 'Trip Type'}
                  </span>
                  <strong className="text-sm text-slate-800 dark:text-slate-200">
                    {selectedQuote.tripType}
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block mb-1">
                    {isRTL ? 'السعر الإجمالي' : 'Total Price'}
                  </span>
                  <strong className="text-sm font-bold text-blue-600 dark:text-blue-400">
                    {selectedQuote.total
                      ? `${selectedQuote.total} ${selectedQuote.currency}`
                      : 'On Request'}
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block mb-1">
                    {isRTL ? 'صلاحية العرض' : 'Valid Until'}
                  </span>
                  <strong className="text-sm text-slate-800 dark:text-slate-200">
                    {selectedQuote.validUntil || '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block mb-1">
                    {isRTL ? 'الحالة' : 'Status'}
                  </span>
                  <StatusBadge variant={getQuotationStatusVariant(selectedQuote.status)}>
                    {quotationLabel(selectedQuote.status)}
                  </StatusBadge>
                </div>
              </div>

              {/* Itinerary / Content Summary if available */}
              {selectedQuote.contentJson && (
                <div className="space-y-4">
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-2">
                    {isRTL ? 'ملخص برنامج الرحلة والخدمات' : 'Itinerary & Services Overview'}
                  </h4>
                  <div className="prose dark:prose-invert max-w-none text-sm text-slate-600 dark:text-slate-300">
                    <p>
                      {isRTL
                        ? 'عرض سعر رسمي ومفصل معتمد من شركة Travneeds. يتضمن خدمات الإقامة الفندقية، التنقلات، والجولات السياحية المذكورة في العقد.'
                        : 'Official comprehensive travel proposal provided by Travneeds CRM, covering planned accommodations, itineraries, and requested operational services.'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 flex justify-end">
              <Button
                variant="outline"
                onClick={() => setSelectedQuote(null)}
                className="rounded-2xl font-semibold text-xs px-5"
              >
                {isRTL ? 'إغلاق' : 'Close'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
