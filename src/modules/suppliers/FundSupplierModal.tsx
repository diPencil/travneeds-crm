import React, { useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { useLocale } from '../../localization/useLocale';
import { useAuth } from '../auth/useAuth';
import { apiRequest, ApiError } from '../../lib/http/api';
import { useToastContext } from '../../hooks/useToastContext';
import { formatFinanceMoney } from '../../../shared/finance/money';

const SUPPORTED_CURRENCIES = ['USD', 'AED', 'SAR', 'EUR', 'GBP', 'EGP', 'KWD', 'QAR'];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  supplierId: string;
  supplierName: string;
  currentBalances?: { currency: string; available: string }[];
  onSuccess: () => void;
}

export function FundSupplierModal({
  isOpen,
  onClose,
  supplierId,
  supplierName,
  currentBalances = [],
  onSuccess,
}: Props) {
  const { isRTL, locale } = useLocale();
  const { csrfToken } = useAuth();
  const toast = useToastContext();

  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [transactionDate, setTransactionDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [externalReference, setExternalReference] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const matched = currentBalances.find((b) => b.currency === currency);
  const currentBalNum = matched ? parseFloat(matched.available) || 0 : 0;
  const fundNum = parseFloat(amount) || 0;
  const projectedBalNum = currentBalNum + fundNum;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!csrfToken || submitting) return;
    if (fundNum <= 0) {
      toast.error(isRTL ? 'يجب إدخال قيمة تمويل أكبر من صفر' : 'Amount must be greater than zero');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest(`/crm/suppliers/${supplierId}/fund`, {
        method: 'POST',
        csrfToken,
        body: {
          amount: fundNum.toFixed(2),
          currency,
          transactionDate,
          paymentMethod,
          externalReference: externalReference.trim() || undefined,
          notes: notes.trim() || undefined,
        },
      });

      toast.success(isRTL ? 'تم تمويل رصيد المورد بنجاح' : 'Supplier balance funded successfully');
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : isRTL
            ? 'تعذر تمويل الرصيد'
            : 'Failed to fund supplier balance',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isRTL ? `تمويل رصيد المورد (${supplierName})` : `Fund Supplier Balance (${supplierName})`
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={isRTL ? 'قيمة التمويل' : 'Funding Amount'}
            type="number"
            step="0.01"
            min="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
          />
          <Select
            label={isRTL ? 'العملة' : 'Currency'}
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {SUPPORTED_CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </Select>
        </div>

        {/* Live Balance Summary */}
        <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 p-4 border border-blue-100 dark:border-blue-900/40 text-xs">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <span className="text-gray-500 block mb-1">
                {isRTL ? 'الرصيد الحالي' : 'Current Balance'}
              </span>
              <strong className="text-sm font-bold text-gray-800 dark:text-gray-100 bidi-isolate">
                {formatFinanceMoney(currentBalNum.toFixed(2), currency, locale)}
              </strong>
            </div>
            <div>
              <span className="text-gray-500 block mb-1">{isRTL ? 'مبلغ التمويل' : 'Funding'}</span>
              <strong className="text-sm font-bold text-emerald-600 dark:text-emerald-400 bidi-isolate">
                +{formatFinanceMoney(fundNum.toFixed(2), currency, locale)}
              </strong>
            </div>
            <div>
              <span className="text-gray-500 block mb-1">
                {isRTL ? 'الرصيد بعد التمويل' : 'Projected Balance'}
              </span>
              <strong className="text-sm font-bold text-blue-600 dark:text-blue-400 bidi-isolate">
                {formatFinanceMoney(projectedBalNum.toFixed(2), currency, locale)}
              </strong>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={isRTL ? 'تاريخ المعاملة' : 'Transaction Date'}
            type="date"
            required
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
          />
          <Select
            label={isRTL ? 'طريقة الدفع' : 'Payment Method'}
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
          >
            <option value="bank_transfer">{isRTL ? 'تحويل بنكي' : 'Bank Transfer'}</option>
            <option value="cash">{isRTL ? 'نقدي (كاش)' : 'Cash'}</option>
            <option value="card">{isRTL ? 'بطاقة بنكية' : 'Card'}</option>
            <option value="gateway">{isRTL ? 'بوابة دفع' : 'Payment Gateway'}</option>
            <option value="other">{isRTL ? 'أخرى' : 'Other'}</option>
          </Select>
        </div>

        <Input
          label={isRTL ? 'المرجع البنكي / الخارجي' : 'External / Bank Reference'}
          value={externalReference}
          onChange={(e) => setExternalReference(e.target.value)}
          placeholder={isRTL ? 'رقم الإيصال أو كود الحوالة…' : 'Receipt / Transfer code...'}
        />

        <Input
          label={isRTL ? 'ملاحظات' : 'Notes'}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={isRTL ? 'أي تفاصيل إضافية…' : 'Additional details...'}
        />

        <div className="flex justify-end gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
          <Button variant="outline" type="button" onClick={onClose} disabled={submitting}>
            {isRTL ? 'إلغاء' : 'Cancel'}
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting
              ? isRTL
                ? 'جارٍ الحفظ…'
                : 'Saving...'
              : isRTL
                ? 'تأكيد التمويل'
                : 'Confirm Funding'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
