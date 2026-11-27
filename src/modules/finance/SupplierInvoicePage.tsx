import { useState, useCallback } from 'react';
import { CheckCircle, AlertCircle, Paperclip, Check } from 'lucide-react';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useApiResource } from '../../lib/http/useApiResource';
import { useAuth } from '../auth/useAuth';
import { apiRequest } from '../../lib/http/api';
import type {
  FinanceOptions,
  FinanceInvoiceList,
  FinanceInvoice,
} from '../../../shared/finance/finance.contracts';
import { FinanceEntryFrame } from './FinanceEntryFrame';
import { useFinanceCopy } from './finance.copy';
import { DataState } from '../../components/ui/DataState';
import { Pagination } from '../../components/ui/Pagination';
import { usePagination } from '../../hooks/usePagination';
import { formatFinanceMoney } from '../../../shared/finance/money';

function ExistingSupplierInvoicesTable({
  invoices,
  copy,
  intlLocale,
  isRTL,
  label,
  onApprove,
  approvingId,
}: {
  invoices: FinanceInvoice[];
  copy: ReturnType<typeof useFinanceCopy>['copy'];
  intlLocale: string;
  isRTL: boolean;
  label: (status: string) => string;
  onApprove?: (id: string) => void;
  approvingId?: string | null;
}) {
  const { pagedItems, page, pageSize, total, setPage, setPageSize } = usePagination(invoices, 10);
  return (
    <>
      <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-700">
        <table className="table-premium">
          <thead>
            <tr>
              <th>{copy.invoiceNumber}</th>
              <th>{copy.billTo}</th>
              <th>{copy.bookingId}</th>
              <th>{copy.amount}</th>
              <th>{isRTL ? 'المرفق' : 'Attachment'}</th>
              <th>{copy.invoiceState}</th>
              <th>{copy.actions}</th>
            </tr>
          </thead>
          <tbody>
            {pagedItems.map((invoice) => (
              <tr key={invoice.id}>
                <td className="font-bold bidi-isolate">{invoice.number || copy.draft}</td>
                <td>{invoice.billTo}</td>
                <td className="bidi-isolate">{invoice.bookingReference || '—'}</td>
                <td className="font-bold bidi-isolate">
                  {formatFinanceMoney(invoice.amount, invoice.currency, intlLocale)}
                </td>
                <td>
                  {invoice.attachmentUrl ? (
                    <a
                      href={invoice.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      {isRTL ? 'عرض المرفق' : 'View'}
                    </a>
                  ) : (
                    '—'
                  )}
                </td>
                <td>
                  <StatusBadge
                    variant={
                      invoice.status === 'issued'
                        ? 'emerald'
                        : invoice.status === 'void'
                          ? 'rose'
                          : 'gray'
                    }
                  >
                    {label(invoice.status)}
                  </StatusBadge>
                </td>
                <td>
                  {invoice.status === 'draft' && onApprove && (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={approvingId === invoice.id}
                      onClick={() => onApprove(invoice.id)}
                      className="text-xs"
                    >
                      <Check className="h-3.5 w-3.5 me-1" />
                      {approvingId === invoice.id
                        ? isRTL
                          ? 'جارٍ الاعتماد…'
                          : 'Approving…'
                        : isRTL
                          ? 'اعتماد الفاتورة'
                          : 'Approve'}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > 0 && (
        <div className="pt-2">
          <Pagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPage={setPage}
            onPageSize={setPageSize}
            pageSizeOptions={[10, 20, 30, 50]}
            showPageSize={true}
            cardFooter={true}
          />
        </div>
      )}
    </>
  );
}

export function SupplierInvoicePage() {
  const { copy, label, isRTL, intlLocale } = useFinanceCopy();
  const { csrfToken } = useAuth();
  const [tab, setTab] = useState<'existing' | 'settle' | 'new'>('existing');
  const options = useApiResource<FinanceOptions>('/finance/options');
  const baseCurrency = options.data?.baseCurrency ?? 'USD';
  const invoices = useApiResource<FinanceInvoiceList>('/finance/invoices?party=supplier');

  // Settle form state
  const [supplierId, setSupplierId] = useState('');
  const [method, setMethod] = useState<'balance_deduction' | 'direct'>('balance_deduction');
  const [amount, setAmount] = useState('');
  const [settledOn, setSettledOn] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [settling, setSettling] = useState(false);
  const [settleError, setSettleError] = useState<string | null>(null);
  const [settleSuccess, setSettleSuccess] = useState(false);

  // New supplier invoice form state
  const [newSupplierId, setNewSupplierId] = useState('');
  const [newInvoiceNumber, setNewInvoiceNumber] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newCurrency, setNewCurrency] = useState('');
  const [newIssuedOn, setNewIssuedOn] = useState(new Date().toISOString().slice(0, 10));
  const [newDueOn, setNewDueOn] = useState('');
  const [newStatus, setNewStatus] = useState<'draft' | 'issued'>('issued');
  const [newAttachmentUrl, setNewAttachmentUrl] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newSubmitting, setNewSubmitting] = useState(false);
  const [newError, setNewError] = useState<string | null>(null);
  const [newSuccess, setNewSuccess] = useState(false);

  // Approving draft invoice
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const handleApprove = useCallback(
    async (invoiceId: string) => {
      if (!csrfToken || approvingId) return;
      setApprovingId(invoiceId);
      try {
        await apiRequest(`/finance/supplier-invoices/${invoiceId}/status`, {
          method: 'PATCH',
          csrfToken,
        });
        invoices.reload();
      } catch (err: unknown) {
        console.error('Failed to approve supplier invoice:', err);
      } finally {
        setApprovingId(null);
      }
    },
    [csrfToken, approvingId, invoices],
  );

  const handleCreateSupplierInvoice = useCallback(
    async (bookingIdParam?: string, bookingCurrency?: string) => {
      if (!csrfToken || !newSupplierId || !newInvoiceNumber || !newAmount) return;
      setNewSubmitting(true);
      setNewError(null);
      setNewSuccess(false);
      try {
        await apiRequest('/finance/supplier-invoices', {
          method: 'POST',
          csrfToken,
          body: {
            supplierId: newSupplierId,
            bookingId: bookingIdParam || undefined,
            invoiceNumber: newInvoiceNumber,
            currency: newCurrency || bookingCurrency || baseCurrency,
            amount: newAmount,
            issuedOn: newIssuedOn || undefined,
            dueOn: newDueOn || undefined,
            status: newStatus,
            attachmentUrl: newAttachmentUrl || undefined,
            notes: newNotes,
            requestKey: crypto.randomUUID(),
          },
        });
        setNewSuccess(true);
        setNewInvoiceNumber('');
        setNewAmount('');
        setNewAttachmentUrl('');
        setNewNotes('');
        invoices.reload();
      } catch (err: unknown) {
        setNewError(
          err instanceof Error
            ? err.message
            : isRTL
              ? 'تعذر تسجيل فاتورة المورد. تحقق من صحة البيانات.'
              : 'Could not record supplier invoice.',
        );
      } finally {
        setNewSubmitting(false);
      }
    },
    [
      csrfToken,
      newSupplierId,
      newInvoiceNumber,
      newAmount,
      newCurrency,
      newIssuedOn,
      newDueOn,
      newStatus,
      newAttachmentUrl,
      newNotes,
      baseCurrency,
      invoices,
      isRTL,
    ],
  );

  const handleSettle = useCallback(
    async (bookingId: string, currency: string) => {
      if (!csrfToken || !supplierId || !amount) return;
      setSettling(true);
      setSettleError(null);
      setSettleSuccess(false);
      try {
        await apiRequest('/finance/supplier-settlements', {
          method: 'POST',
          csrfToken,
          body: {
            supplierId,
            bookingId,
            currency,
            amount,
            method,
            settledOn,
            reference,
            notes,
            requestKey: crypto.randomUUID(),
          },
        });
        setSettleSuccess(true);
        setAmount('');
        setReference('');
        setNotes('');
        invoices.reload();
      } catch (err: unknown) {
        const code = err instanceof Error ? err.message : 'SERVER_ERROR';
        setSettleError(
          code === 'INSUFFICIENT_BALANCE'
            ? isRTL
              ? 'الرصيد المتاح للمورد غير كافٍ لإتمام التسوية.'
              : 'Insufficient available supplier balance for this settlement.'
            : isRTL
              ? 'تعذر تسجيل تسوية المورد. يرجى التحقق من المدخلات.'
              : 'Could not record supplier settlement. Check inputs and try again.',
        );
      } finally {
        setSettling(false);
      }
    },
    [csrfToken, supplierId, amount, method, settledOn, reference, notes, invoices, isRTL],
  );

  return (
    <FinanceEntryFrame
      title={copy.supplierInvoice}
      description={copy.supplierHelp}
      saveLabel={copy.saveSupplierInvoice}
    >
      {(booking, bookingInvoices) => {
        const remainingPayable = booking?.supplierCost
          ? Math.max(0, Number(booking.supplierCost) - Number(booking.supplierPaid || '0')).toFixed(
              2,
            )
          : null;

        return (
          <>
            <div
              role="tablist"
              aria-label={copy.invoices}
              className="flex gap-4 border-b border-gray-100 dark:border-gray-800"
            >
              {(['existing', 'settle', 'new'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => setTab(value)}
                  className={`px-4 py-3 font-semibold border-b-2 focus:outline-none focus:ring-2 focus:ring-blue-500 ${tab === value ? 'text-blue-600 border-blue-600' : 'text-gray-500 border-transparent'}`}
                >
                  {value === 'existing'
                    ? isRTL
                      ? 'الفواتير الحالية'
                      : 'Existing Invoices'
                    : value === 'settle'
                      ? isRTL
                        ? 'سداد مستحقات المورد'
                        : 'Settle Supplier'
                      : isRTL
                        ? 'فاتورة جديدة'
                        : 'New Invoice'}
                </button>
              ))}
            </div>

            {tab === 'existing' && (
              <div>
                <ExistingSupplierInvoicesTable
                  invoices={
                    booking
                      ? bookingInvoices.filter((invoice) => invoice.party === 'supplier')
                      : invoices.error
                        ? []
                        : (invoices.data?.invoices ?? [])
                  }
                  copy={copy}
                  intlLocale={intlLocale}
                  isRTL={isRTL}
                  label={label}
                  onApprove={handleApprove}
                  approvingId={approvingId}
                />
                <DataState
                  {...invoices}
                  empty={
                    !(
                      booking
                        ? bookingInvoices.filter((invoice) => invoice.party === 'supplier')
                        : invoices.error
                          ? []
                          : (invoices.data?.invoices ?? [])
                    ).length
                  }
                  retry={invoices.reload}
                />
              </div>
            )}

            {tab === 'settle' && (
              <div className="space-y-6">
                {!booking ? (
                  <p className="text-gray-500 text-sm">
                    {isRTL
                      ? 'يرجى اختيار حجز من القائمة أعلاه لتسوية مستحقات المورد.'
                      : 'Please select a booking above to settle supplier payables.'}
                  </p>
                ) : (
                  <>
                    {/* Summary row */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-2xl text-sm">
                      <div>
                        <p className="text-xs text-gray-500 mb-1">
                          {isRTL ? 'تكلفة المورد' : 'Supplier Cost'}
                        </p>
                        <p className="font-bold bidi-isolate">
                          {formatFinanceMoney(booking.supplierCost, booking.currency, intlLocale)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 mb-1">
                          {isRTL ? 'المسدد للمورد' : 'Paid to Supplier'}
                        </p>
                        <p className="font-bold text-emerald-600 bidi-isolate">
                          {formatFinanceMoney(booking.supplierPaid, booking.currency, intlLocale)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 mb-1">
                          {isRTL ? 'المتبقي للمورد' : 'Remaining Payable'}
                        </p>
                        <p className="font-bold text-rose-600 bidi-isolate">
                          {formatFinanceMoney(remainingPayable, booking.currency, intlLocale)}
                        </p>
                      </div>
                    </div>

                    {settleSuccess && (
                      <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-3 text-sm">
                        <CheckCircle className="w-4 h-4 shrink-0" />
                        {isRTL
                          ? 'تم تسجيل تسوية مستحقات المورد بنجاح.'
                          : 'Supplier settlement recorded successfully.'}
                      </div>
                    )}

                    {settleError && (
                      <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 rounded-lg p-3 text-sm">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {settleError}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSettle(booking.id, booking.currency);
                      }}
                      className="space-y-6"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <Select
                          id="settle-supplier-id"
                          label={isRTL ? 'المورد' : 'Supplier'}
                          value={supplierId}
                          onChange={(e) => setSupplierId(e.target.value)}
                          required
                        >
                          <option value="">{isRTL ? 'اختر المورد…' : 'Select supplier…'}</option>
                          {options.data?.suppliers.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </Select>

                        <Select
                          id="settle-method"
                          label={isRTL ? 'طريقة السداد' : 'Settlement Method'}
                          value={method}
                          onChange={(e) =>
                            setMethod(e.target.value as 'balance_deduction' | 'direct')
                          }
                        >
                          <option value="balance_deduction">
                            {isRTL ? 'خصم من رصيد المورد المتاح' : 'Deduct from available balance'}
                          </option>
                          <option value="direct">
                            {isRTL ? 'دفع مباشر للمورد' : 'Direct payment to supplier'}
                          </option>
                        </Select>

                        <Input
                          id="settle-amount"
                          label={`${copy.amount} (${booking.currency})`}
                          inputMode="decimal"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          required
                          placeholder={remainingPayable || '0.00'}
                        />

                        <Input
                          id="settle-date"
                          label={copy.paymentDate}
                          type="date"
                          value={settledOn}
                          onChange={(e) => setSettledOn(e.target.value)}
                          required
                        />

                        <Input
                          id="settle-reference"
                          label={copy.reference}
                          value={reference}
                          onChange={(e) => setReference(e.target.value)}
                          placeholder={
                            isRTL
                              ? 'رقم الشيك أو الحوالة أو المرجع'
                              : 'Check / Transfer / Reference'
                          }
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="settle-notes"
                          className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                        >
                          {copy.notes}
                        </label>
                        <textarea
                          id="settle-notes"
                          rows={3}
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        />
                      </div>

                      <div className="flex justify-end gap-3">
                        <Button type="submit" disabled={settling || !supplierId || !amount}>
                          {settling
                            ? isRTL
                              ? 'جارٍ السداد…'
                              : 'Processing…'
                            : isRTL
                              ? 'تأكيد سداد المستحقات'
                              : 'Confirm Settlement'}
                        </Button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            )}

            {tab === 'new' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleCreateSupplierInvoice(booking?.id, booking?.currency);
                }}
                className="space-y-6"
              >
                {newSuccess && (
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-3 text-sm">
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    {isRTL
                      ? 'تم تسجيل فاتورة المورد بنجاح.'
                      : 'Supplier invoice recorded successfully.'}
                  </div>
                )}

                {newError && (
                  <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 rounded-lg p-3 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {newError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Select
                    id="supplier-invoice-party"
                    label={copy.allSuppliers}
                    value={newSupplierId}
                    onChange={(e) => setNewSupplierId(e.target.value)}
                    required
                  >
                    <option value="">{isRTL ? 'اختر المورد…' : 'Select supplier…'}</option>
                    {options.data?.suppliers.map((supplier) => (
                      <option key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </option>
                    ))}
                  </Select>

                  <Input
                    id="supplier-invoice-number"
                    label={copy.invoiceNumber}
                    value={newInvoiceNumber}
                    onChange={(e) => setNewInvoiceNumber(e.target.value)}
                    required
                    placeholder={isRTL ? 'رقم فاتورة المورد' : 'Supplier invoice ref / number'}
                  />

                  <Input
                    id="supplier-invoice-amount"
                    label={`${copy.amount} (${booking?.currency || newCurrency || options.data?.baseCurrency || 'USD'})`}
                    inputMode="decimal"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    required
                    placeholder={booking?.supplierCost || '0.00'}
                  />

                  {(options.data?.currencies.length ?? 0) > 1 && !booking && (
                    <Select
                      id="supplier-invoice-currency"
                      label={copy.currency}
                      value={newCurrency || options.data?.baseCurrency || 'USD'}
                      onChange={(e) => setNewCurrency(e.target.value)}
                    >
                      {options.data?.currencies.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  )}

                  <Input
                    id="supplier-invoice-issue"
                    label={copy.issuedOn}
                    type="date"
                    value={newIssuedOn}
                    onChange={(e) => setNewIssuedOn(e.target.value)}
                    required
                  />

                  <Input
                    id="supplier-invoice-due"
                    label={copy.dueOn}
                    type="date"
                    value={newDueOn}
                    onChange={(e) => setNewDueOn(e.target.value)}
                  />

                  <Select
                    id="supplier-invoice-state"
                    label={copy.invoiceState}
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as 'draft' | 'issued')}
                  >
                    <option value="issued">{label('issued')}</option>
                    <option value="draft">{label('draft')}</option>
                  </Select>

                  <Input
                    id="supplier-invoice-attachment"
                    label={isRTL ? 'رابط المرفق / المستند' : 'Attachment URL / Document'}
                    value={newAttachmentUrl}
                    onChange={(e) => setNewAttachmentUrl(e.target.value)}
                    placeholder="https://... / path / ref"
                  />
                </div>

                <div>
                  <label
                    htmlFor="supplier-invoice-notes"
                    className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                  >
                    {copy.notes}
                  </label>
                  <textarea
                    id="supplier-invoice-notes"
                    rows={3}
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  />
                </div>

                <div className="flex justify-end gap-3">
                  <Button
                    type="submit"
                    disabled={newSubmitting || !newSupplierId || !newInvoiceNumber || !newAmount}
                  >
                    {newSubmitting
                      ? isRTL
                        ? 'جارٍ الحفظ…'
                        : 'Saving…'
                      : isRTL
                        ? 'تسجيل فاتورة المورد'
                        : 'Save Supplier Invoice'}
                  </Button>
                </div>
              </form>
            )}
          </>
        );
      }}
    </FinanceEntryFrame>
  );
}
