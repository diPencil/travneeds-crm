import { useEffect, useState } from 'react';
import { Search, Printer, X, Eye } from 'lucide-react';
import { usePortal } from './usePortal';
import { useLocale } from '../../localization/useLocale';
import { Card, CardContent } from '../../components/ui/Card';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Pagination } from '../../components/ui/Pagination';
import { usePagination } from '../../hooks/usePagination';
import type { PortalInvoiceRecord } from '../../../shared/portal/portal.contracts';

export function PortalInvoicesPage() {
  const { portalFetch } = usePortal();
  const { isRTL } = useLocale();
  const [invoices, setInvoices] = useState<PortalInvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<PortalInvoiceRecord | null>(null);
  const [fetchingDetail, setFetchingDetail] = useState(false);

  useEffect(() => {
    portalFetch<PortalInvoiceRecord[]>('/invoices')
      .then((data) => setInvoices(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [portalFetch]);

  const viewInvoice = async (idOrNum: string) => {
    setFetchingDetail(true);
    try {
      const data = await portalFetch<PortalInvoiceRecord>(`/invoices/${idOrNum}`);
      setSelectedInvoice(data);
    } catch {
      // ignore
    } finally {
      setFetchingDetail(false);
    }
  };

  const filtered = invoices.filter((inv) => {
    const term = search.toLowerCase();
    return inv.number.toLowerCase().includes(term);
  });

  const pagination = usePagination(filtered, 10);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {isRTL ? 'الفواتير الرسمية والمطالبات' : 'Itemized Customer Invoices'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isRTL
              ? 'متابعة جميع الفواتير الصادرة لشركتك وتفاصيل البنود والضرائب وحالات السداد.'
              : 'Review official invoices issued to your company, line items, and payment schedules.'}
          </p>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs">
        <CardContent className="p-4 sm:p-5">
          <div className="relative">
            <Search className="absolute top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 start-4" />
            <Input
              aria-label={isRTL ? 'بحث في الفواتير' : 'Search invoices'}
              placeholder={isRTL ? 'ابحث برقم الفاتورة…' : 'Search by invoice number…'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 bg-slate-50 dark:bg-slate-950 border-0 rounded-2xl font-medium ps-11"
            />
          </div>
        </CardContent>
      </Card>

      {/* Invoices List Table */}
      <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 text-slate-500 text-xs uppercase tracking-wider font-bold">
                <th className="py-4 px-6 text-start">{isRTL ? 'رقم الفاتورة' : 'Invoice #'}</th>
                <th className="py-4 px-6 text-start">{isRTL ? 'تاريخ الإصدار' : 'Issue Date'}</th>
                <th className="py-4 px-6 text-start">{isRTL ? 'تاريخ الاستحقاق' : 'Due Date'}</th>
                <th className="py-4 px-6 text-start">
                  {isRTL ? 'المبلغ الإجمالي' : 'Total Amount'}
                </th>
                <th className="py-4 px-6 text-start">{isRTL ? 'شروط السداد' : 'Payment Terms'}</th>
                <th className="py-4 px-6 text-start">{isRTL ? 'الحالة' : 'Status'}</th>
                <th className="py-4 px-6 text-center">{isRTL ? 'الإجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    {isRTL ? 'جاري تحميل الفواتير…' : 'Loading invoices…'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    {isRTL ? 'لم يتم العثور على أي فواتير.' : 'No invoices found.'}
                  </td>
                </tr>
              ) : (
                pagination.pagedItems.map((inv) => (
                  <tr
                    key={inv.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-850/50 transition-colors"
                  >
                    <td className="py-4 px-6 font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                      {inv.number}
                    </td>
                    <td className="py-4 px-6 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {inv.issuedOn || inv.documentDate || '—'}
                    </td>
                    <td className="py-4 px-6 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {inv.dueOn || '—'}
                    </td>
                    <td className="py-4 px-6 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {inv.amount} {inv.currency}
                    </td>
                    <td className="py-4 px-6 text-slate-500 whitespace-nowrap">
                      {inv.terms || 'Standard Terms'}
                    </td>
                    <td className="py-4 px-6 whitespace-nowrap">
                      <StatusBadge
                        variant={
                          inv.status === 'Paid'
                            ? 'emerald'
                            : inv.status === 'Issued'
                              ? 'blue'
                              : 'amber'
                        }
                      >
                        {inv.status}
                      </StatusBadge>
                    </td>
                    <td className="py-4 px-6 text-center whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void viewInvoice(inv.id)}
                        disabled={fetchingDetail}
                        className="rounded-xl border-slate-200 dark:border-slate-800 gap-1.5 font-semibold text-xs h-8 px-3"
                      >
                        <Eye size={14} />
                        <span>{isRTL ? 'عرض الفاتورة' : 'View'}</span>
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

      {/* Invoice Detail Modal */}
      {selectedInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-scale-in">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                  {isRTL ? 'تفاصيل الفاتورة الرسمية' : 'Official Invoice Breakdown'}
                </span>
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {selectedInvoice.number}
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
                  onClick={() => setSelectedInvoice(null)}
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
                    {isRTL ? 'تاريخ الفاتورة' : 'Issue Date'}
                  </span>
                  <strong className="text-sm text-slate-800 dark:text-slate-200">
                    {selectedInvoice.issuedOn || selectedInvoice.documentDate || '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block mb-1">
                    {isRTL ? 'تاريخ الاستحقاق' : 'Due Date'}
                  </span>
                  <strong className="text-sm text-slate-800 dark:text-slate-200">
                    {selectedInvoice.dueOn || '—'}
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block mb-1">
                    {isRTL ? 'المبلغ المستحق' : 'Amount Due'}
                  </span>
                  <strong className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    {selectedInvoice.amount} {selectedInvoice.currency}
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block mb-1">
                    {isRTL ? 'الحالة' : 'Status'}
                  </span>
                  <StatusBadge
                    variant={
                      selectedInvoice.status === 'Paid'
                        ? 'emerald'
                        : selectedInvoice.status === 'Issued'
                          ? 'blue'
                          : 'amber'
                    }
                  >
                    {selectedInvoice.status}
                  </StatusBadge>
                </div>
              </div>

              {/* Items Breakdown Table */}
              <div className="space-y-3">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                  {isRTL ? 'بنود الفاتورة' : 'Itemized Line Items'}
                </h4>
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                  <table className="w-full text-start border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900/80 text-slate-500 font-bold border-b border-slate-200/80 dark:border-slate-800">
                        <th className="py-2.5 px-4 text-start">#</th>
                        <th className="py-2.5 px-4 text-start">
                          {isRTL ? 'الوصف' : 'Description'}
                        </th>
                        <th className="py-2.5 px-4 text-end">{isRTL ? 'الكمية' : 'Qty'}</th>
                        <th className="py-2.5 px-4 text-end">
                          {isRTL ? 'سعر الوحدة' : 'Unit Price'}
                        </th>
                        <th className="py-2.5 px-4 text-end">{isRTL ? 'الإجمالي' : 'Total'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedInvoice.items.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-slate-400">
                            {isRTL ? 'لا توجد بنود مسجلة.' : 'No items recorded.'}
                          </td>
                        </tr>
                      ) : (
                        selectedInvoice.items.map((item) => (
                          <tr key={item.position}>
                            <td className="py-2.5 px-4 text-slate-400">{item.position}</td>
                            <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">
                              {item.description}
                            </td>
                            <td className="py-2.5 px-4 text-end text-slate-600 dark:text-slate-400">
                              {item.quantity}
                            </td>
                            <td className="py-2.5 px-4 text-end text-slate-600 dark:text-slate-400">
                              {item.unitPrice}
                            </td>
                            <td className="py-2.5 px-4 text-end font-bold text-slate-900 dark:text-white">
                              {item.amount}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Subtotals, Tax, and Grand Total */}
                <div className="flex justify-end pt-2">
                  <div className="w-64 space-y-2 text-xs">
                    {selectedInvoice.subtotal && (
                      <div className="flex justify-between text-slate-500">
                        <span>{isRTL ? 'المجموع الفرعي:' : 'Subtotal:'}</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {selectedInvoice.subtotal} {selectedInvoice.currency}
                        </span>
                      </div>
                    )}
                    {Number(selectedInvoice.discount) > 0 && (
                      <div className="flex justify-between text-slate-500">
                        <span>{isRTL ? 'الخصم:' : 'Discount:'}</span>
                        <span className="font-semibold text-rose-600">
                          -{selectedInvoice.discount} {selectedInvoice.currency}
                        </span>
                      </div>
                    )}
                    {selectedInvoice.taxAmount && Number(selectedInvoice.taxAmount) > 0 && (
                      <div className="flex justify-between text-slate-500">
                        <span>
                          {selectedInvoice.taxLabel || (isRTL ? 'الضريبة' : 'Tax')} (
                          {selectedInvoice.taxRate}%):
                        </span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          +{selectedInvoice.taxAmount} {selectedInvoice.currency}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-extrabold border-t border-slate-200 dark:border-slate-800 pt-2 text-slate-900 dark:text-white">
                      <span>{isRTL ? 'الإجمالي الكلي:' : 'Grand Total:'}</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {selectedInvoice.amount} {selectedInvoice.currency}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 flex justify-end">
              <Button
                variant="outline"
                onClick={() => setSelectedInvoice(null)}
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
