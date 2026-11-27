import { useState } from 'react';
import {
  Download,
  FileText,
  Printer,
  Search,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import type { SupplierStatementResponse } from '../../../shared/crm/supplier-file.contracts';
import { formatFinanceMoney } from '../../../shared/finance/money';
import { Card } from '../../components/ui/Card';
import { DataState } from '../../components/ui/DataState';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Input } from '../../components/ui/Input';
import { Pagination } from '../../components/ui/Pagination';
import { useApiResource } from '../../lib/http/useApiResource';
import { apiRequest } from '../../lib/http/api';
import { useLocale } from '../../localization/useLocale';
import { useCsvExport } from '../../hooks/useCsvExport';

export function SupplierStatementPage() {
  const { id } = useParams();
  const { isRTL, locale } = useLocale();
  const exportCsv = useCsvExport();

  const now = new Date();
  const defaultStartDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const defaultEndDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const [currency, setCurrency] = useState('');
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(defaultEndDate);
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const queryParams = new URLSearchParams();
  if (currency) queryParams.set('currency', currency);
  if (startDate) queryParams.set('startDate', startDate);
  if (endDate) queryParams.set('endDate', endDate);
  if (type) queryParams.set('type', type);
  if (search) queryParams.set('search', search);
  queryParams.set('page', String(page));
  queryParams.set('pageSize', String(pageSize));

  const endpoint = id
    ? `/crm/suppliers/${encodeURIComponent(id)}/statement?${queryParams.toString()}`
    : null;
  const resource = useApiResource<SupplierStatementResponse>(endpoint);
  const data = resource.error ? null : resource.data;

  const currentCurrency = data?.currency || currency || 'USD';

  function handlePrint() {
    window.print();
  }

  async function handleExport() {
    if (!id || !data) return;
    setExporting(true);
    setExportError('');
    try {
      const exportParams = new URLSearchParams();
      if (currency) exportParams.set('currency', currency);
      if (startDate) exportParams.set('startDate', startDate);
      if (endDate) exportParams.set('endDate', endDate);
      if (type) exportParams.set('type', type);
      if (search) exportParams.set('search', search);
      exportParams.set('exportAll', 'true');

      const res = await apiRequest<SupplierStatementResponse>(
        `/crm/suppliers/${encodeURIComponent(id)}/statement?${exportParams.toString()}`,
      );
      const rows = [
        [
          isRTL ? 'التاريخ' : 'Date',
          isRTL ? 'المرجع' : 'Reference',
          isRTL ? 'النوع' : 'Type',
          isRTL ? 'الوصف' : 'Description',
          isRTL ? 'طريقة الدفع/المرجع الخارجي' : 'Method',
          isRTL ? 'مدين' : 'Debit',
          isRTL ? 'دائن' : 'Credit',
          isRTL ? 'الرصيد' : 'Balance',
        ],
        ...res.transactions.map((t) => [
          t.date,
          t.reference,
          t.type,
          t.notes || '',
          t.paymentMethod || t.externalReference || '',
          t.debit || '',
          t.credit || '',
          t.runningBalance,
        ]),
      ];
      exportCsv(`supplier-statement-${id}-${currentCurrency}.csv`, rows);
    } catch {
      setExportError(isRTL ? 'تعذر تصدير كشف الحساب' : 'Could not export supplier statement');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="w-full space-y-6 pb-8 print:p-0 print:space-y-4">
      <div className="print:hidden">
        <PageHeader
          back={id ? `/suppliers/${id}` : '/suppliers'}
          title={
            data
              ? isRTL
                ? `كشف حساب المورد: ${data.supplier.fullName}`
                : `Supplier Statement: ${data.supplier.fullName}`
              : isRTL
                ? 'كشف حساب المورد'
                : 'Supplier Statement'
          }
          description={
            data
              ? `${isRTL ? 'كود المورد' : 'Supplier'}: SUPP-${data.supplier.id} · ${isRTL ? 'الفترة من' : 'Period from'} ${data.startDate} ${isRTL ? 'إلى' : 'to'} ${data.endDate}`
              : undefined
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="bg-white/10 text-white border-transparent hover:bg-white/20"
                onClick={handlePrint}
                disabled={!data}
              >
                <Printer className="h-4 w-4" />
                {isRTL ? 'طباعة الكشف' : 'Print Statement'}
              </Button>
              <Button
                variant="outline"
                className="bg-white/10 text-white border-transparent hover:bg-white/20"
                onClick={handleExport}
                loading={exporting}
                disabled={!data || Boolean(resource.error)}
              >
                <Download className="h-4 w-4" />
                {isRTL ? 'تصدير CSV' : 'Export CSV'}
              </Button>
            </div>
          }
        />
        {exportError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {exportError}
          </div>
        )}
      </div>

      {/* Print-only Header */}
      <div className="hidden print:block border-b border-gray-300 pb-4 mb-4">
        <h1 className="text-2xl font-bold text-gray-900">
          {isRTL ? 'كشف حساب مورد' : 'Supplier Statement of Account'}
        </h1>
        {data && (
          <div className="grid grid-cols-2 gap-4 mt-2 text-sm text-gray-600">
            <div>
              <p>
                <strong>{isRTL ? 'المورد:' : 'Supplier:'}</strong> {data.supplier.fullName} (SUPP-
                {data.supplier.id})
              </p>
              <p>
                <strong>{isRTL ? 'التصنيف:' : 'Category:'}</strong> {data.supplier.category}
              </p>
            </div>
            <div className="text-end">
              <p>
                <strong>{isRTL ? 'العملة:' : 'Currency:'}</strong> {data.currency}
              </p>
              <p>
                <strong>{isRTL ? 'الفترة:' : 'Period:'}</strong> {data.startDate} → {data.endDate}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Filter Controls Bar */}
      <Card className="rounded-3xl border-0 shadow-[0_4px_24px_-8px_rgba(0,0,0,0.05)] bg-white dark:bg-gray-900 p-6 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 items-end">
          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">
              {isRTL ? 'العملة' : 'Currency'}
            </label>
            <Select
              value={currency || data?.currency || 'USD'}
              onChange={(e) => {
                setCurrency(e.target.value);
                setPage(1);
              }}
            >
              {(data?.currencies && data.currencies.length > 0
                ? data.currencies
                : ['USD', 'AED', 'SAR', 'EUR', 'EGP']
              ).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">
              {isRTL ? 'من تاريخ' : 'Start Date'}
            </label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">
              {isRTL ? 'إلى تاريخ' : 'End Date'}
            </label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">
              {isRTL ? 'نوع الحركة' : 'Transaction Type'}
            </label>
            <Select
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{isRTL ? 'كل المعاملات' : 'All Types'}</option>
              <option value="funding">{isRTL ? 'تمويل رصيد' : 'Funding'}</option>
              <option value="adjustment">{isRTL ? 'تسوية' : 'Adjustment'}</option>
              <option value="invoice_usage">{isRTL ? 'استخدام فواتير' : 'Invoice Usage'}</option>
              <option value="direct_settlement">
                {isRTL ? 'تسوية مباشرة' : 'Direct Settlement'}
              </option>
              <option value="reversal">{isRTL ? 'عكس قيد' : 'Reversal'}</option>
            </Select>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 block mb-1">
              {isRTL ? 'بحث بالمرجع / الملاحظات' : 'Search Ref/Notes'}
            </label>
            <div className="relative">
              <Search className="absolute top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 start-3" />
              <Input
                placeholder={isRTL ? 'بحث…' : 'Search...'}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="ps-9"
              />
            </div>
          </div>
        </div>
      </Card>

      {!data ? (
        <DataState {...resource} retry={resource.reload} />
      ) : (
        <>
          {/* 5 Financial Summary KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <StatCard
              label={isRTL ? 'الرصيد الافتتاحي' : 'Opening Balance'}
              value={formatFinanceMoney(data.summary.openingBalance, data.currency, locale)}
              icon={Wallet}
              iconColor="text-gray-500"
              iconBg="bg-gray-100 dark:bg-gray-800"
            />
            <StatCard
              label={isRTL ? 'إجمالي المموّل (دائن)' : 'Total Credits (Funding)'}
              value={`+${formatFinanceMoney(data.summary.totalCredits, data.currency, locale)}`}
              icon={ArrowDownLeft}
              iconColor="text-emerald-500"
              iconBg="bg-emerald-50 dark:bg-emerald-900/20"
            />
            <StatCard
              label={isRTL ? 'إجمالي المستخدم (مدين)' : 'Total Debits (Usage)'}
              value={`-${formatFinanceMoney(data.summary.totalDebits, data.currency, locale)}`}
              icon={ArrowUpRight}
              iconColor="text-rose-500"
              iconBg="bg-rose-50 dark:bg-rose-900/20"
            />
            <StatCard
              label={isRTL ? 'صافي الحركة' : 'Net Movement'}
              value={formatFinanceMoney(data.summary.netMovement, data.currency, locale)}
              icon={TrendingUp}
              iconColor="text-indigo-500"
              iconBg="bg-indigo-50 dark:bg-indigo-900/20"
            />
            <StatCard
              label={isRTL ? 'الرصيد الختامي' : 'Closing Balance'}
              value={formatFinanceMoney(data.summary.closingBalance, data.currency, locale)}
              icon={Wallet}
              iconColor={data.summary.isNegative ? 'text-rose-500' : 'text-blue-500'}
              iconBg={
                data.summary.isNegative
                  ? 'bg-rose-50 dark:bg-rose-900/20'
                  : 'bg-blue-50 dark:bg-blue-900/20'
              }
            />
          </div>

          {data.summary.isNegative && (
            <div className="flex items-center gap-2 p-3 text-sm rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/50 print:border-red-400">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>
                {isRTL
                  ? `الرصيد الختامي للمورد سالب (${formatFinanceMoney(data.summary.closingBalance, data.currency, locale)}). يرجى تمويل الحساب لتسوية العجز.`
                  : `Closing balance is negative (${formatFinanceMoney(data.summary.closingBalance, data.currency, locale)}). Account funding required to resolve overdraft.`}
              </span>
            </div>
          )}

          {/* Transactions Statement Table */}
          <Card className="rounded-3xl border-0 shadow-[0_4px_24px_-8px_rgba(0,0,0,0.05)] bg-white dark:bg-gray-900 p-6 print:p-0 print:shadow-none">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-800 mb-4 print:pb-2">
              <h3 className="font-bold text-gray-900 dark:text-gray-100">
                {isRTL ? 'سجل العمليات التفصيلي' : 'Detailed Transaction Ledger'}
              </h3>
              <span className="text-xs text-gray-500">
                {data.totalTransactions} {isRTL ? 'معاملة مسجلة' : 'transactions'}
              </span>
            </div>

            {data.transactions.length === 0 ? (
              <div className="text-center py-12 text-gray-500 text-sm">
                <FileText className="h-10 w-10 mx-auto mb-2 text-gray-300 dark:text-gray-600" />
                <p>
                  {isRTL
                    ? 'لا توجد حركات مطابقة للفترة والخيارات المحددة.'
                    : 'No transactions found for the selected period.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>{isRTL ? 'التاريخ' : 'Date'}</th>
                      <th>{isRTL ? 'المرجع' : 'Reference'}</th>
                      <th>{isRTL ? 'النوع' : 'Type'}</th>
                      <th>{isRTL ? 'البيان / الملاحظات' : 'Description / Notes'}</th>
                      <th>{isRTL ? 'طريقة الدفع / المرجع' : 'Method / Ref'}</th>
                      <th className="text-end">{isRTL ? 'مدين (استخدام)' : 'Debit'}</th>
                      <th className="text-end">{isRTL ? 'دائن (تمويل)' : 'Credit'}</th>
                      <th className="text-end">{isRTL ? 'الرصيد التراكمي' : 'Running Balance'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="text-xs text-gray-500 whitespace-nowrap bidi-isolate">
                          {t.date}
                        </td>
                        <td className="font-mono text-xs font-bold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                          {t.reference}
                        </td>
                        <td>
                          <span
                            className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-md ${
                              t.type === 'funding'
                                ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                                : t.type === 'adjustment'
                                  ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300'
                                  : t.type === 'direct_settlement'
                                    ? 'bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300'
                                    : t.type === 'invoice_usage'
                                      ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                                      : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {t.type === 'funding'
                              ? isRTL
                                ? 'تمويل'
                                : 'Funding'
                              : t.type === 'adjustment'
                                ? isRTL
                                  ? 'تسوية'
                                  : 'Adjustment'
                                : t.type === 'direct_settlement'
                                  ? isRTL
                                    ? 'تسوية مباشرة'
                                    : 'Direct Settlement'
                                  : t.type === 'invoice_usage'
                                    ? isRTL
                                      ? 'استخدام'
                                      : 'Usage'
                                    : isRTL
                                      ? 'عكس قيد'
                                      : 'Reversal'}
                          </span>
                        </td>
                        <td className="text-xs text-gray-700 dark:text-gray-300 max-w-xs truncate">
                          {t.notes || '—'}
                        </td>
                        <td className="text-xs text-gray-500 whitespace-nowrap">
                          {[t.paymentMethod, t.externalReference].filter(Boolean).join(' · ') ||
                            '—'}
                        </td>
                        <td className="text-end font-semibold text-rose-600 dark:text-rose-400 bidi-isolate">
                          {t.debit ? `-${formatFinanceMoney(t.debit, data.currency, locale)}` : '—'}
                        </td>
                        <td className="text-end font-semibold text-emerald-600 dark:text-emerald-400 bidi-isolate">
                          {t.credit
                            ? `+${formatFinanceMoney(t.credit, data.currency, locale)}`
                            : '—'}
                        </td>
                        <td className="text-end font-bold text-gray-900 dark:text-gray-100 bidi-isolate">
                          {formatFinanceMoney(t.runningBalance, data.currency, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {data.totalTransactions > 0 && (
              <div className="pt-4 print:hidden">
                <Pagination
                  page={data.page}
                  pageSize={data.pageSize}
                  total={data.totalTransactions}
                  onPage={(p) => setPage(p)}
                  onPageSize={(size) => {
                    setPageSize(size);
                    setPage(1);
                  }}
                />
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
