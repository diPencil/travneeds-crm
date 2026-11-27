import { useState, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Save,
  User,
  Building2,
  FileText,
  Pencil,
  UserCheck,
  MessageSquare,
  Phone,
  Mail,
  ExternalLink,
  Clock,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import type { CrmKind, CrmOptions, CrmRecord } from '../../../shared/crm/crm.contracts';
import {
  leadSources,
  leadStatuses,
  leadPriorities,
  customerStatuses,
  customerTypes,
  supplierStatuses,
} from '../../../shared/crm/crm.contracts';
import { useApiResource } from '../../lib/http/useApiResource';
import { apiRequest, ApiError } from '../../lib/http/api';
import { useAuth } from '../auth/useAuth';
import { useLocale } from '../../localization/useLocale';
import { useToastContext } from '../../hooks/useToastContext';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { CountrySelect } from '../../components/ui/CountrySelect';
import { Button } from '../../components/ui/Button';
import { DataState } from '../../components/ui/DataState';
import { crmLabel } from './crm.labels';
import { useNotifications } from '../notifications/useNotifications';
import type { Country } from '../../components/ui/countries';

const names = {
  leads: ['Lead', 'العميل المحتمل'],
  customers: ['Customer', 'العميل'],
  suppliers: ['Supplier', 'المورد'],
};
export function CrmFormPage({ kind, readOnly = false }: { kind: CrmKind; readOnly?: boolean }) {
  const { id } = useParams();
  const { isRTL } = useLocale();
  const record = useApiResource<CrmRecord>(id ? `/crm/${kind}/${encodeURIComponent(id)}` : null);
  const options = useApiResource<CrmOptions>('/crm/options');
  const name = names[kind][isRTL ? 1 : 0];

  if (id && (!record.data || record.error))
    return (
      <div className="w-full space-y-6 pb-8">
        <PageHeader
          back={`/${kind}`}
          title={`${isRTL ? (readOnly ? 'تفاصيل ' : 'تعديل ') : readOnly ? 'View ' : 'Edit '}${name}`}
        />
        <DataState {...record} retry={record.reload} />
      </div>
    );
  if (!options.data || options.error)
    return (
      <div className="w-full space-y-6 pb-8">
        <PageHeader
          back={`/${kind}`}
          title={`${isRTL ? (readOnly ? 'تفاصيل ' : 'تعديل ') : readOnly ? 'View ' : 'Edit '}${name}`}
        />
        <DataState {...options} retry={options.reload} />
      </div>
    );
  return (
    <CrmForm
      key={`${kind}-${id || 'new'}`}
      kind={kind}
      record={record.data || undefined}
      options={options.data}
      readOnly={readOnly || Boolean(record.data?.archivedAt)}
    />
  );
}
const CURRENCY_LIST = [
  { code: 'USD', nameEn: 'USD — US Dollar ($)', nameAr: 'USD — دولار أمريكي ($)' },
  { code: 'EGP', nameEn: 'EGP — Egyptian Pound (EGP)', nameAr: 'EGP — جنيه مصري (ج.م)' },
  { code: 'EUR', nameEn: 'EUR — Euro (€)', nameAr: 'EUR — يورو (€)' },
  { code: 'GBP', nameEn: 'GBP — British Pound (£)', nameAr: 'GBP — جنيه إسترليني (£)' },
  { code: 'SAR', nameEn: 'SAR — Saudi Riyal (SAR)', nameAr: 'SAR — ريال سعودي (ر.س)' },
  { code: 'AED', nameEn: 'AED — UAE Dirham (AED)', nameAr: 'AED — درهم إماراتي (د.إ)' },
  { code: 'KWD', nameEn: 'KWD — Kuwaiti Dinar (KWD)', nameAr: 'KWD — دينار كويتي (د.ك)' },
  { code: 'QAR', nameEn: 'Qatari Riyal (QAR)', nameAr: 'QAR — ريال قطري (ر.ق)' },
  { code: 'TRY', nameEn: 'TRY — Turkish Lira (TRY)', nameAr: 'TRY — ليرة تركية (₺)' },
  { code: 'CAD', nameEn: 'CAD — Canadian Dollar (CAD)', nameAr: 'CAD — دولار كندي (CAD)' },
  { code: 'AUD', nameEn: 'AUD — Australian Dollar (AUD)', nameAr: 'AUD — دولار أسترالي (AUD)' },
  { code: 'CHF', nameEn: 'CHF — Swiss Franc (CHF)', nameAr: 'CHF — فرنك سويسري (CHF)' },
  { code: 'JPY', nameEn: 'JPY — Japanese Yen (¥)', nameAr: 'JPY — ين ياباني (¥)' },
  { code: 'CNY', nameEn: 'CNY — Chinese Yuan (¥)', nameAr: 'CNY — يوان صيني (¥)' },
];

function defaults(
  kind: CrmKind,
  record?: CrmRecord,
  defaultCurrency = 'USD',
): Record<string, string> {
  const common = {
    fullName: record?.fullName || '',
    email: record?.email || '',
    phone: record?.phone || '',
    company: record?.company || '',
    notes: record?.notes || '',
  };
  if (kind === 'leads')
    return {
      ...common,
      type: record?.type || 'B2C',
      status: record?.status || 'New',
      source: record?.source || 'Website',
      priority: record?.priority || 'Medium',
      assignedUserId: record?.assignedUserId || '',
      valueAmount: record?.valueAmount || '',
      currency: record?.currency || defaultCurrency || 'USD',
      nextFollowUpAt: record?.nextFollowUpAt ? localDateTime(record.nextFollowUpAt) : '',
    };
  if (kind === 'customers')
    return {
      ...common,
      type: record?.type || 'Individual',
      status: record?.status || 'Active',
      nationality: record?.nationality || '',
      assignedUserId: record?.assignedUserId || '',
    };
  return {
    ...common,
    category: record?.category || '',
    contactName: record?.contactName || '',
    country: record?.country || '',
    city: record?.city || '',
    status: record?.status || 'Active',
  };
}
function localDateTime(value: string) {
  const date = new Date(/[Z+]\d*|Z$/.test(value) ? value : `${value.replace(' ', 'T')}Z`);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function formatDateTime(value?: string | null, isRTL = false) {
  if (!value) return '—';
  try {
    const d = new Date(/[Z+]\d*|Z$/.test(value) ? value : `${value.replace(' ', 'T')}Z`);
    if (isNaN(d.getTime())) return value;
    return d.toLocaleString(isRTL ? 'ar-EG' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return value;
  }
}

function CrmForm({
  kind,
  record,
  options,
  readOnly,
}: {
  kind: CrmKind;
  record?: CrmRecord;
  options: CrmOptions;
  readOnly: boolean;
}) {
  const { isRTL } = useLocale();
  const { csrfToken } = useAuth();
  const { refresh: refreshNotifications } = useNotifications();
  const toast = useToastContext();
  const navigate = useNavigate();
  const [details, setDetails] = useState(() => defaults(kind, record, options.baseCurrency));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const name = names[kind][isRTL ? 1 : 0];

  const availableCurrencies = useMemo(() => {
    const list = [...CURRENCY_LIST];
    if (options.baseCurrency && !list.some((c) => c.code === options.baseCurrency)) {
      list.unshift({
        code: options.baseCurrency,
        nameEn: `${options.baseCurrency} — Base Currency`,
        nameAr: `${options.baseCurrency} — العملة الأساسية`,
      });
    }
    if (details.currency && !list.some((c) => c.code === details.currency)) {
      list.push({
        code: details.currency,
        nameEn: details.currency,
        nameAr: details.currency,
      });
    }
    return list;
  }, [options.baseCurrency, details.currency]);
  const set = (key: string, value: string) =>
    setDetails((previous) => ({ ...previous, [key]: value }));
  const input = (
    key: string,
    en: string,
    ar: string,
    type = 'text',
    required = false,
    maxLength = 160,
    onCountryChange?: (country: Country) => void,
  ) => (
    <Input
      key={key}
      id={`crm-${key}`}
      label={isRTL ? ar : en}
      type={type}
      value={details[key]}
      onChange={(event) => set(key, event.target.value)}
      onCountryChange={onCountryChange}
      required={required}
      maxLength={maxLength}
      disabled={readOnly || saving}
    />
  );
  const select = (key: string, en: string, ar: string, values: readonly string[]) => (
    <Select
      key={key}
      id={`crm-${key}`}
      label={isRTL ? ar : en}
      value={details[key]}
      onChange={(event) => set(key, event.target.value)}
      disabled={readOnly || saving}
    >
      {values.map((value) => (
        <option key={value} value={value}>
          {crmLabel(value, isRTL)}
        </option>
      ))}
    </Select>
  );
  const assignment = (
    <Select
      id="crm-assignedUserId"
      label={isRTL ? 'الموظف المسؤول' : 'Assigned To'}
      value={details.assignedUserId || ''}
      onChange={(event) => set('assignedUserId', event.target.value)}
      disabled={readOnly || saving}
    >
      <option value="">{isRTL ? 'بدون تعيين' : 'Unassigned'}</option>
      {record?.assignedUserId &&
        !options.agents.some((agent) => agent.id === record.assignedUserId) && (
          <option value={record.assignedUserId}>
            {record.assignedName} ({isRTL ? 'غير نشط' : 'inactive'})
          </option>
        )}
      {options.agents.map((agent) => (
        <option key={agent.id} value={agent.id}>
          {agent.fullName}
        </option>
      ))}
    </Select>
  );
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!csrfToken) return;
    setSaving(true);
    setError('');

    let body: Record<string, unknown>;
    if (kind === 'leads') {
      const nextFollowUpAt = details.nextFollowUpAt
        ? new Date(details.nextFollowUpAt).toISOString()
        : '';
      const currency = details.valueAmount ? details.currency || options.baseCurrency || 'USD' : '';
      body = {
        fullName: details.fullName,
        email: details.email,
        phone: details.phone,
        company: details.company,
        notes: details.notes,
        source: details.source,
        type: details.type,
        status: details.status,
        priority: details.priority,
        assignedUserId: details.assignedUserId,
        valueAmount: details.valueAmount,
        currency,
        nextFollowUpAt,
      };
    } else if (kind === 'customers') {
      body = {
        fullName: details.fullName,
        email: details.email,
        phone: details.phone,
        company: details.company,
        notes: details.notes,
        type: details.type,
        status: details.status,
        nationality: details.nationality,
        assignedUserId: details.assignedUserId,
      };
    } else {
      body = {
        fullName: details.fullName,
        email: details.email,
        phone: details.phone,
        company: details.company,
        notes: details.notes,
        category: details.category,
        contactName: details.contactName,
        country: details.country,
        city: details.city,
        status: details.status,
      };
    }

    try {
      await apiRequest(record ? `/crm/${kind}/${record.id}` : `/crm/${kind}`, {
        method: record ? 'PATCH' : 'POST',
        body: record ? { ...body, version: record.version } : body,
        csrfToken,
      });
      toast.saved();
      void refreshNotifications();
      navigate(`/${kind}`);
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.code === 'EMAIL_IN_USE'
          ? isRTL
            ? 'البريد مسجل لعميل آخر. استخدم العميل الموجود عند التحويل.'
            : 'Email belongs to an existing customer. Select that customer when converting.'
          : failure instanceof ApiError && failure.code === 'VERSION_CONFLICT'
            ? isRTL
              ? 'السجل اتغير. افتحه من جديد قبل الحفظ.'
              : 'Record changed. Reopen it before saving.'
            : isRTL
              ? 'تعذر الحفظ. راجع البيانات وحاول مجدداً.'
              : 'Could not save. Check the details and try again.',
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="w-full space-y-6 pb-8">
      <PageHeader
        back={`/${kind}`}
        title={`${isRTL ? (readOnly ? 'تفاصيل ' : record ? 'تعديل ' : 'إضافة ') : readOnly ? 'View ' : record ? 'Edit ' : 'New '}${name}`}
        description={
          record
            ? `${record.referenceCode || (kind === 'leads' ? `TN-LD-${record.id}` : kind === 'customers' ? `TN-CU-${record.id}` : `TN-SUP-${record.id}`)} · ${record.fullName}`
            : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {kind === 'leads' && record && !record.convertedCustomerId && !record.archivedAt && (
              <Link
                to={`/leads/${record.id}/convert`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-sm font-bold shadow-xs transition-colors"
              >
                <UserCheck className="w-4 h-4" />
                {isRTL ? 'تحويل لعميل' : 'Convert to Customer'}
              </Link>
            )}
            {kind === 'leads' && record?.convertedCustomerId && (
              <Link
                to={`/customers/${record.convertedCustomerId}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white px-3.5 py-2 text-xs font-bold transition-colors"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                {isRTL
                  ? 'تم التحويل لعميل'
                  : `Converted: ${record.convertedCustomerReference || `TN-CU-${record.convertedCustomerId}`}`}
              </Link>
            )}
            {kind === 'leads' && record && readOnly && (
              <Link
                to={`/inbox?leadId=${record.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2 text-sm font-bold text-white hover:bg-white/25 transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                {isRTL ? 'محادثات الليد' : 'Lead conversations'}
              </Link>
            )}
            {readOnly && record && !record.archivedAt && (
              <Link
                to={`/${kind}/${record.id}/edit`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-blue-600 px-4 py-2 text-sm font-bold hover:bg-blue-50 transition-colors shadow-xs"
              >
                <Pencil className="w-4 h-4" />
                {isRTL ? 'تعديل' : 'Edit'}
              </Link>
            )}
          </div>
        }
      />
      <form onSubmit={(event) => void save(event)} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Left Column: Basic Information & Notes */}
          <div className="space-y-6">
            <Card className="rounded-3xl">
              <CardContent className="p-6 sm:p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                      {isRTL ? 'المعلومات الأساسية' : 'Basic Information'}
                    </h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {isRTL
                        ? 'البيانات الشخصية وبيانات التواصل الرئيسية'
                        : 'Primary contact and personal details'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="sm:col-span-2">
                    {input(
                      'fullName',
                      kind === 'suppliers' ? 'Supplier Name' : 'Full Name',
                      kind === 'suppliers' ? 'اسم المورد' : 'الاسم الكامل',
                      'text',
                      true,
                    )}
                  </div>
                  <div className="sm:col-span-1">
                    {input('email', 'Email', 'البريد الإلكتروني', 'email', false, 254)}
                  </div>
                  <div className="sm:col-span-1">
                    {input('phone', 'Phone', 'الهاتف', 'tel', false, 30, (country) => {
                      if (kind === 'customers') {
                        set('nationality', country.nameEn);
                      } else if (kind === 'suppliers') {
                        set('country', country.nameEn);
                      }
                    })}
                  </div>
                  <div className="sm:col-span-2">{input('company', 'Company', 'الشركة')}</div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-3xl">
              <CardContent className="p-6 sm:p-8">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-gray-300 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                        {isRTL ? 'الملاحظات والسجل' : 'Notes & Remarks'}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {isRTL
                          ? 'تفاصيل العميل والطلبات الخاصة'
                          : 'Internal notes and special preferences'}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs text-gray-400 font-mono">
                    {details.notes.length}/5000
                  </span>
                </div>
                <label htmlFor="crm-notes" className="sr-only">
                  {isRTL ? 'ملاحظات' : 'Notes'}
                </label>
                <textarea
                  id="crm-notes"
                  maxLength={5000}
                  rows={readOnly ? 4 : 5}
                  placeholder={
                    isRTL
                      ? 'أضف ملاحظات أو تفاصيل مهمة عن هذا السجل...'
                      : 'Add notes, client preferences or important details...'
                  }
                  className="w-full p-4 bg-slate-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700/60 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all placeholder:text-gray-400 text-sm leading-relaxed"
                  value={details.notes}
                  disabled={readOnly || saving}
                  onChange={(event) => set('notes', event.target.value)}
                />
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Specific Kind Details & Overview */}
          <div className="space-y-6">
            {kind === 'leads' && (
              <Card className="rounded-3xl">
                <CardContent className="p-6 sm:p-8">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                        {isRTL ? 'بيانات ومتابعة العميل المحتمل' : 'Lead Details & Follow-up'}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {isRTL
                          ? 'المرحلة، المصدر، المتابعة والقيمة المتوقعة'
                          : 'Pipeline status, source, priority and expected value'}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {select('status', 'Status', 'الحالة', leadStatuses)}
                    {select('priority', 'Priority', 'الأولوية', leadPriorities)}
                    {select('source', 'Source', 'المصدر', leadSources)}
                    {select('type', 'Type', 'النوع', ['B2B', 'B2C'])}
                    <div className="sm:col-span-2">{assignment}</div>
                    <div className="sm:col-span-2">
                      <Input
                        id="crm-nextFollowUpAt"
                        label={
                          isRTL
                            ? 'المتابعة القادمة (توقيت جهازك)'
                            : 'Next Follow-up (your local time)'
                        }
                        type="datetime-local"
                        value={details.nextFollowUpAt}
                        disabled={readOnly || saving}
                        onChange={(event) => set('nextFollowUpAt', event.target.value)}
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <Input
                        id="crm-valueAmount"
                        label={isRTL ? 'القيمة المتوقعة' : 'Expected Value'}
                        inputMode="decimal"
                        pattern="(0|[1-9][0-9]{0,12})(\.[0-9]{1,2})?"
                        placeholder="0.00"
                        value={details.valueAmount}
                        disabled={readOnly || saving}
                        onChange={(event) => {
                          const amount = event.target.value;
                          setDetails((previous) => ({
                            ...previous,
                            valueAmount: amount,
                            currency: previous.currency || options.baseCurrency || 'USD',
                          }));
                        }}
                      />
                    </div>
                    <div className="sm:col-span-1">
                      <Select
                        id="crm-currency"
                        label={isRTL ? 'رمز العملة' : 'Currency Code'}
                        value={details.currency || options.baseCurrency || 'USD'}
                        disabled={readOnly || saving}
                        onChange={(event) => set('currency', event.target.value)}
                      >
                        {availableCurrencies.map((c) => (
                          <option key={c.code} value={c.code}>
                            {isRTL ? c.nameAr : c.nameEn}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {kind === 'customers' && (
              <Card className="rounded-3xl">
                <CardContent className="p-6 sm:p-8">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                        {isRTL ? 'بيانات وتصنيف العميل' : 'Customer Profile'}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {isRTL
                          ? 'الجنسية والنوع والموظف المسؤول'
                          : 'Classification, status and assigned agent'}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <CountrySelect
                      id="crm-nationality"
                      label={isRTL ? 'الجنسية' : 'Nationality'}
                      value={details.nationality || ''}
                      disabled={readOnly || saving}
                      onChange={(val) => set('nationality', val)}
                    />
                    {select(
                      'type',
                      'Customer Type',
                      'نوع العميل',
                      record?.type === 'Corporate'
                        ? customerTypes.filter((t) => t === 'Corporate')
                        : customerTypes,
                    )}
                    {select('status', 'Status', 'الحالة', customerStatuses)}
                    <div className="sm:col-span-2">{assignment}</div>
                  </div>
                </CardContent>
              </Card>
            )}

            {kind === 'suppliers' && (
              <Card className="rounded-3xl">
                <CardContent className="p-6 sm:p-8">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                        {isRTL ? 'بيانات العمليات والموقع' : 'Supplier Operations'}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {isRTL
                          ? 'التصنيف، جهة التواصل والمدينة'
                          : 'Category, contact person and location'}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {input('category', 'Category', 'التصنيف', 'text', true, 100)}
                    {input('contactName', 'Contact Person', 'جهة التواصل')}
                    <CountrySelect
                      id="crm-country"
                      label={isRTL ? 'الدولة' : 'Country'}
                      value={details.country || ''}
                      disabled={readOnly || saving}
                      onChange={(val) => set('country', val)}
                    />
                    {input('city', 'City', 'المدينة', 'text', false, 100)}
                    <div className="sm:col-span-2">
                      {select('status', 'Status', 'الحالة', supplierStatuses)}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Quick Actions & Record Overview Card */}
            {record && (
              <Card className="rounded-3xl bg-linear-to-b from-white to-slate-50/50 dark:from-gray-900 dark:to-gray-900/60 border border-gray-100 dark:border-gray-800">
                <CardContent className="p-6 sm:p-7 space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                        {isRTL ? 'ملخص وسرعة الوصول' : 'Quick Actions & Info'}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                      {record.referenceCode ||
                        (kind === 'leads'
                          ? `TN-LD-${record.id}`
                          : kind === 'customers'
                            ? `TN-CU-${record.id}`
                            : `TN-SUP-${record.id}`)}
                    </span>
                  </div>

                  {/* Leads Convert CTA Box */}
                  {kind === 'leads' && (
                    <>
                      {!record.convertedCustomerId ? (
                        <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                              <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                              {isRTL ? 'تحويل الليد إلى عميل' : 'Convert Lead to Customer'}
                            </div>
                            <p className="text-xs text-emerald-700/80 dark:text-emerald-400/80 mt-0.5">
                              {isRTL
                                ? 'تحويل هذا العميل المحتمل إلى حساب عميل رسمي'
                                : 'Transfer this lead directly into an active customer account'}
                            </p>
                          </div>
                          <Link
                            to={`/leads/${record.id}/convert`}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors shrink-0"
                          >
                            <span>{isRTL ? 'تحويل الآن' : 'Convert Now'}</span>
                            <ArrowRight className={`w-3.5 h-3.5 ${isRTL ? 'rotate-180' : ''}`} />
                          </Link>
                        </div>
                      ) : (
                        <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            <div className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                              {isRTL
                                ? 'تم تحويل هذا العميل المحتمل إلى عميل'
                                : 'Converted to customer'}
                            </div>
                          </div>
                          <Link
                            to={`/customers/${record.convertedCustomerId}`}
                            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                          >
                            <span>
                              {record.convertedCustomerReference ||
                                `TN-CU-${record.convertedCustomerId}`}
                            </span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      )}
                    </>
                  )}

                  {/* Customer Booking Count Highlight */}
                  {kind === 'customers' && typeof record.bookingCount === 'number' && (
                    <div className="p-3.5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                        {isRTL ? 'إجمالي الحجوزات المؤكدة' : 'Confirmed Bookings'}
                      </span>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-600 text-white">
                        {record.bookingCount}
                      </span>
                    </div>
                  )}

                  {/* Supplier File Link */}
                  {kind === 'suppliers' && (
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-gray-800/60 border border-gray-200/70 dark:border-gray-700/50 flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                        {isRTL ? 'ملف وحسابات المورد' : 'Supplier Statement & Ledger'}
                      </span>
                      <Link
                        to={`/suppliers/${record.id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400"
                      >
                        <span>{isRTL ? 'فتح الملف' : 'Open File'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  )}

                  {/* Quick Contact & Action Buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {record.phone && (
                      <a
                        href={`tel:${record.phone}`}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 text-xs font-semibold text-gray-700 dark:text-gray-200 transition-colors shadow-2xs"
                      >
                        <Phone className="w-3.5 h-3.5 text-blue-600" />
                        <span>{isRTL ? 'اتصال' : 'Call'}</span>
                      </a>
                    )}
                    {record.email && (
                      <a
                        href={`mailto:${record.email}`}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750 text-xs font-semibold text-gray-700 dark:text-gray-200 transition-colors shadow-2xs"
                      >
                        <Mail className="w-3.5 h-3.5 text-blue-600" />
                        <span>{isRTL ? 'إيميل' : 'Email'}</span>
                      </a>
                    )}
                    <Link
                      to={
                        kind === 'leads'
                          ? `/inbox?leadId=${record.id}`
                          : kind === 'customers'
                            ? `/inbox?customerId=${record.id}`
                            : `/inbox`
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 hover:bg-blue-100/60 dark:hover:bg-blue-900/40 text-xs font-semibold text-blue-700 dark:text-blue-300 transition-colors shadow-2xs"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                      <span>{isRTL ? 'المحادثة' : 'Chat'}</span>
                    </Link>
                  </div>

                  {/* Metadata: Created, Updated, Version */}
                  <div className="pt-3 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between text-[11px] text-gray-400 dark:text-gray-500 gap-2">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {isRTL ? 'أضيف: ' : 'Created: '}
                      {formatDateTime(record.createdAt, isRTL)}
                    </span>
                    {record.updatedAt && (
                      <span>
                        {isRTL ? 'تحديث: ' : 'Updated: '}
                        {formatDateTime(record.updatedAt, isRTL)}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="text-red-600 font-medium text-sm">
            {error}
          </p>
        )}

        {!readOnly && (
          <div className="flex justify-end items-center gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
            <Link
              to={`/${kind}${record ? `/${record.id}` : ''}`}
              className="rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-5 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
            >
              {isRTL ? 'إلغاء' : 'Cancel'}
            </Link>
            <Button type="submit" loading={saving} className="px-6 py-2.5 shadow-sm">
              <Save className="w-4 h-4" />
              {isRTL ? 'حفظ التغييرات' : 'Save Changes'}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
