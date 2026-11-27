import { useState, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle,
  AlertCircle,
  XCircle,
  RotateCcw,
  ArrowRightLeft,
  CreditCard,
} from 'lucide-react';
import type {
  FinanceBookingDetail,
  FinanceOptions,
  FinancePayment,
  EligibleTargetsResponse,
} from '../../../shared/finance/finance.contracts';
import type { InvoiceDocument as Document } from '../../../shared/finance/invoice.contracts';
import { formatFinanceMoney } from '../../../shared/finance/money';
import { useApiResource } from '../../lib/http/useApiResource';
import { useAuth } from '../auth/useAuth';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DataState } from '../../components/ui/DataState';
import { Modal } from '../../components/ui/Modal';
import { formatDate } from '../../utils/format';
import { FinanceHeading, FinanceAvailability } from './FinanceComponents';
import { useFinanceCopy } from './finance.copy';
import { apiRequest } from '../../lib/http/api';

const PAYMENT_METHODS = [
  'Cash',
  'Credit Card',
  'Bank Transfer',
  'Check',
  'Online Payment',
  'Wire Transfer',
] as const;

function generateKey() {
  return crypto.randomUUID();
}

interface RecordFormState {
  amount: string;
  method: string;
  settledOn: string;
  reference: string;
  notes: string;
}

export function RecordPaymentPage() {
  const { copy, label, isRTL, locale, intlLocale } = useFinanceCopy();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, csrfToken } = useAuth();

  const bookingIdParam = searchParams.get('bookingId') ?? '';
  const invoiceIdParam = searchParams.get('invoiceId') ?? '';

  const options = useApiResource<FinanceOptions>('/finance/options');
  const invoiceResource = useApiResource<{ invoice: Document; payments?: FinancePayment[] }>(
    invoiceIdParam && options.data?.source.status === 'ready'
      ? `/finance/invoices/${encodeURIComponent(invoiceIdParam)}`
      : null,
  );
  const invoice = invoiceResource.error ? null : (invoiceResource.data?.invoice ?? null);

  const bookingId = bookingIdParam || invoice?.bookingId || '';
  const detail = useApiResource<FinanceBookingDetail>(
    bookingId && options.data?.source.status === 'ready'
      ? `/finance/bookings/${encodeURIComponent(bookingId)}`
      : null,
  );

  const booking = detail.error ? null : (detail.data?.booking ?? null);

  // Customer selection state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');

  // Customer ID from active target if any
  const targetCustomerId = booking?.customerId
    ? String(booking.customerId)
    : invoice?.customerId
      ? String(invoice.customerId)
      : '';

  const effectiveCustomerId = selectedCustomerId || targetCustomerId;

  // Fetch eligible targets for selected customer
  const eligibleTargetsResource = useApiResource<EligibleTargetsResponse>(
    effectiveCustomerId && options.data?.source.status === 'ready'
      ? `/finance/eligible-targets?customerId=${encodeURIComponent(effectiveCustomerId)}`
      : null,
  );

  const eligibleBookings = eligibleTargetsResource.data?.bookings ?? [];
  const eligibleInvoices = eligibleTargetsResource.data?.invoices ?? [];

  const [form, setForm] = useState<RecordFormState>({
    amount: '',
    method: 'Bank Transfer',
    settledOn: new Date().toISOString().slice(0, 10),
    reference: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Refund state
  const [refundTarget, setRefundTarget] = useState<FinancePayment | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refunding, setRefunding] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);

  const activeCurrency = booking?.currency || invoice?.currency || options.data?.baseCurrency || '';
  const activeCustomer = booking?.customer || invoice?.billTo || copy.paymentHelp;
  const activeReference = booking
    ? booking.reference
    : invoice
      ? invoice.number || invoice.referenceCode || ''
      : '';

  const payments = useMemo<FinancePayment[]>(
    () => detail.data?.payments ?? invoiceResource.data?.payments ?? [],
    [detail.data?.payments, invoiceResource.data?.payments],
  );

  const money = (value: string | null) => formatFinanceMoney(value, activeCurrency, intlLocale);

  const outstandingBalanceValue = useMemo(() => {
    if (booking) return booking.outstandingBalance;
    if (invoice) {
      // Calculate from invoice total and verified payments
      const verifiedPayments = payments.filter((p) => p.status === 'verified');
      const paid = verifiedPayments.reduce((acc, p) => {
        const amt = parseFloat(p.amount) || 0;
        return p.purpose === 'customer_refund' ? acc - amt : acc + amt;
      }, 0);
      const rem = Math.max(0, (parseFloat(invoice.amount) || 0) - paid);
      return rem.toFixed(2);
    }
    return null;
  }, [booking, invoice, payments]);

  const paidAmountValue = useMemo(() => {
    if (booking) return booking.paidAmount;
    if (invoice) {
      const verifiedPayments = payments.filter((p) => p.status === 'verified');
      const paid = verifiedPayments.reduce((acc, p) => {
        const amt = parseFloat(p.amount) || 0;
        return p.purpose === 'customer_refund' ? acc - amt : acc + amt;
      }, 0);
      return paid.toFixed(2);
    }
    return null;
  }, [booking, invoice, payments]);

  const totalAmountValue = useMemo(() => {
    if (booking) return booking.totalAmount;
    if (invoice) return invoice.amount;
    return null;
  }, [booking, invoice]);

  const maxOutstandingNum = parseFloat(outstandingBalanceValue ?? '0');
  const enteredAmountNum = parseFloat(form.amount || '0');
  const isExceedingBalance =
    outstandingBalanceValue !== null && enteredAmountNum > maxOutstandingNum + 0.001;

  const reloadData = useCallback(() => {
    if (bookingId) detail.reload();
    if (invoiceIdParam) invoiceResource.reload();
    if (effectiveCustomerId) eligibleTargetsResource.reload();
  }, [
    bookingId,
    detail,
    invoiceIdParam,
    invoiceResource,
    effectiveCustomerId,
    eligibleTargetsResource,
  ]);

  const setField = (field: keyof RecordFormState, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if ((!booking && !invoice) || !csrfToken) return;
      if (isExceedingBalance) return;
      setSubmitting(true);
      setError(null);
      try {
        await apiRequest('/finance/payments', {
          method: 'POST',
          csrfToken,
          body: {
            bookingId: bookingId || undefined,
            invoiceId: invoiceIdParam || undefined,
            purpose: 'customer_receipt',
            currency: activeCurrency,
            amount: form.amount,
            method: form.method,
            settledOn: form.settledOn,
            reference: form.reference,
            notes: form.notes,
            requestKey: generateKey(),
          },
        });
        setSuccess(true);
        reloadData();
        setForm((prev) => ({ ...prev, amount: '', reference: '', notes: '' }));
      } catch (err: unknown) {
        const code = err instanceof Error ? err.message : 'SERVER_ERROR';
        setError(
          code === 'CURRENCY_MISMATCH'
            ? isRTL
              ? 'عملة الدفعة لا تتطابق مع عملة الحساب'
              : 'Payment currency does not match account currency'
            : code === 'PAYMENT_EXCEEDS_BALANCE'
              ? isRTL
                ? 'المبلغ المطلوب سداده يتجاوز الرصيد المستحق'
                : 'Payment amount exceeds outstanding balance'
              : isRTL
                ? 'تعذر تسجيل الدفعة. تحقق من المبلغ وأعد المحاولة.'
                : 'Could not record the payment. Check the amount and try again.',
        );
      } finally {
        setSubmitting(false);
      }
    },
    [
      booking,
      invoice,
      csrfToken,
      isExceedingBalance,
      bookingId,
      invoiceIdParam,
      activeCurrency,
      form,
      reloadData,
      isRTL,
    ],
  );

  const handleVerify = useCallback(
    async (paymentId: string) => {
      if (!csrfToken) return;
      setActioningId(paymentId);
      setActionError(null);
      try {
        await apiRequest(`/finance/payments/${encodeURIComponent(paymentId)}/verify`, {
          method: 'POST',
          csrfToken,
          body: { version: 0 },
        });
        reloadData();
      } catch {
        setActionError(isRTL ? 'تعذر اعتماد الدفعة' : 'Could not verify the payment');
      } finally {
        setActioningId(null);
      }
    },
    [csrfToken, reloadData, isRTL],
  );

  const handleVoid = useCallback(
    async (paymentId: string) => {
      if (!csrfToken) return;
      if (
        !confirm(
          isRTL ? 'هل تريد إلغاء هذه الدفعة؟' : 'Are you sure you want to void this payment?',
        )
      )
        return;
      setActioningId(paymentId);
      setActionError(null);
      try {
        await apiRequest(`/finance/payments/${encodeURIComponent(paymentId)}/void`, {
          method: 'POST',
          csrfToken,
          body: { reason: '' },
        });
        reloadData();
      } catch {
        setActionError(isRTL ? 'تعذر إلغاء الدفعة' : 'Could not void the payment');
      } finally {
        setActioningId(null);
      }
    },
    [csrfToken, reloadData, isRTL],
  );

  const handleRefundSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!refundTarget || !csrfToken) return;
      setRefunding(true);
      setRefundError(null);
      try {
        await apiRequest(`/finance/payments/${encodeURIComponent(refundTarget.id)}/refund`, {
          method: 'POST',
          csrfToken,
          body: {
            amount: refundAmount,
            settledOn: new Date().toISOString().slice(0, 10),
            reason: refundReason,
            requestKey: generateKey(),
          },
        });
        setRefundTarget(null);
        setRefundAmount('');
        setRefundReason('');
        reloadData();
      } catch {
        setRefundError(isRTL ? 'تعذر استرداد الدفعة' : 'Could not refund the payment');
      } finally {
        setRefunding(false);
      }
    },
    [refundTarget, csrfToken, refundAmount, refundReason, reloadData, isRTL],
  );

  const handleTargetChange = (value: string) => {
    if (!value) {
      setSearchParams({}, { replace: true });
      return;
    }
    const [type, id] = value.split(':');
    if (type === 'booking') {
      setSearchParams({ bookingId: id }, { replace: true });
    } else if (type === 'invoice') {
      setSearchParams({ invoiceId: id }, { replace: true });
    }
  };

  const handleClearSelection = () => {
    setSearchParams({}, { replace: true });
    setForm((prev) => ({ ...prev, amount: '', reference: '', notes: '' }));
    setError(null);
    setSuccess(false);
  };

  const isAdmin = user?.roles.includes('admin') ?? false;

  const hasTarget = Boolean(booking || invoice);
  const isFullyPaid = booking
    ? booking.paymentStatus === 'fully_paid'
    : outstandingBalanceValue !== null && parseFloat(outstandingBalanceValue) <= 0;

  return (
    <div className="w-full space-y-6 pb-8">
      <FinanceHeading
        title={`${copy.recordPayment}${activeReference ? ` · ${activeReference}` : ''}`}
        description={activeCustomer}
        back
      />
      <FinanceAvailability source={options.data?.source} currency={activeCurrency} />
      <DataState {...options} retry={options.reload} />
      {bookingId && <DataState {...detail} retry={detail.reload} />}
      {invoiceIdParam && !bookingId && (
        <DataState {...invoiceResource} retry={invoiceResource.reload} />
      )}

      {/* Target & Customer Selection Card */}
      <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
              {isRTL ? 'تحديد العميل والحساب المستحق' : 'Select Customer & Receivable Account'}
            </h2>
          </div>
          {hasTarget && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClearSelection}
              className="text-xs"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              {isRTL ? 'تغيير العميل أو الحجز' : 'Change Selection'}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Customer Searchable Dropdown */}
          <Select
            searchable
            id="customer-selection"
            label={isRTL ? 'العميل' : 'Customer'}
            value={effectiveCustomerId}
            onChange={(e) => {
              const cid = e.target.value;
              setSelectedCustomerId(cid);
              if (!cid) {
                handleClearSelection();
              } else if (hasTarget) {
                // If switching customer, clear previous target
                setSearchParams({}, { replace: true });
              }
            }}
          >
            <option value="">{isRTL ? 'اختر العميل…' : 'Select customer…'}</option>
            {(options.data?.customers ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          {/* Eligible Bookings & Invoices Dropdown */}
          <Select
            searchable
            id="target-selection"
            label={isRTL ? 'الحجز أو الفاتورة المؤهلة' : 'Eligible Booking or Invoice'}
            value={
              bookingId ? `booking:${bookingId}` : invoiceIdParam ? `invoice:${invoiceIdParam}` : ''
            }
            disabled={!effectiveCustomerId || eligibleTargetsResource.loading}
            onChange={(e) => handleTargetChange(e.target.value)}
          >
            <option value="">
              {!effectiveCustomerId
                ? isRTL
                  ? 'اختر العميل أولاً لعرض الحسابات المؤهلة'
                  : 'Select customer first to view accounts'
                : eligibleBookings.length === 0 && eligibleInvoices.length === 0
                  ? isRTL
                    ? 'لا توجد مستحقات أو حجوزات مؤهلة لهذا العميل'
                    : 'No eligible bookings or invoices for this customer'
                  : isRTL
                    ? 'اختر الحجز أو الفاتورة للسداد…'
                    : 'Select booking or invoice to pay…'}
            </option>

            {eligibleBookings.length > 0 && (
              <optgroup label={isRTL ? 'الحجوزات المؤهلة' : 'Eligible Bookings'}>
                {eligibleBookings.map((b) => (
                  <option key={`booking:${b.id}`} value={`booking:${b.id}`}>
                    [{isRTL ? 'حجز' : 'Booking'}] {b.reference} ·{' '}
                    {formatFinanceMoney(b.outstandingBalance, b.currency, intlLocale)} (
                    {label(b.paymentStatus)})
                  </option>
                ))}
              </optgroup>
            )}

            {eligibleInvoices.length > 0 && (
              <optgroup label={isRTL ? 'الفواتير المؤهلة' : 'Eligible Invoices'}>
                {eligibleInvoices.map((inv) => (
                  <option key={`invoice:${inv.id}`} value={`invoice:${inv.id}`}>
                    [{isRTL ? 'فاتورة' : 'Invoice'}] {inv.number || inv.referenceCode} ·{' '}
                    {formatFinanceMoney(inv.outstandingBalance, inv.currency, intlLocale)}
                  </option>
                ))}
              </optgroup>
            )}
          </Select>
        </div>

        {selectedCustomerId &&
          !eligibleTargetsResource.loading &&
          eligibleBookings.length === 0 &&
          eligibleInvoices.length === 0 &&
          !hasTarget && (
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 rounded-xl text-xs">
              {isRTL
                ? 'لا توجد حجوزات مؤكدة أو فواتير صادرة عليها مبالغ مستحقة لهذا العميل حاليًا.'
                : 'No confirmed bookings or issued invoices with outstanding balance for this customer.'}
            </div>
          )}
      </div>

      {!hasTarget && (
        <div className="bg-white dark:bg-gray-900 rounded-3xl p-8 text-center text-gray-500 border border-gray-100 dark:border-gray-800">
          <p className="text-sm">
            {isRTL
              ? 'يرجى اختيار العميل ثم تحديد الحجز أو الفاتورة المراد سدادها أعلاه للبدء.'
              : 'Please select a customer and choose an eligible booking or invoice above to proceed.'}
          </p>
        </div>
      )}

      {hasTarget && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Financial Summary & Form */}
          <div className="lg:col-span-2 space-y-6">
            {/* Financial summary KPI Cards */}
            <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
              <h2 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
                {copy.financialSummary}
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-gray-500 text-xs mb-1">{copy.amount}</p>
                  <p className="font-bold bidi-isolate">{money(totalAmountValue)}</p>
                </div>
                <div>
                  <p className="text-gray-500 text-xs mb-1">{copy.paid}</p>
                  <p className="font-bold text-emerald-600 bidi-isolate">
                    {money(paidAmountValue)}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500 text-xs mb-1">{copy.balance}</p>
                  <p className="font-bold text-rose-600 bidi-isolate">
                    {money(outstandingBalanceValue)}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500 text-xs mb-1">{copy.paymentStatus}</p>
                  {booking ? (
                    <StatusBadge
                      variant={
                        booking.paymentStatus === 'fully_paid'
                          ? 'emerald'
                          : booking.paymentStatus === 'overdue'
                            ? 'rose'
                            : 'blue'
                      }
                    >
                      {label(booking.paymentStatus)}
                    </StatusBadge>
                  ) : (
                    <StatusBadge variant={isFullyPaid ? 'emerald' : 'blue'}>
                      {isFullyPaid ? label('fully_paid') : label(invoice?.status || 'issued')}
                    </StatusBadge>
                  )}
                </div>
              </div>
            </div>

            {/* Record payment form */}
            {!isFullyPaid ? (
              <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                    {copy.recordPayment}
                  </h2>
                  {outstandingBalanceValue && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setField('amount', outstandingBalanceValue)}
                      className="text-xs"
                    >
                      {isRTL
                        ? `سداد كامل المستحق (${money(outstandingBalanceValue)})`
                        : `Pay Full Balance (${money(outstandingBalanceValue)})`}
                    </Button>
                  )}
                </div>

                {success && (
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-3 mb-4 text-sm">
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    {isRTL ? 'تم تسجيل الدفعة بنجاح.' : 'Payment recorded successfully.'}
                  </div>
                )}

                {error && (
                  <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 rounded-lg p-3 mb-4 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {error}
                  </div>
                )}

                {isExceedingBalance && (
                  <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 rounded-lg p-3 mb-4 text-sm">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {isRTL
                      ? `مبلغ الدفعة (${money(form.amount)}) يتجاوز إجمالي الرصيد المستحق (${money(outstandingBalanceValue)}).`
                      : `Payment amount (${money(form.amount)}) exceeds outstanding balance (${money(outstandingBalanceValue)}).`}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    void handleSubmit(e);
                  }}
                  className="space-y-6"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Input
                      id="payment-amount"
                      label={`${copy.amount} (${activeCurrency})`}
                      inputMode="decimal"
                      value={form.amount}
                      onChange={(e) => setField('amount', e.target.value)}
                      required
                      placeholder={outstandingBalanceValue || '0.00'}
                    />
                    <Select
                      id="payment-method"
                      label={copy.method}
                      value={form.method}
                      onChange={(e) => setField('method', e.target.value)}
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {label(m)}
                        </option>
                      ))}
                    </Select>
                    <Input
                      id="payment-date"
                      label={copy.paymentDate}
                      type="date"
                      value={form.settledOn}
                      onChange={(e) => setField('settledOn', e.target.value)}
                      required
                    />
                    <Input
                      id="payment-reference"
                      label={copy.reference}
                      value={form.reference}
                      onChange={(e) => setField('reference', e.target.value)}
                      placeholder={isRTL ? 'رقم الإيصال أو التحويل' : 'Receipt / Transfer Ref'}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="payment-notes"
                      className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                    >
                      {copy.notes}
                    </label>
                    <textarea
                      id="payment-notes"
                      rows={3}
                      value={form.notes}
                      onChange={(e) => setField('notes', e.target.value)}
                      className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    />
                  </div>
                  <div className="flex justify-end gap-3">
                    <Button type="button" variant="outline" onClick={() => navigate('/finance')}>
                      {copy.cancel}
                    </Button>
                    <Button
                      type="submit"
                      disabled={submitting || !form.amount || isExceedingBalance}
                    >
                      {submitting ? (isRTL ? 'جارٍ الحفظ…' : 'Saving…') : copy.recordPayment}
                    </Button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-3xl p-6 text-center text-emerald-800 dark:text-emerald-300">
                <CheckCircle className="w-8 h-8 mx-auto mb-2 text-emerald-600 dark:text-emerald-400" />
                <p className="font-semibold text-base mb-1">
                  {isRTL ? 'هذا الحساب مسدد بالكامل' : 'This account is fully paid'}
                </p>
                <p className="text-sm opacity-90">
                  {isRTL
                    ? 'تم تحصيل كافة المستحقات المالية بنجاح ولا يوجد رصيد متبقٍ.'
                    : 'All receivables have been successfully collected. Zero balance remaining.'}
                </p>
              </div>
            )}

            {/* Payment history */}
            <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 shadow-sm border border-gray-100 dark:border-gray-800">
              <h2 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">
                {copy.paymentHistory}
              </h2>
              {actionError && (
                <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 rounded-lg p-3 mb-4 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {actionError}
                </div>
              )}
              <div className="space-y-3">
                {payments.map((payment: FinancePayment) => (
                  <PaymentRow
                    key={payment.id}
                    payment={payment}
                    money={money}
                    label={label}
                    locale={locale}
                    isAdmin={isAdmin}
                    isRTL={isRTL}
                    actioning={actioningId === payment.id}
                    onVerify={() => {
                      void handleVerify(payment.id);
                    }}
                    onVoid={() => {
                      void handleVoid(payment.id);
                    }}
                    onRefund={() => {
                      setRefundTarget(payment);
                      setRefundAmount(payment.amount);
                      setRefundReason('');
                      setRefundError(null);
                    }}
                  />
                ))}
                {!payments.length && <p className="text-sm text-gray-500">{copy.noPayments}</p>}
              </div>
            </div>
          </div>

          {/* Right: Quick actions */}
          <div className="space-y-4">
            {booking && (
              <>
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={() => navigate(`/finance/payments/${booking.id}`)}
                >
                  {copy.viewDetails}
                </Button>
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={() => navigate(`/finance/issue-invoice?bookingId=${booking.id}`)}
                >
                  {copy.issueInvoice}
                </Button>
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={() => navigate(`/finance/supplier-invoice?bookingId=${booking.id}`)}
                >
                  {copy.supplierInvoice}
                </Button>
              </>
            )}
            {invoice && (
              <Button
                className="w-full"
                variant="outline"
                onClick={() => navigate(`/finance/invoices/${invoice.id}`)}
              >
                {copy.viewDetails}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Refund Modal */}
      {refundTarget && (
        <Modal
          isOpen={Boolean(refundTarget)}
          onClose={() => setRefundTarget(null)}
          title={isRTL ? 'استرداد دفعة العميل' : 'Refund Customer Payment'}
        >
          <form onSubmit={(e) => void handleRefundSubmit(e)} className="space-y-4">
            {refundError && (
              <div className="p-3 text-sm text-rose-700 bg-rose-50 dark:bg-rose-900/20 rounded-lg">
                {refundError}
              </div>
            )}
            <p className="text-sm text-gray-500">
              {isRTL
                ? `استرداد من الدفعة ${refundTarget.paymentCode || refundTarget.id} بمبلغ أصلي ${money(refundTarget.amount)}`
                : `Refund from payment ${refundTarget.paymentCode || refundTarget.id} with original amount ${money(refundTarget.amount)}`}
            </p>
            <Input
              id="refund-amount"
              label={`${copy.amount} (${refundTarget.currency})`}
              inputMode="decimal"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              required
            />
            <Input
              id="refund-reason"
              label={isRTL ? 'سبب الاسترداد' : 'Refund Reason'}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder={isRTL ? 'سبب الاسترداد أو الملاحظات' : 'Reason for refund'}
            />
            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => setRefundTarget(null)}>
                {copy.cancel}
              </Button>
              <Button type="submit" variant="danger" disabled={refunding || !refundAmount}>
                {refunding
                  ? isRTL
                    ? 'جارٍ الاسترداد…'
                    : 'Processing…'
                  : isRTL
                    ? 'تأكيد الاسترداد'
                    : 'Confirm Refund'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function PaymentRow({
  payment,
  money,
  label,
  locale,
  isAdmin,
  isRTL,
  actioning,
  onVerify,
  onVoid,
  onRefund,
}: {
  payment: FinancePayment;
  money: (v: string | null) => string;
  label: (s: string) => string;
  locale: 'en' | 'ar';
  isAdmin: boolean;
  isRTL: boolean;
  actioning: boolean;
  onVerify: () => void;
  onVoid: () => void;
  onRefund: () => void;
}) {
  const isRefund = payment.purpose === 'customer_refund';
  return (
    <div className="flex flex-wrap gap-3 items-start justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">
      <div className="flex-1 min-w-0">
        <p className={`font-medium bidi-isolate ${isRefund ? 'text-rose-600' : ''}`}>
          {isRefund ? '-' : ''}
          {money(payment.amount)}
        </p>
        <p className="text-sm text-gray-500">
          {label(payment.purpose)} · {label(payment.method)}
        </p>
        <p className="text-xs text-gray-400">{payment.paymentCode || payment.reference || '—'}</p>
        {payment.settledOn && (
          <p className="text-xs text-gray-400">{formatDate(payment.settledOn, { locale })}</p>
        )}
      </div>
      <div className="flex flex-col items-end gap-2">
        <StatusBadge
          variant={
            payment.status === 'verified'
              ? isRefund
                ? 'rose'
                : 'emerald'
              : payment.status === 'void'
                ? 'gray'
                : 'blue'
          }
        >
          {label(payment.status)}
        </StatusBadge>
        {isAdmin && payment.status === 'pending' && (
          <div className="flex gap-2">
            <button
              type="button"
              disabled={actioning}
              onClick={onVerify}
              className="flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 hover:underline disabled:opacity-50"
            >
              <CheckCircle className="w-3 h-3" />
              {isRTL ? 'اعتماد' : 'Verify'}
            </button>
            <button
              type="button"
              disabled={actioning}
              onClick={onVoid}
              className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50"
            >
              <XCircle className="w-3 h-3" />
              {isRTL ? 'إلغاء' : 'Void'}
            </button>
          </div>
        )}
        {isAdmin && payment.status === 'verified' && payment.purpose === 'customer_receipt' && (
          <button
            type="button"
            disabled={actioning}
            onClick={onRefund}
            className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:underline disabled:opacity-50"
          >
            <RotateCcw className="w-3 h-3" />
            {isRTL ? 'استرداد' : 'Refund'}
          </button>
        )}
      </div>
    </div>
  );
}
