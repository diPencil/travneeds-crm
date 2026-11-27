import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  PlusCircle,
  MinusCircle,
  TrendingUp,
  TrendingDown,
  Target,
  SlidersHorizontal,
} from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { useLocale } from '../../localization/useLocale';
import { useAuth } from '../auth/useAuth';
import { apiRequest, ApiError } from '../../lib/http/api';
import { useToastContext } from '../../hooks/useToastContext';
import { formatFinanceMoney } from '../../../shared/finance/money';
import { cn } from '../../utils/cn';

const SUPPORTED_CURRENCIES = ['USD', 'AED', 'SAR', 'EUR', 'GBP', 'EGP', 'KWD', 'QAR'];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  supplierId: string;
  supplierName: string;
  currentBalances?: { currency: string; available: string }[];
  onSuccess: () => void;
}

type AdjustmentMode = 'delta' | 'target';
type Direction = 'credit' | 'debit';

const QUICK_REASONS = [
  { ar: 'تصحيح قيد', en: 'Ledger Correction' },
  { ar: 'فروق أسعار صرف', en: 'Exchange Rate Difference' },
  { ar: 'خصم استقطاع / غرامة', en: 'Deduction / Penalty' },
  { ar: 'تسوية رصيد دائنة', en: 'Credit Settlement' },
  { ar: 'تصفير الحساب', en: 'Zero Out Balance' },
];

export function AdjustSupplierModal({
  isOpen,
  onClose,
  supplierId,
  supplierName,
  currentBalances = [],
  onSuccess,
}: Props) {
  const { isRTL } = useLocale();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isRTL ? `تسوية رصيد المورد (${supplierName})` : `Adjust Supplier Balance (${supplierName})`
      }
      size="md"
    >
      {isOpen && (
        <AdjustSupplierForm
          supplierId={supplierId}
          currentBalances={currentBalances}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
}

function AdjustSupplierForm({
  supplierId,
  currentBalances,
  onClose,
  onSuccess,
}: {
  supplierId: string;
  currentBalances: { currency: string; available: string }[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { isRTL, locale } = useLocale();
  const { csrfToken } = useAuth();
  const toast = useToastContext();

  // Find preferred initial currency (one with an existing non-zero balance if available)
  const defaultCurrency = useMemo(() => {
    const active = currentBalances.find((b) => parseFloat(b.available) !== 0);
    if (active) return active.currency;
    return currentBalances[0]?.currency || 'USD';
  }, [currentBalances]);

  const [currency, setCurrency] = useState(defaultCurrency);
  const [transactionDate, setTransactionDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [mode, setMode] = useState<AdjustmentMode>('delta');
  const [direction, setDirection] = useState<Direction>('credit');
  const [amount, setAmount] = useState('');
  const [targetBalance, setTargetBalance] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const matched = currentBalances.find((b) => b.currency === currency);
  const currentBalNum = matched ? parseFloat(matched.available) || 0 : 0;

  // Calculate net adjustment based on mode
  let netAdjNum = 0;
  if (mode === 'delta') {
    const rawNum = Math.abs(parseFloat(amount) || 0);
    netAdjNum = direction === 'credit' ? rawNum : -rawNum;
  } else {
    const rawTarget = parseFloat(targetBalance);
    if (!isNaN(rawTarget)) {
      netAdjNum = rawTarget - currentBalNum;
    }
  }

  const projectedBalNum = currentBalNum + netAdjNum;

  // Handle amount change in delta mode (if user pastes negative number, switch direction to debit)
  function handleAmountChange(val: string) {
    if (val.startsWith('-')) {
      setDirection('debit');
      setAmount(val.replace('-', ''));
    } else {
      setAmount(val);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!csrfToken || submitting) return;

    if (Math.abs(netAdjNum) < 0.005) {
      toast.error(
        isRTL ? 'يجب أن تكون قيمة التسوية أكبر من صفر' : 'Adjustment amount must not be zero',
      );
      return;
    }

    if (!reason.trim()) {
      toast.error(isRTL ? 'يجب إدخال سبب التسوية' : 'Adjustment reason is required');
      return;
    }

    setSubmitting(true);
    try {
      const absAmount = Math.abs(netAdjNum).toFixed(2);
      const adjDirection = netAdjNum > 0 ? 'credit' : 'debit';

      await apiRequest(`/crm/suppliers/${supplierId}/adjust`, {
        method: 'POST',
        csrfToken,
        body: {
          amount: absAmount,
          direction: adjDirection,
          currency,
          reason: reason.trim(),
          transactionDate,
        },
      });

      toast.success(
        isRTL ? 'تم تسجيل تسوية رصيد المورد بنجاح' : 'Supplier balance adjusted successfully',
      );
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : isRTL
            ? 'تعذر تسوية الرصيد'
            : 'Failed to adjust supplier balance',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-start">
      {/* Row 1: Currency & Transaction Date */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select
          label={isRTL ? 'العملة' : 'Currency'}
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
        >
          {SUPPORTED_CURRENCIES.map((code) => {
            const b = currentBalances.find((item) => item.currency === code);
            const balText = b ? ` (${formatFinanceMoney(b.available, code, locale)})` : '';
            return (
              <option key={code} value={code}>
                {code}
                {balText}
              </option>
            );
          })}
        </Select>

        <Input
          label={isRTL ? 'تاريخ المعاملة' : 'Transaction Date'}
          type="date"
          required
          value={transactionDate}
          onChange={(e) => setTransactionDate(e.target.value)}
        />
      </div>

      {/* Row 2: Adjustment Mode Segmented Control */}
      <div>
        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
          {isRTL ? 'طريقة التسوية' : 'Adjustment Mode'}
        </label>
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700">
          <button
            type="button"
            onClick={() => setMode('delta')}
            className={cn(
              'flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer select-none',
              mode === 'delta'
                ? 'bg-white dark:bg-gray-900 text-blue-600 dark:text-blue-400 shadow-sm border border-gray-200/50 dark:border-gray-700'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white',
            )}
          >
            <SlidersHorizontal size={14} />
            <span>{isRTL ? 'تعديل بمقدار (+ / -)' : 'Adjust by Amount (+ / -)'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('target');
              if (!targetBalance) {
                setTargetBalance(currentBalNum.toFixed(2));
              }
            }}
            className={cn(
              'flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer select-none',
              mode === 'target'
                ? 'bg-white dark:bg-gray-900 text-blue-600 dark:text-blue-400 shadow-sm border border-gray-200/50 dark:border-gray-700'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white',
            )}
          >
            <Target size={14} />
            <span>{isRTL ? 'تعيين رصيد مستهدف' : 'Set Target Balance'}</span>
          </button>
        </div>
      </div>

      {/* Row 3: Mode-Specific Inputs */}
      {mode === 'delta' ? (
        <div className="space-y-3">
          {/* Direction Selection */}
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">
              {isRTL ? 'نوع التأثير على الرصيد' : 'Adjustment Type'}
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDirection('credit')}
                className={cn(
                  'flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl border text-xs font-bold transition-all cursor-pointer',
                  direction === 'credit'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20 shadow-xs'
                    : 'border-gray-200 dark:border-gray-700 hover:bg-slate-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300',
                )}
              >
                <PlusCircle
                  size={16}
                  className={
                    direction === 'credit'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-gray-400'
                  }
                />
                <span>{isRTL ? 'إضافة للرصيد (دائن / زيادة)' : 'Increase Balance (Credit)'}</span>
              </button>

              <button
                type="button"
                onClick={() => setDirection('debit')}
                className={cn(
                  'flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl border text-xs font-bold transition-all cursor-pointer',
                  direction === 'debit'
                    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-700 dark:text-rose-300 ring-2 ring-rose-500/20 shadow-xs'
                    : 'border-gray-200 dark:border-gray-700 hover:bg-slate-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300',
                )}
              >
                <MinusCircle
                  size={16}
                  className={
                    direction === 'debit' ? 'text-rose-600 dark:text-rose-400' : 'text-gray-400'
                  }
                />
                <span>
                  {isRTL ? 'خصم من الرصيد (مدين / إنقاص)' : 'Deduct from Balance (Debit)'}
                </span>
              </button>
            </div>
          </div>

          {/* Amount Field */}
          <Input
            label={
              isRTL
                ? `مبلغ ${direction === 'credit' ? 'الإضافة' : 'الخصم'} (${currency})`
                : `${direction === 'credit' ? 'Addition' : 'Deduction'} Amount (${currency})`
            }
            type="number"
            step="0.01"
            min="0.01"
            required
            value={amount}
            onChange={(e) => handleAmountChange(e.target.value)}
            placeholder="0.00"
          />
        </div>
      ) : (
        <div className="space-y-2">
          <Input
            label={
              isRTL ? `الرصيد النهائي المستهدف (${currency})` : `Target Final Balance (${currency})`
            }
            type="number"
            step="0.01"
            required
            value={targetBalance}
            onChange={(e) => setTargetBalance(e.target.value)}
            placeholder="0.00"
          />
          <p className="text-[11px] text-gray-500 dark:text-gray-400">
            {isRTL
              ? 'سيقوم النظام بحساب فرق التسوية وإضافته أو خصمه تلقائياً للوصول لهذا الرصيد.'
              : 'The system will calculate the required adjustment to achieve this target balance.'}
          </p>
        </div>
      )}

      {/* Live Balance Summary Card */}
      <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/60 p-4 border border-slate-200 dark:border-slate-800 text-xs">
        <div className="grid grid-cols-3 gap-2 text-center divide-x divide-x-reverse divide-gray-200 dark:divide-gray-800">
          {/* Current Balance */}
          <div className="px-1">
            <span className="text-gray-500 dark:text-gray-400 block mb-1 text-[11px] font-semibold">
              {isRTL ? 'الرصيد الحالي' : 'Current Balance'}
            </span>
            <strong className="text-sm font-bold text-gray-800 dark:text-gray-100 bidi-isolate block">
              {formatFinanceMoney(currentBalNum.toFixed(2), currency, locale)}
            </strong>
          </div>

          {/* Adjustment Effect */}
          <div className="px-1">
            <span className="text-gray-500 dark:text-gray-400 block mb-1 text-[11px] font-semibold">
              {isRTL ? 'قيمة التسوية' : 'Adjustment'}
            </span>
            <div className="inline-flex items-center gap-1">
              {netAdjNum > 0 ? (
                <TrendingUp size={13} className="text-emerald-600 dark:text-emerald-400" />
              ) : netAdjNum < 0 ? (
                <TrendingDown size={13} className="text-rose-600 dark:text-rose-400" />
              ) : null}
              <strong
                className={cn(
                  'text-sm font-bold bidi-isolate',
                  netAdjNum > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : netAdjNum < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-gray-500',
                )}
              >
                {netAdjNum > 0 ? `+${netAdjNum.toFixed(2)}` : netAdjNum.toFixed(2)} {currency}
              </strong>
            </div>
          </div>

          {/* Projected Balance */}
          <div className="px-1">
            <span className="text-gray-500 dark:text-gray-400 block mb-1 text-[11px] font-semibold">
              {isRTL ? 'الرصيد بعد التسوية' : 'Balance After'}
            </span>
            <strong
              className={cn(
                'text-sm font-bold bidi-isolate block',
                projectedBalNum < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-blue-600 dark:text-blue-400',
              )}
            >
              {formatFinanceMoney(projectedBalNum.toFixed(2), currency, locale)}
            </strong>
          </div>
        </div>
      </div>

      {/* Negative Balance Notice */}
      {projectedBalNum < 0 && (
        <div className="flex items-center gap-2 p-3 text-xs rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            {isRTL
              ? 'تنبيه: الرصيد بعد التسوية سيكون سالبًا (مديونية / عجز في حساب المورد).'
              : 'Notice: The balance after adjustment will be negative (supplier deficit).'}
          </span>
        </div>
      )}

      {/* Reason Field & Quick Tags */}
      <div className="space-y-1.5">
        <Input
          label={isRTL ? 'سبب وبيان التسوية' : 'Adjustment Reason / Notes'}
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={
            isRTL
              ? 'مثال: تصحيح خطأ قيد، تسوية فروق أسعار، بونص…'
              : 'e.g. Ledger correction, price difference, credit bonus...'
          }
        />
        {/* Quick Reason Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          <span className="text-[10px] text-gray-400 font-semibold self-center me-1">
            {isRTL ? 'أسباب شائعة:' : 'Quick tags:'}
          </span>
          {QUICK_REASONS.map((item) => {
            const label = isRTL ? item.ar : item.en;
            return (
              <button
                key={item.en}
                type="button"
                onClick={() => setReason(label)}
                className="px-2 py-0.5 rounded-lg bg-gray-100 hover:bg-blue-50 dark:bg-gray-800 dark:hover:bg-blue-950/40 text-[11px] font-medium text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer border border-transparent hover:border-blue-200 dark:hover:border-blue-800"
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Actions */}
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
              ? 'تأكيد التسوية'
              : 'Confirm Adjustment'}
        </Button>
      </div>
    </form>
  );
}
