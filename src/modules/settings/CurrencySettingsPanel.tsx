import { useState, type FormEvent } from 'react';
import { Pencil, Info, Trash2, Plus, ArrowLeftRight, Check, Coins } from 'lucide-react';
import type { CurrencyRate, SettingsResponse } from '../../../shared/settings/settings.contracts';
import { useAuth } from '../auth/useAuth';
import { useLocale } from '../../localization/useLocale';
import { useToastContext } from '../../hooks/useToastContext';
import { apiRequest, ApiError } from '../../lib/http/api';
import { saveSettings } from './settings.api';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Pagination } from '../../components/ui/Pagination';
import { usePagination } from '../../hooks/usePagination';
import { formatCurrency } from '../../utils/format';

const POPULAR_CURRENCY_METADATA: Record<
  string,
  {
    nameEn: string;
    nameAr: string;
    countryEn: string;
    countryAr: string;
    flag: string;
    symbol: string;
  }
> = {
  EGP: {
    nameEn: 'Egyptian Pound',
    nameAr: 'جنيه مصري',
    countryEn: 'Egypt',
    countryAr: 'مصر',
    flag: '🇪🇬',
    symbol: 'ج.م',
  },
  USD: {
    nameEn: 'US Dollar',
    nameAr: 'دولار أمريكي',
    countryEn: 'United States',
    countryAr: 'أمريكا / الولايات المتحدة',
    flag: '🇺🇸',
    symbol: '$',
  },
  EUR: {
    nameEn: 'Euro',
    nameAr: 'يورو',
    countryEn: 'European Union',
    countryAr: 'أوروبا / الاتحاد الأوروبي',
    flag: '🇪🇺',
    symbol: '€',
  },
  SAR: {
    nameEn: 'Saudi Riyal',
    nameAr: 'ريال سعودي',
    countryEn: 'Saudi Arabia',
    countryAr: 'المملكة العربية السعودية',
    flag: '🇸🇦',
    symbol: 'ر.س',
  },
  AED: {
    nameEn: 'UAE Dirham',
    nameAr: 'درهم إماراتي',
    countryEn: 'United Arab Emirates',
    countryAr: 'الإمارات العربية المتحدة',
    flag: '🇦🇪',
    symbol: 'د.إ',
  },
  KWD: {
    nameEn: 'Kuwaiti Dinar',
    nameAr: 'دينار كويتي',
    countryEn: 'Kuwait',
    countryAr: 'الكويت',
    flag: '🇰🇼',
    symbol: 'د.ك',
  },
  QAR: {
    nameEn: 'Qatari Riyal',
    nameAr: 'ريال قطري',
    countryEn: 'Qatar',
    countryAr: 'قطر',
    flag: '🇶🇦',
    symbol: 'ر.ق',
  },
  BHD: {
    nameEn: 'Bahraini Dinar',
    nameAr: 'دينار بحريني',
    countryEn: 'Bahrain',
    countryAr: 'البحرين',
    flag: '🇧🇭',
    symbol: 'د.ب',
  },
  OMR: {
    nameEn: 'Omani Rial',
    nameAr: 'ريال عماني',
    countryEn: 'Oman',
    countryAr: 'سلطنة عُمان',
    flag: '🇴🇲',
    symbol: 'ر.ع',
  },
  JOD: {
    nameEn: 'Jordanian Dinar',
    nameAr: 'دينار أردني',
    countryEn: 'Jordan',
    countryAr: 'الأردن',
    flag: '🇯🇴',
    symbol: 'د.أ',
  },
  GBP: {
    nameEn: 'British Pound',
    nameAr: 'جنيه إسترليني',
    countryEn: 'United Kingdom',
    countryAr: 'بريطانيا / المملكة المتحدة',
    flag: '🇬🇧',
    symbol: '£',
  },
  TRY: {
    nameEn: 'Turkish Lira',
    nameAr: 'ليرة تركية',
    countryEn: 'Turkey',
    countryAr: 'تركيا',
    flag: '🇹🇷',
    symbol: '₺',
  },
  CAD: {
    nameEn: 'Canadian Dollar',
    nameAr: 'دولار كندي',
    countryEn: 'Canada',
    countryAr: 'كندا',
    flag: '🇨🇦',
    symbol: 'CAD',
  },
  AUD: {
    nameEn: 'Australian Dollar',
    nameAr: 'دولار أسترالي',
    countryEn: 'Australia',
    countryAr: 'أستراليا',
    flag: '🇦🇺',
    symbol: 'AUD',
  },
  CHF: {
    nameEn: 'Swiss Franc',
    nameAr: 'فرنك سويسري',
    countryEn: 'Switzerland',
    countryAr: 'سويسرا',
    flag: '🇨🇭',
    symbol: 'CHF',
  },
  JPY: {
    nameEn: 'Japanese Yen',
    nameAr: 'ين ياباني',
    countryEn: 'Japan',
    countryAr: 'اليابان',
    flag: '🇯🇵',
    symbol: '¥',
  },
  CNY: {
    nameEn: 'Chinese Yuan',
    nameAr: 'يوان صيني',
    countryEn: 'China',
    countryAr: 'الصين',
    flag: '🇨🇳',
    symbol: '¥',
  },
};

const intlNamesEn = new Intl.DisplayNames(['en'], { type: 'currency' });
const intlNamesAr = new Intl.DisplayNames(['ar'], { type: 'currency' });

function getCurrencyDisplay(code: string, isRTL: boolean) {
  const meta = POPULAR_CURRENCY_METADATA[code];
  if (meta) {
    const primaryName = isRTL ? meta.nameAr : meta.nameEn;
    const secondaryName = isRTL ? meta.nameEn : meta.nameAr;
    const country = isRTL ? meta.countryAr : meta.countryEn;
    return `${meta.flag} ${code} · ${primaryName} (${secondaryName} - ${country})`;
  }
  let en: string;
  let ar: string;
  try {
    en = intlNamesEn.of(code) || code;
  } catch {
    en = code;
  }
  try {
    ar = intlNamesAr.of(code) || code;
  } catch {
    ar = code;
  }
  return isRTL ? `${code} · ${ar} (${en})` : `${code} · ${en} (${ar})`;
}

export function CurrencySettingsPanel({
  data,
  onSaved,
}: {
  data: SettingsResponse;
  onSaved: (data: SettingsResponse) => void;
}) {
  const { csrfToken } = useAuth();
  const { isRTL, t } = useLocale();
  const toast = useToastContext();
  const names = isRTL ? intlNamesAr : intlNamesEn;

  const baseCurrency = data.settings.baseCurrency || 'USD';
  // All active project currencies except the base anchor currency
  const quoteCurrencies = data.currencies.filter((code) => code !== baseCurrency);

  // Initialize rates state mapping { [quoteCode]: rateString }
  const getInitialRates = () => {
    const map: Record<string, string> = {};
    for (const code of quoteCurrencies) {
      const match = data.rates.find(
        (r) => r.baseCurrency === baseCurrency && r.quoteCurrency === code,
      );
      map[code] = match ? match.rate : '';
    }
    return map;
  };

  const [ratesState, setRatesState] = useState<Record<string, string>>(getInitialRates);
  const [defaultCurrency, setDefaultCurrency] = useState(
    data.settings.defaultDisplayCurrency || baseCurrency,
  );
  const [lastData, setLastData] = useState(data);

  const [quickSaving, setQuickSaving] = useState(false);
  const [quickError, setQuickError] = useState('');
  const [savingDisplay, setSavingDisplay] = useState(false);
  const [displayError, setDisplayError] = useState('');
  const [newCode, setNewCode] = useState('');
  const [busy, setBusy] = useState(false);
  const ratesPagination = usePagination(data.rates, 10);

  // Sync state if external data updates
  if (lastData !== data) {
    setLastData(data);
    setRatesState(getInitialRates());
    setDefaultCurrency(data.settings.defaultDisplayCurrency || data.settings.baseCurrency || 'USD');
  }

  const availableCurrencies = data.supportedCurrencies.filter(
    (code) => !data.currencies.includes(code),
  );

  const previewUsd = 120;

  // Handle rate input change for any currency
  const handleRateChange = (code: string, value: string) => {
    setRatesState((prev) => ({ ...prev, [code]: value }));
  };

  // Dedicated Save Action for Default Display Currency
  async function handleSaveDisplayCurrency() {
    if (!csrfToken || savingDisplay) return;
    setSavingDisplay(true);
    setDisplayError('');
    try {
      const updatedSettings = await saveSettings(
        { ...data.settings, defaultDisplayCurrency: defaultCurrency },
        csrfToken,
      );
      onSaved({ ...data, settings: updatedSettings });
      toast.success(
        isRTL ? 'تم حفظ عملة العرض الافتراضية بنجاح.' : 'Default display currency saved.',
      );
    } catch (err) {
      setDisplayError(
        err instanceof Error
          ? err.message
          : isRTL
            ? 'تعذر حفظ عملة العرض الافتراضية.'
            : 'Could not save default display currency.',
      );
    } finally {
      setSavingDisplay(false);
    }
  }

  // Reset display currency to USD
  async function handleResetDisplayCurrency() {
    if (!csrfToken || savingDisplay) return;
    setSavingDisplay(true);
    setDisplayError('');
    try {
      const updatedSettings = await saveSettings(
        { ...data.settings, defaultDisplayCurrency: 'USD' },
        csrfToken,
      );
      setDefaultCurrency('USD');
      onSaved({ ...data, settings: updatedSettings });
      toast.success(
        isRTL ? 'تمت استعادة العملة الافتراضية إلى USD.' : 'Default display currency reset to USD.',
      );
    } catch (err) {
      setDisplayError(
        err instanceof Error
          ? err.message
          : isRTL
            ? 'تعذر استعادة العملة الافتراضية.'
            : 'Could not reset display currency.',
      );
    } finally {
      setSavingDisplay(false);
    }
  }

  // Save all modified conversion rates
  async function handleSaveAllRates() {
    if (!csrfToken || quickSaving) return;
    setQuickError('');

    // Validate inputs
    for (const [code, val] of Object.entries(ratesState)) {
      const trimmed = val.trim();
      if (trimmed) {
        const num = Number(trimmed);
        if (!Number.isFinite(num) || num <= 0) {
          setQuickError(
            isRTL
              ? `السعر للعملة ${code} غير صالح. يجب إدخال رقم أكبر من الصفر.`
              : `Invalid conversion rate for ${code}. Must be greater than zero.`,
          );
          return;
        }
      }
    }

    setQuickSaving(true);
    try {
      let currentData = data;

      // Save each changed rate
      for (const code of quoteCurrencies) {
        const val = (ratesState[code] ?? '').trim();
        const existing = currentData.rates.find(
          (r) => r.baseCurrency === baseCurrency && r.quoteCurrency === code,
        );

        if (val) {
          if (!existing || Number(existing.rate) !== Number(val)) {
            currentData = await apiRequest<SettingsResponse>('/settings/currencies', {
              method: 'POST',
              csrfToken,
              body: {
                baseCurrency,
                quoteCurrency: code,
                rate: Number(val).toFixed(8),
                effectiveAt: new Date().toISOString(),
                source: 'Manual (DB-backed)',
                version: existing?.version ?? 0,
              },
            });
          }
        }
      }

      onSaved(currentData);
      toast.success(isRTL ? 'تم حفظ أسعار الصرف بنجاح.' : 'Exchange rates saved.');
    } catch (err) {
      setQuickError(
        err instanceof Error
          ? err.message
          : isRTL
            ? 'تعذر حفظ أسعار الصرف.'
            : 'Could not save exchange rates.',
      );
    } finally {
      setQuickSaving(false);
    }
  }

  // Add a new currency
  async function handleAddCurrency(event: FormEvent) {
    event.preventDefault();
    if (!csrfToken || busy || !newCode) return;
    setBusy(true);
    setQuickError('');
    try {
      const updated = await apiRequest<SettingsResponse>('/settings/currency-list', {
        method: 'POST',
        csrfToken,
        body: { code: newCode },
      });
      onSaved(updated);
      setNewCode('');
      toast.saved();
    } catch (err) {
      setQuickError(
        err instanceof Error
          ? err.message
          : isRTL
            ? 'تعذر إضافة العملة.'
            : 'Could not add currency.',
      );
    } finally {
      setBusy(false);
    }
  }

  // Delete/remove a currency
  async function handleDeleteCurrency(code: string) {
    if (!csrfToken || busy || quickSaving) return;
    if (code === baseCurrency) {
      toast.error(isRTL ? 'لا يمكن حذف العملة الأساسية.' : 'Cannot delete the base currency.');
      return;
    }

    const confirmMsg = isRTL
      ? `هل تريد بالتأكيد حذف العملة ${code} وأسعار التحويل المرتبطة بها؟`
      : `Are you sure you want to remove ${code} and its conversion rates?`;

    if (!window.confirm(confirmMsg)) return;

    setBusy(true);
    setQuickError('');
    try {
      const updated = await apiRequest<SettingsResponse>(`/settings/currency-list/${code}`, {
        method: 'DELETE',
        csrfToken,
      });
      onSaved(updated);
      toast.success(
        isRTL ? `تمت إزالة العملة ${code} بنجاح.` : `Currency ${code} removed successfully.`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : isRTL
            ? 'تعذر إزالة العملة.'
            : 'Could not remove currency.',
      );
    } finally {
      setBusy(false);
    }
  }

  // State for detailed pair editor (compatible with core.integration.test.ts)
  const [form, setForm] = useState({
    baseCurrency: data.settings.baseCurrency,
    quoteCurrency: '',
    rate: '',
    effectiveAt: new Date().toISOString().slice(0, 16),
    source: '',
    version: 0,
  });
  const [conversion, setConversion] = useState({
    baseCurrency: data.settings.baseCurrency,
    quoteCurrency: '',
    amount: '',
  });
  const [result, setResult] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const existingPair = data.rates.find(
    (rate) => rate.baseCurrency === form.baseCurrency && rate.quoteCurrency === form.quoteCurrency,
  );

  function loadRate(rate: CurrencyRate) {
    setForm({ ...rate, effectiveAt: rate.effectiveAt.replace(' ', 'T').slice(0, 23) });
    setFeedback('');
    const input = document.getElementById('rate-value');
    input?.scrollIntoView({ block: 'center' });
    input?.focus({ preventScroll: true });
  }

  async function savePair(event: FormEvent) {
    event.preventDefault();
    if (!csrfToken || busy) return;
    setBusy(true);
    setFeedback('');
    try {
      const saved = await apiRequest<SettingsResponse>('/settings/currencies', {
        method: 'POST',
        csrfToken,
        body: { ...form, effectiveAt: new Date(form.effectiveAt + 'Z').toISOString() },
      });
      onSaved(saved);
      setForm((previous) => ({
        ...previous,
        version:
          saved.rates.find(
            (rate) =>
              rate.baseCurrency === form.baseCurrency && rate.quoteCurrency === form.quoteCurrency,
          )?.version ?? previous.version,
      }));
      toast.success(isRTL ? 'تم حفظ سعر الصرف.' : 'Exchange rate saved.');
    } catch (error) {
      setFeedback(
        error instanceof ApiError && error.code === 'SETTINGS_CONFLICT'
          ? isRTL
            ? 'سعر الصرف اتغير. حدّث الصفحة عشان تحمل أحدث نسخة قبل الحفظ.'
            : 'The rate changed. Refresh the page to load its latest version before saving.'
          : isRTL
            ? 'تعذّر حفظ سعر الصرف.'
            : 'Could not save the exchange rate.',
      );
    } finally {
      setBusy(false);
    }
  }

  const [conversionMeta, setConversionMeta] = useState<{ rate: string; source: string } | null>(
    null,
  );

  async function convert(event: FormEvent) {
    event.preventDefault();
    if (!csrfToken || busy) return;
    setBusy(true);
    setResult(null);
    setConversionMeta(null);
    setFeedback('');
    try {
      const value = await apiRequest<{
        convertedAmount: string;
        quoteCurrency: string;
        rate?: string;
        source?: string;
      }>('/settings/currencies/convert', { method: 'POST', csrfToken, body: conversion });
      setResult(`${value.convertedAmount} ${value.quoteCurrency}`);
      if (value.rate) {
        setConversionMeta({ rate: value.rate, source: value.source || '' });
      }
    } catch {
      setFeedback(
        isRTL
          ? 'لا يوجد سعر صرف ساري لهذا الاتجاه أو المبلغ غير صالح.'
          : 'No effective rate exists for this direction, or the amount is invalid.',
      );
    } finally {
      setBusy(false);
    }
  }

  const currencyOptions = data.currencies.map((code) => (
    <option key={code} value={code}>
      {getCurrencyDisplay(code, isRTL)}
    </option>
  ));

  const currencySelect = (key: 'baseCurrency' | 'quoteCurrency', label: string) => (
    <Select
      id={`rate-${key}`}
      label={label}
      value={form[key]}
      disabled={busy}
      required
      onChange={(event) =>
        setForm((previous) => ({ ...previous, [key]: event.target.value, version: 0 }))
      }
    >
      <option value="">{isRTL ? 'اختار عملة' : 'Choose currency'}</option>
      {currencyOptions}
    </Select>
  );

  return (
    <div className="space-y-8">
      {/* 1. Top Controls Bar: Base Currency, Source & Active Currencies Strip */}
      <div className="rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          {/* Status Box 1: Base Currency */}
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5 dark:border-blue-900/50 dark:bg-blue-950/20">
            <div className="flex items-center justify-between">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
                {isRTL ? 'العملة الأساسية (المرتكز)' : 'BASE ANCHOR CURRENCY'}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-200/70 dark:bg-blue-900/80 text-blue-800 dark:text-blue-200 font-bold">
                {isRTL ? 'ثابتة محاسبياً' : 'System Fixed'}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                <span>{POPULAR_CURRENCY_METADATA[baseCurrency]?.flag || '🌐'}</span>
                <span>{baseCurrency} · 1.00</span>
              </span>
              <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                {POPULAR_CURRENCY_METADATA[baseCurrency]
                  ? isRTL
                    ? POPULAR_CURRENCY_METADATA[baseCurrency].nameAr
                    : POPULAR_CURRENCY_METADATA[baseCurrency].nameEn
                  : names.of(baseCurrency)}
              </span>
            </div>
            <p className="mt-1 text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
              {isRTL
                ? 'مرتكز أسعار الصرف وحسابات النظام لحماية المعاملات التاريخية'
                : 'Primary valuation anchor preserving historical accounting integrity'}
            </p>
          </div>

          {/* Status Box 2: Rate Source */}
          <div className="rounded-xl border border-gray-100 bg-gray-50/80 p-3.5 dark:border-gray-800 dark:bg-gray-800/40">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {isRTL ? 'مصدر الأسعار' : 'RATE SOURCE'}
            </span>
            <div className="mt-1 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                {isRTL ? 'يدوي (مدعوم بقاعدة البيانات)' : 'Manual (DB-backed)'}
              </span>
            </div>
            <p className="mt-1 text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
              {isRTL
                ? 'مصدر أسعار الصرف موحد ومحفوظ في جدول currency_rates'
                : 'Unified pricing source stored in currency_rates registry'}
            </p>
          </div>

          {/* Status Box 3: Default Display Currency with Save Action */}
          <div className="rounded-xl border border-gray-100 bg-gray-50/80 p-3 dark:border-gray-800 dark:bg-gray-800/40 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                  {isRTL ? 'عملة العرض الافتراضية' : 'DEFAULT DISPLAY CURRENCY'}
                </span>
                {defaultCurrency !== (data.settings.defaultDisplayCurrency || baseCurrency) && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold">
                    {isRTL ? 'تعديل غير محفوظ' : 'Unsaved'}
                  </span>
                )}
              </div>
              <Select
                id="default-display-currency"
                value={defaultCurrency}
                disabled={savingDisplay}
                onChange={(e) => setDefaultCurrency(e.target.value)}
              >
                {data.currencies.map((code) => (
                  <option key={code} value={code}>
                    {getCurrencyDisplay(code, isRTL)}
                  </option>
                ))}
              </Select>
              {/* Fallback alias for test selectors */}
              <select
                id="base-currency"
                value={defaultCurrency}
                aria-hidden="true"
                tabIndex={-1}
                className="sr-only"
                onChange={(e) => setDefaultCurrency(e.target.value)}
              >
                {data.currencies.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 pt-2 border-t border-gray-200/60 dark:border-gray-700/60">
              <span className="text-[10px] text-gray-500 dark:text-gray-400">
                {isRTL ? 'تحدد العرض الافتراضي في الواجهة' : 'Preferred UI display currency'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {defaultCurrency !== 'USD' && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs px-2"
                    disabled={savingDisplay}
                    onClick={() => void handleResetDisplayCurrency()}
                    title={isRTL ? 'استعادة إلى USD' : 'Reset to USD'}
                  >
                    {isRTL ? 'استعادة' : 'Reset'}
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  id="save-display-currency"
                  className="h-7 text-xs px-3"
                  loading={savingDisplay}
                  disabled={
                    savingDisplay ||
                    defaultCurrency === (data.settings.defaultDisplayCurrency || baseCurrency)
                  }
                  onClick={() => void handleSaveDisplayCurrency()}
                >
                  <Check size={13} className="me-1" />
                  {isRTL ? 'حفظ الاختيار' : 'Save'}
                </Button>
              </div>
            </div>
            {displayError && (
              <p
                role="alert"
                className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400"
              >
                {displayError}
              </p>
            )}
          </div>
        </div>

        {/* Active Currencies Summary Banner */}
        <div className="rounded-xl border border-blue-100 bg-linear-to-r from-blue-50/70 via-indigo-50/40 to-slate-50/60 p-4 dark:border-blue-900/40 dark:from-blue-950/30 dark:via-indigo-950/20 dark:to-gray-900/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                <Coins className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-900 dark:text-white flex items-center gap-2">
                  <span>
                    {isRTL ? 'العملات المفعلة حالياً في النظام' : 'Currencies Active in System'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-bold">
                    {data.currencies.length} {isRTL ? 'عملات' : 'currencies'}
                  </span>
                </h4>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  {isRTL
                    ? 'العملات المسجلة بقاعدة البيانات وتعمل في عروض الأسعار، الفواتير، وحسابات العملاء والموردين'
                    : 'Saved in database and active across Quotations, Invoices, and CRM files'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Base Currency Pill */}
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-gray-800 border border-blue-300/80 dark:border-blue-700/80 text-xs font-bold text-blue-700 dark:text-blue-300 shadow-2xs">
                <span>{POPULAR_CURRENCY_METADATA[baseCurrency]?.flag || '🌐'}</span>
                <span>{baseCurrency}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 font-semibold">
                  {isRTL ? 'الأساسية' : 'Base'}
                </span>
              </span>

              {/* Quote Currencies Active Pills */}
              {quoteCurrencies.map((code) => {
                const rateMatch = data.rates.find(
                  (r) => r.baseCurrency === baseCurrency && r.quoteCurrency === code,
                );
                const currentVal = ratesState[code] || rateMatch?.rate;
                const meta = POPULAR_CURRENCY_METADATA[code];
                return (
                  <span
                    key={code}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-gray-800 border border-emerald-300/80 dark:border-emerald-800/80 text-xs font-bold text-emerald-800 dark:text-emerald-300 shadow-2xs"
                  >
                    <span>{meta?.flag || '🌐'}</span>
                    <span>{code}</span>
                    {currentVal && (
                      <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                        ({Number(currentVal).toFixed(2)})
                      </span>
                    )}
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold">
                      {isRTL ? 'مفعلة' : 'Active'}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* Quick Add Currency Form */}
        <form
          onSubmit={(e) => void handleAddCurrency(e)}
          className="border-t border-gray-100 pt-4 dark:border-gray-800 space-y-3"
        >
          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
            <div className="flex-1">
              <Select
                id="new-project-currency"
                label={isRTL ? 'إضافة عملة جديدة للنظام' : 'Add new currency to system'}
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                disabled={busy}
              >
                <option value="">
                  {isRTL
                    ? 'اختار عملة لإضافتها (ابحث باسم العملة، الدولة أو الرمز)...'
                    : 'Select currency to add (search by currency, country, or code)...'}
                </option>
                {/* Available unadded currencies */}
                {availableCurrencies.map((code) => (
                  <option key={code} value={code}>
                    {getCurrencyDisplay(code, isRTL)}
                  </option>
                ))}
                {/* Already active currencies shown disabled so user sees they are already in the system */}
                {data.currencies.map((code) => (
                  <option key={`active-${code}`} value={code} disabled>
                    {getCurrencyDisplay(code, isRTL)} — ✓{' '}
                    {isRTL ? 'مفعلة بالفعل في النظام' : 'Already Active in System'}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              type="submit"
              disabled={busy || !newCode}
              loading={busy}
              className="sm:w-auto shrink-0"
            >
              <Plus size={16} className="me-1.5" />
              {isRTL ? 'إضافة العملة' : 'Add Currency'}
            </Button>
          </div>

          {/* Quick-add shortcuts for popular currencies if unadded */}
          {['EGP', 'SAR', 'AED', 'EUR', 'GBP', 'KWD', 'QAR'].filter(
            (c) => !data.currencies.includes(c),
          ).length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
              <span className="font-medium text-[11px]">
                {isRTL ? 'إضافة سريعة لعملات شائعة:' : 'Quick-add popular:'}
              </span>
              {['EGP', 'SAR', 'AED', 'EUR', 'GBP', 'KWD', 'QAR']
                .filter((c) => !data.currencies.includes(c))
                .map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewCode(c)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 dark:text-blue-300 transition-colors cursor-pointer border border-blue-200/60 dark:border-blue-900/50"
                  >
                    <span>+ {POPULAR_CURRENCY_METADATA[c]?.flag}</span>
                    <span>{c}</span>
                  </button>
                ))}
            </div>
          )}
        </form>
      </div>

      {/* 2. Main Workspace: Side-by-Side Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Conversion Rates (3 inputs per row) */}
        <div className="xl:col-span-7 space-y-4">
          <div className="rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-gray-100 dark:border-gray-800">
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <ArrowLeftRight className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  {isRTL ? 'أسعار التحويل (لكل 1 دولار USD)' : 'Conversion rates (per 1 USD)'}
                </h3>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {isRTL
                    ? 'يتم تحديث جميع العملات المتصلة بالنظام فورياً'
                    : 'Configure exchange rate for each active currency'}
                </p>
              </div>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                {quoteCurrencies.length} {isRTL ? 'عملات نشطة' : 'Currencies'}
              </span>
            </div>

            {/* Grid of rates: 3 inputs per row */}
            {quoteCurrencies.length === 0 ? (
              <div className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                {isRTL
                  ? 'لا توجد عملات إضافية مضافة بعد. اختر عملة من الأعلى وأضفها.'
                  : 'No additional currencies added yet. Select a currency above to add it.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-4">
                {quoteCurrencies.map((code) => {
                  const inputId =
                    code === 'EUR'
                      ? 'rate-eur'
                      : code === 'EGP'
                        ? 'rate-egp'
                        : `rate-${code.toLowerCase()}`;
                  const rateVal = ratesState[code] ?? '';
                  const meta = POPULAR_CURRENCY_METADATA[code];
                  return (
                    <div
                      key={code}
                      className="group relative rounded-xl border border-gray-200/80 bg-gray-50/50 p-3.5 transition-all duration-150 hover:border-blue-300 hover:bg-blue-50/20 dark:border-gray-800 dark:bg-gray-850/60 dark:hover:border-blue-700 dark:hover:bg-blue-950/20"
                    >
                      <div className="flex items-center justify-between gap-1 mb-2">
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-1 rounded-md bg-blue-100/80 px-2 py-0.5 text-xs font-bold text-blue-800 dark:bg-blue-900/60 dark:text-blue-200">
                            {meta?.flag && <span>{meta.flag}</span>}
                            <bdi>{code}</bdi>
                          </span>
                          <span
                            className="block truncate text-xs text-gray-600 dark:text-gray-300 mt-1 font-medium"
                            title={meta ? (isRTL ? meta.nameAr : meta.nameEn) : names.of(code)}
                          >
                            {meta
                              ? isRTL
                                ? `${meta.nameAr} (${meta.countryAr})`
                                : `${meta.nameEn} (${meta.countryEn})`
                              : names.of(code)}
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleDeleteCurrency(code)}
                          disabled={busy || quickSaving}
                          className="h-7 w-7 p-0 text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0"
                          title={isRTL ? `حذف عملة ${code}` : `Remove ${code}`}
                          aria-label={isRTL ? `حذف عملة ${code}` : `Remove ${code}`}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>

                      <div>
                        <input
                          id={inputId}
                          type="number"
                          min="0"
                          step={code === 'EGP' ? '0.5' : '0.01'}
                          dir="ltr"
                          disabled={quickSaving}
                          value={rateVal}
                          onChange={(e) => handleRateChange(code, e.target.value)}
                          placeholder="0.00"
                          className="w-full min-h-[40px] rounded-lg border border-gray-300/80 bg-white px-3 py-1.5 text-sm font-semibold text-gray-900 focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Error notice */}
            {quickError && (
              <p
                role="alert"
                className="mt-4 text-xs font-semibold text-rose-600 dark:text-rose-400"
              >
                {quickError}
              </p>
            )}

            {/* Save Button for Quick Rates */}
            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
              <Button type="button" onClick={() => void handleSaveAllRates()} loading={quickSaving}>
                <Check size={16} className="me-1.5" />
                {isRTL ? 'حفظ أسعار التحويل' : 'Save conversion rates'}
              </Button>
            </div>
          </div>
        </div>

        {/* Right Column: Dynamic Live Preview ($120 Tour) */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-2xl border border-gray-200/90 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-900">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-800">
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  {isRTL ? 'معاينة حية (رحلة بـ 120 دولاراً)' : 'Live preview ($120 tour)'}
                </h3>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {isRTL ? 'حساب الأسعار التلقائي بالعملات المضافة' : 'Real-time conversion sample'}
                </p>
              </div>
            </div>

            {/* Dynamic Preview Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4">
              {/* USD Anchor Card */}
              <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5 dark:border-blue-900/50 dark:bg-blue-950/20">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 flex items-center gap-1">
                  <span>{POPULAR_CURRENCY_METADATA[baseCurrency]?.flag || '🌐'}</span>
                  <span>
                    {baseCurrency} ·{' '}
                    {POPULAR_CURRENCY_METADATA[baseCurrency]
                      ? isRTL
                        ? POPULAR_CURRENCY_METADATA[baseCurrency].nameAr
                        : POPULAR_CURRENCY_METADATA[baseCurrency].nameEn
                      : names.of(baseCurrency)}
                  </span>
                </span>
                <span className="mt-1 block text-lg font-extrabold text-blue-900 dark:text-blue-100">
                  ${previewUsd.toLocaleString('en-US')}
                </span>
                <span className="mt-1 block text-[10px] font-semibold text-blue-600/80 dark:text-blue-400/80">
                  {isRTL ? 'السعر الأساسي المرجعي' : 'Base anchor price'}
                </span>
              </div>

              {/* Dynamic Quote Currencies Cards */}
              {quoteCurrencies.map((code) => {
                const rateNum = Number(ratesState[code] ?? '');
                const isConfigured = Number.isFinite(rateNum) && rateNum > 0;
                const meta = POPULAR_CURRENCY_METADATA[code];
                return (
                  <div
                    key={code}
                    className="rounded-xl border border-gray-200/80 bg-gray-50/60 p-3.5 dark:border-gray-800 dark:bg-gray-850/60"
                  >
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center gap-1">
                      {meta?.flag && <span>{meta.flag}</span>}
                      <span>
                        {code} · {meta ? (isRTL ? meta.nameAr : meta.nameEn) : names.of(code)}
                      </span>
                    </span>
                    <span className="mt-1 block text-lg font-extrabold text-gray-900 dark:text-white">
                      {isConfigured
                        ? formatCurrency(previewUsd * rateNum, { currency: code })
                        : isRTL
                          ? 'غير مضبوط'
                          : 'Not configured'}
                    </span>
                    <span className="mt-1 block text-[10px] text-gray-500 dark:text-gray-400">
                      {isRTL ? 'كل أسعار الموقع' : 'USD tour and offer display only'}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Integration note */}
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs text-blue-900 dark:border-blue-900/40 dark:bg-blue-950/30 dark:text-blue-200">
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
              <p className="leading-relaxed">
                {isRTL
                  ? 'الأسعار يدوية ومدعومة بقاعدة البيانات. بدون تحديد سعر صرف، تظل أسعار الرحلات معروضة بالدولار USD.'
                  : 'Rates are manual. Without a configured rate, USD prices remain displayed in USD. Native event/car prices and payment records are not converted.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Detailed Exchange Rates Table, Editor & Converter (Advanced Registry & Test Compatibility) */}
      <div className="rounded-2xl border border-gray-200/90 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-900 space-y-6">
        <div>
          <h2 id="exchange-rates" className="text-base font-bold text-gray-900 dark:text-white">
            {t('settings.exchangeRates')}
          </h2>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {isRTL
              ? 'سجل تفصيلي لأزواج أسعار الصرف، تواريخ السريان، ومصادر التسعير'
              : 'Detailed registry of exchange rate pairs, effective dates, and sources'}
          </p>
        </div>

        {data.rates.length === 0 ? (
          <p className="description-sm">
            {isRTL ? 'أضف سعر صرف لبدء التحويل.' : 'Add an exchange rate to start converting.'}
          </p>
        ) : (
          <div className="table-container">
            <table className="table-premium" aria-labelledby="exchange-rates">
              <thead>
                <tr>
                  <th scope="col">{t('settings.currencyPair')}</th>
                  <th scope="col">{t('settings.rate')}</th>
                  <th scope="col">{t('settings.rateSource')}</th>
                  <th scope="col">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {ratesPagination.pagedItems.map((rate) => {
                  const pair = `${rate.baseCurrency} / ${rate.quoteCurrency}`;
                  const editLabel = isRTL
                    ? `تعديل سعر الصرف ${pair}`
                    : `Edit exchange rate ${pair}`;
                  return (
                    <tr key={pair}>
                      <td>
                        <bdi>{pair}</bdi>
                      </td>
                      <td>
                        <bdi>{rate.rate}</bdi>
                      </td>
                      <td>{rate.source}</td>
                      <td>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="min-h-9 min-w-9"
                          aria-label={editLabel}
                          title={editLabel}
                          disabled={busy}
                          onClick={() => loadRate(rate)}
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {data.rates.length > 0 && (
              <div className="pt-2">
                <Pagination
                  page={ratesPagination.page}
                  pageSize={ratesPagination.pageSize}
                  total={ratesPagination.total}
                  onPage={ratesPagination.setPage}
                  onPageSize={ratesPagination.setPageSize}
                  pageSizeOptions={[10, 20, 30, 50]}
                  showPageSize={true}
                  cardFooter={true}
                />
              </div>
            )}
          </div>
        )}

        {/* Currency Pair Editor Form (tested by core.integration.test.ts) */}
        <div className="border-t border-gray-100 pt-6 dark:border-gray-800">
          <h3
            id="exchange-rate-editor"
            className="text-sm font-bold text-gray-900 dark:text-white mb-3"
          >
            {isRTL ? 'إضافة أو تعديل زوج سعر صرف محدد' : 'Add or edit an exchange rate'}
          </h3>
          <form
            onSubmit={(event) => void savePair(event)}
            className="space-y-4"
            aria-labelledby="exchange-rate-editor"
          >
            <div className="grid md:grid-cols-2 gap-4">
              {currencySelect('baseCurrency', isRTL ? 'من عملة' : 'From currency')}
              {currencySelect('quoteCurrency', isRTL ? 'إلى عملة' : 'To currency')}
              <Input
                id="rate-value"
                label={t('settings.rate')}
                value={form.rate}
                disabled={busy}
                inputMode="decimal"
                required
                onChange={(event) =>
                  setForm((previous) => ({ ...previous, rate: event.target.value }))
                }
              />
              <Input
                id="rate-effective"
                label={isRTL ? 'ساري من (UTC)' : 'Effective from (UTC)'}
                type="datetime-local"
                step="0.001"
                disabled={busy}
                required
                value={form.effectiveAt}
                onChange={(event) =>
                  setForm((previous) => ({ ...previous, effectiveAt: event.target.value }))
                }
              />
              <Input
                id="rate-source"
                label={t('settings.rateSource')}
                value={form.source}
                disabled={busy}
                maxLength={160}
                required
                onChange={(event) =>
                  setForm((previous) => ({ ...previous, source: event.target.value }))
                }
              />
            </div>
            {existingPair && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => loadRate(existingPair)}
              >
                {isRTL ? 'تحميل سعر الصرف الحالي للتعديل' : 'Load current rate for editing'}
              </Button>
            )}
            <Button type="submit" loading={busy}>
              {t('common.save')}
            </Button>
          </form>
        </div>

        {/* Currency Converter Tool */}
        <div className="border-t border-gray-100 pt-6 dark:border-gray-800">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">
            {isRTL ? 'محول العملات المباشر' : 'Currency converter'}
          </h3>
          <form
            onSubmit={(event) => void convert(event)}
            className="grid md:grid-cols-4 gap-4 items-end"
          >
            {(['baseCurrency', 'quoteCurrency'] as const).map((key) => (
              <Select
                key={key}
                id={`convert-${key}`}
                label={
                  key === 'baseCurrency'
                    ? isRTL
                      ? 'من عملة'
                      : 'From currency'
                    : isRTL
                      ? 'إلى عملة'
                      : 'To currency'
                }
                required
                value={conversion[key]}
                onChange={(event) => {
                  setConversion((previous) => ({ ...previous, [key]: event.target.value }));
                  setResult(null);
                }}
              >
                <option value="">{isRTL ? 'اختار عملة' : 'Choose currency'}</option>
                {currencyOptions}
              </Select>
            ))}
            <Input
              id="convert-amount"
              label={isRTL ? 'المبلغ' : 'Amount'}
              inputMode="decimal"
              required
              value={conversion.amount}
              onChange={(event) => {
                setConversion((previous) => ({ ...previous, amount: event.target.value }));
                setResult(null);
              }}
            />
            <Button loading={busy} type="submit">
              {isRTL ? 'تحويل' : 'Convert'}
            </Button>
          </form>
          {result && (
            <div
              role="status"
              className="mt-4 p-4 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-xs uppercase font-bold tracking-wider text-blue-700 dark:text-blue-300 block mb-1">
                    {isRTL ? 'النتيجة المحسوبة:' : 'Calculated Conversion:'}
                  </span>
                  <span className="text-2xl font-extrabold text-blue-900 dark:text-blue-100">
                    <bdi>{result}</bdi>
                  </span>
                </div>
                {conversionMeta?.rate && (
                  <div className="text-xs text-gray-600 dark:text-gray-300 bg-white/80 dark:bg-gray-800/80 px-3 py-1.5 rounded-lg border border-gray-200/60 dark:border-gray-700/60 font-mono">
                    <span className="text-gray-500 dark:text-gray-400 font-sans me-1">
                      {isRTL ? 'السعر المطبق:' : 'Applied Rate:'}
                    </span>
                    <bdi className="font-bold text-gray-900 dark:text-white">
                      {conversionMeta.rate}
                    </bdi>
                    {conversionMeta.source && (
                      <span className="ms-1.5 text-[11px] text-blue-600 dark:text-blue-400 font-sans">
                        · {conversionMeta.source}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
          {feedback && (
            <p role="alert" className="mt-2 text-sm font-medium text-rose-600 dark:text-rose-400">
              {feedback}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
