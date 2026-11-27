import { useState } from 'react';
import {
  Building2,
  FileText,
  Pencil,
  Wallet,
  PlusCircle,
  Sliders,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronRight,
  Clock,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import type { SupplierFileOverview } from '../../../shared/crm/supplier-file.contracts';
import { formatFinanceMoney } from '../../../shared/finance/money';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { DataState } from '../../components/ui/DataState';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useApiResource } from '../../lib/http/useApiResource';
import { useLocale } from '../../localization/useLocale';
import { formatDate } from '../../utils/format';
import { crmLabel } from '../crm/crm.labels';
import { FundSupplierModal } from './FundSupplierModal';
import { AdjustSupplierModal } from './AdjustSupplierModal';
import { formatCountryName } from '../../components/ui/countries';

export function SupplierFilePage() {
  const { id } = useParams();
  const { isRTL, locale } = useLocale();

  const [fundModalOpen, setFundModalOpen] = useState(false);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);

  const resource = useApiResource<SupplierFileOverview>(
    id ? `/crm/suppliers/${encodeURIComponent(id)}/file` : null,
  );
  const data = resource.error ? null : resource.data;

  const currentFile = isRTL ? 'ملف المورد' : 'Supplier File';

  if (!data) {
    return (
      <div className="w-full space-y-6 pb-8">
        <PageHeader back="/suppliers" title={currentFile} />
        <DataState {...resource} retry={resource.reload} />
      </div>
    );
  }

  const { supplier, balances, recentLedger } = data;
  const negativeBalances = balances.filter((b) => b.isNegative);

  const linkStyle =
    'inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold text-white hover:bg-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white transition-colors';

  const facts = [
    [isRTL ? 'البريد الإلكتروني' : 'Email', supplier.email],
    [isRTL ? 'رقم الهاتف' : 'Phone', supplier.phone],
    [isRTL ? 'اسم الشركة / المؤسسة' : 'Company', supplier.company],
    [isRTL ? 'مسؤول التواصل' : 'Contact Person', supplier.contactName],
    [
      isRTL ? 'الدولة والمدينة' : 'Location',
      [formatCountryName(supplier.country, isRTL), supplier.city].filter(Boolean).join(' - ') ||
        null,
    ],
    [isRTL ? 'التصنيف' : 'Category', supplier.category],
    [isRTL ? 'تاريخ التسجيل' : 'Added On', formatDate(supplier.createdAt, { locale })],
  ];

  return (
    <div className="w-full space-y-6 pb-8">
      <PageHeader
        back="/suppliers"
        title={supplier.fullName}
        description={`${currentFile} · SUPP-${supplier.id}`}
        className="mb-0"
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to={`/suppliers/${supplier.id}/statement`} className={linkStyle}>
              <FileText size={16} aria-hidden="true" />
              {isRTL ? 'كشف الحساب' : 'Account Statement'}
            </Link>
            {!supplier.archivedAt && (
              <button type="button" onClick={() => setFundModalOpen(true)} className={linkStyle}>
                <PlusCircle size={16} aria-hidden="true" />
                {isRTL ? 'تمويل الرصيد' : 'Fund Balance'}
              </button>
            )}
            {!supplier.archivedAt && (
              <button type="button" onClick={() => setAdjustModalOpen(true)} className={linkStyle}>
                <Sliders size={16} aria-hidden="true" />
                {isRTL ? 'تسوية الرصيد' : 'Adjust Balance'}
              </button>
            )}
            {!supplier.archivedAt && (
              <Link to={`/suppliers/${supplier.id}/edit`} className={linkStyle}>
                <Pencil size={16} aria-hidden="true" />
                {isRTL ? 'تعديل البيانات' : 'Edit Profile'}
              </Link>
            )}
          </div>
        }
      />

      {/* Negative Balance Alert Warning Banner */}
      {negativeBalances.map((b) => (
        <div
          key={b.currency}
          className="flex items-center gap-3 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/50 shadow-xs"
          role="alert"
        >
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0" />
          <div className="flex-1 text-sm font-semibold">
            {isRTL
              ? `تنبيه: يحتاج المورد إلى تمويل. رصيد ${b.currency} الحالي سالب بمقدار (${formatFinanceMoney(b.currentBalance, b.currency, locale)}).`
              : `Warning: Supplier requires funding. Current ${b.currency} balance is ${formatFinanceMoney(b.currentBalance, b.currency, locale)}.`}
          </div>
          <button
            type="button"
            onClick={() => setFundModalOpen(true)}
            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors shadow-xs"
          >
            {isRTL ? 'تمويل الآن' : 'Fund Now'}
          </button>
        </div>
      ))}

      {/* Information Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Supplier Profile Info */}
        <Card className="rounded-3xl border-0 shadow-[0_4px_24px_-8px_rgba(0,0,0,0.05)] bg-white dark:bg-gray-900 p-6 lg:col-span-1">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 dark:text-gray-100">
                  {isRTL ? 'بيانات المورد' : 'Supplier Details'}
                </h3>
                <span className="text-xs text-gray-500">
                  {supplier.category || (isRTL ? 'عام' : 'General')}
                </span>
              </div>
            </div>
            <StatusBadge variant={supplier.status === 'Active' ? 'emerald' : 'gray'}>
              {crmLabel(supplier.status, isRTL)}
            </StatusBadge>
          </div>

          <dl className="space-y-3 text-sm">
            {facts.map(([label, value]) => (
              <div
                key={label}
                className="flex justify-between items-start gap-4 py-1.5 border-b border-gray-50 dark:border-gray-800/60 last:border-0"
              >
                <dt className="text-gray-500 text-xs">{label}</dt>
                <dd className="font-medium text-gray-800 dark:text-gray-200 text-end bidi-isolate">
                  {value || '—'}
                </dd>
              </div>
            ))}
            {supplier.notes && (
              <div className="pt-2">
                <dt className="text-gray-500 text-xs mb-1">{isRTL ? 'ملاحظات' : 'Notes'}</dt>
                <dd className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800 text-xs text-gray-700 dark:text-gray-300">
                  {supplier.notes}
                </dd>
              </div>
            )}
          </dl>
        </Card>

        {/* Balances Section */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="rounded-3xl border-0 shadow-[0_4px_24px_-8px_rgba(0,0,0,0.05)] bg-white dark:bg-gray-900 p-6">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  <Wallet className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-gray-100">
                    {isRTL ? 'الأرصدة المتاحة حسب العملة' : 'Available Currency Balances'}
                  </h3>
                  <span className="text-xs text-gray-500">
                    {isRTL
                      ? 'متابعة الرصيد المسبق والمستخدم لكل عملة'
                      : 'Track prefunded and consumed balances per currency'}
                  </span>
                </div>
              </div>
              <Link
                to={`/suppliers/${supplier.id}/statement`}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
              >
                {isRTL ? 'عرض كشف الحساب الكامل' : 'Full Statement'}
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {balances.length === 0 ? (
              <div className="text-center py-8 text-gray-500 text-sm">
                <Wallet className="h-8 w-8 mx-auto mb-2 text-gray-300 dark:text-gray-600" />
                <p>
                  {isRTL
                    ? 'لا توجد أرصدة مسجلة بعد لهذا المورد.'
                    : 'No balances recorded for this supplier yet.'}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => setFundModalOpen(true)}
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  {isRTL ? 'تمويل أول رصيد' : 'Fund First Balance'}
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>{isRTL ? 'العملة' : 'Currency'}</th>
                      <th>{isRTL ? 'إجمالي المموّل' : 'Total Funded'}</th>
                      <th>{isRTL ? 'إجمالي المستخدم' : 'Total Used'}</th>
                      <th>{isRTL ? 'الرصيد المتاح' : 'Available Balance'}</th>
                      <th>{isRTL ? 'الإجراءات' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {balances.map((b) => (
                      <tr key={b.currency}>
                        <td>
                          <span className="inline-block px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                            {b.currency}
                          </span>
                        </td>
                        <td className="font-semibold text-emerald-600 dark:text-emerald-400 bidi-isolate">
                          {formatFinanceMoney(b.totalFunded, b.currency, locale)}
                        </td>
                        <td className="font-semibold text-gray-600 dark:text-gray-300 bidi-isolate">
                          {formatFinanceMoney(b.totalUsed, b.currency, locale)}
                        </td>
                        <td>
                          <span
                            className={`font-bold text-sm bidi-isolate ${
                              b.isNegative
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-blue-600 dark:text-blue-400'
                            }`}
                          >
                            {formatFinanceMoney(b.currentBalance, b.currency, locale)}
                          </span>
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setFundModalOpen(true)}
                              className="text-xs px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition-colors"
                            >
                              {isRTL ? 'تمويل' : 'Fund'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setAdjustModalOpen(true)}
                              className="text-xs px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors"
                            >
                              {isRTL ? 'تسوية' : 'Adjust'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Recent Financial Movements / Ledger */}
          <Card className="rounded-3xl border-0 shadow-[0_4px_24px_-8px_rgba(0,0,0,0.05)] bg-white dark:bg-gray-900 p-6">
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-4 mb-4">
              <div>
                <h3 className="font-bold text-gray-900 dark:text-gray-100">
                  {isRTL ? 'أحدث المعاملات والحركات المالية' : 'Recent Financial Transactions'}
                </h3>
                <span className="text-xs text-gray-500">
                  {isRTL
                    ? 'سجل القيود المالية وحركات التمويل والتسوية'
                    : 'Ledger entries of funding, adjustment, and usage'}
                </span>
              </div>
              <Link
                to={`/suppliers/${supplier.id}/statement`}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
              >
                {isRTL ? 'عرض الكل' : 'View All'}
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {recentLedger.length === 0 ? (
              <div className="text-center py-8 text-gray-500 text-sm">
                <Clock className="h-8 w-8 mx-auto mb-2 text-gray-300 dark:text-gray-600" />
                <p>
                  {isRTL
                    ? 'لا توجد حركات مالية مسجلة بعد.'
                    : 'No financial movements recorded yet.'}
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
                      <th>{isRTL ? 'المبلغ' : 'Amount'}</th>
                      <th>{isRTL ? 'الرصيد بعد الحركة' : 'Balance After'}</th>
                      <th>{isRTL ? 'ملاحظات / طريقة الدفع' : 'Notes / Method'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentLedger.map((entry) => (
                      <tr key={entry.id}>
                        <td className="text-xs text-gray-500 bidi-isolate">
                          {entry.transactionDate}
                        </td>
                        <td className="font-mono text-xs font-bold text-gray-700 dark:text-gray-300">
                          {entry.reference}
                        </td>
                        <td>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md ${
                              entry.type === 'funding'
                                ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                                : entry.type === 'adjustment'
                                  ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300'
                                  : 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                            }`}
                          >
                            {entry.direction === 'credit' ? (
                              <ArrowDownLeft className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <ArrowUpRight className="w-3 h-3 text-rose-600" />
                            )}
                            {entry.type === 'funding'
                              ? isRTL
                                ? 'تمويل'
                                : 'Funding'
                              : entry.type === 'adjustment'
                                ? isRTL
                                  ? 'تسوية'
                                  : 'Adjustment'
                                : entry.type === 'invoice_usage'
                                  ? isRTL
                                    ? 'استخدام فاتورة'
                                    : 'Invoice Usage'
                                  : isRTL
                                    ? 'عكس قيد'
                                    : 'Reversal'}
                          </span>
                        </td>
                        <td
                          className={`font-bold text-sm bidi-isolate ${
                            entry.direction === 'credit'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {entry.direction === 'credit' ? '+' : '-'}
                          {formatFinanceMoney(entry.amount, entry.currency, locale)}
                        </td>
                        <td className="font-semibold text-gray-800 dark:text-gray-200 bidi-isolate">
                          {formatFinanceMoney(entry.balanceAfter, entry.currency, locale)}
                        </td>
                        <td className="text-xs text-gray-600 dark:text-gray-400 max-w-xs truncate">
                          {entry.notes || entry.paymentMethod || entry.externalReference || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>

      {fundModalOpen && (
        <FundSupplierModal
          isOpen={fundModalOpen}
          onClose={() => setFundModalOpen(false)}
          supplierId={supplier.id}
          supplierName={supplier.fullName}
          currentBalances={balances.map((b) => ({
            currency: b.currency,
            available: b.currentBalance,
          }))}
          onSuccess={resource.reload}
        />
      )}

      {adjustModalOpen && (
        <AdjustSupplierModal
          isOpen={adjustModalOpen}
          onClose={() => setAdjustModalOpen(false)}
          supplierId={supplier.id}
          supplierName={supplier.fullName}
          currentBalances={balances.map((b) => ({
            currency: b.currency,
            available: b.currentBalance,
          }))}
          onSuccess={resource.reload}
        />
      )}
    </div>
  );
}
