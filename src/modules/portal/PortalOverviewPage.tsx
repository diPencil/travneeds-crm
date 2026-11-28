import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Receipt,
  Briefcase,
  FolderOpen,
  ArrowRight,
  Building2,
  CheckCircle2,
} from 'lucide-react';
import { usePortal } from './usePortal';
import { useLocale } from '../../localization/useLocale';
import { Card, CardContent } from '../../components/ui/Card';
import { getQuotationStatusVariant } from '../quotations/quotationStatus';
import { useQuotationText } from '../quotations/quotation.labels';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatNumber } from '../../utils/format';
import type {
  PortalQuotationRecord,
  PortalInvoiceRecord,
} from '../../../shared/portal/portal.contracts';

export function PortalOverviewPage() {
  const { label: quotationLabel } = useQuotationText();
  const { overview, session, portalFetch, previewCustomerId } = usePortal();
  const { isRTL, locale } = useLocale();
  const [recentQuotes, setRecentQuotes] = useState<PortalQuotationRecord[]>([]);
  const [recentInvoices, setRecentInvoices] = useState<PortalInvoiceRecord[]>([]);

  const previewQuery = previewCustomerId ? `?previewCustomerId=${previewCustomerId}` : '';
  const enabledModules = session?.enabledModules;
  const enabledSet = new Set(
    enabledModules || ['overview', 'quotations', 'invoices', 'bookings', 'documents', 'account'],
  );

  useEffect(() => {
    const activeSet = new Set(
      enabledModules || ['overview', 'quotations', 'invoices', 'bookings', 'documents', 'account'],
    );
    if (activeSet.has('quotations')) {
      void portalFetch<PortalQuotationRecord[]>('/quotations')
        .then((data) => setRecentQuotes(data.slice(0, 3)))
        .catch(() => {});
    }

    if (activeSet.has('invoices')) {
      void portalFetch<PortalInvoiceRecord[]>('/invoices')
        .then((data) => setRecentInvoices(data.slice(0, 3)))
        .catch(() => {});
    }
  }, [portalFetch, enabledModules]);

  const company = overview?.company;

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Hero Welcome Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-800 text-white p-6 sm:p-10 shadow-xl shadow-blue-600/10">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold text-blue-100">
            <Building2 size={14} />
            <span>{isRTL ? 'مساحة العمل المخصصة للشركات' : 'Dedicated Corporate Workspace'}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            {isRTL
              ? `أهلاً بك، ${company?.company || company?.fullName}`
              : `Welcome, ${company?.company || company?.fullName}`}
          </h1>
          <p className="text-sm sm:text-base text-blue-100/90 leading-relaxed">
            {isRTL
              ? 'مساحتك المباشرة لمتابعة جميع عروض الأسعار، الحجوزات المؤكدة، الفواتير الصادرة، والمستندات الخاصة بشركتك بكل سهولة وأمان.'
              : 'Your centralized portal to review quotations, track confirmed bookings, inspect itemized invoices, and access your travel documents securely.'}
          </p>
        </div>

        {/* Subtle decorative circles */}
        <div className="absolute -bottom-12 -end-12 w-64 h-64 bg-white/5 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute top-0 end-1/4 w-48 h-48 bg-blue-400/10 rounded-full blur-xl pointer-events-none" />
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {enabledSet.has('quotations') && (
          <Link
            to={`/portal/quotations${previewQuery}`}
            className="group block rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 sm:p-6 shadow-xs hover:border-blue-400 dark:hover:border-blue-700 transition-all hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                <FileText size={22} />
              </div>
              <ArrowRight
                size={18}
                className="text-slate-300 group-hover:text-blue-500 transition-colors rtl:rotate-180"
              />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {formatNumber(overview?.counts.quotations ?? 0, { locale })}
            </div>
            <div className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">
              {isRTL ? 'عروض الأسعار' : 'Total Quotations'}
            </div>
          </Link>
        )}

        {enabledSet.has('invoices') && (
          <Link
            to={`/portal/invoices${previewQuery}`}
            className="group block rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 sm:p-6 shadow-xs hover:border-emerald-400 dark:hover:border-emerald-700 transition-all hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                <Receipt size={22} />
              </div>
              <ArrowRight
                size={18}
                className="text-slate-300 group-hover:text-emerald-500 transition-colors rtl:rotate-180"
              />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {formatNumber(overview?.counts.invoices ?? 0, { locale })}
            </div>
            <div className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">
              {isRTL ? 'الفواتير الرسمية' : 'Itemized Invoices'}
            </div>
          </Link>
        )}

        {enabledSet.has('bookings') && (
          <Link
            to={`/portal/bookings${previewQuery}`}
            className="group block rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 sm:p-6 shadow-xs hover:border-indigo-400 dark:hover:border-indigo-700 transition-all hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                <Briefcase size={22} />
              </div>
              <ArrowRight
                size={18}
                className="text-slate-300 group-hover:text-indigo-500 transition-colors rtl:rotate-180"
              />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {formatNumber(overview?.counts.bookings ?? 0, { locale })}
            </div>
            <div className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">
              {isRTL ? 'الحجوزات المؤكدة' : 'Confirmed Bookings'}
            </div>
          </Link>
        )}

        {enabledSet.has('documents') && (
          <Link
            to={`/portal/documents${previewQuery}`}
            className="group block rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 sm:p-6 shadow-xs hover:border-amber-400 dark:hover:border-amber-700 transition-all hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                <FolderOpen size={22} />
              </div>
              <ArrowRight
                size={18}
                className="text-slate-300 group-hover:text-amber-500 transition-colors rtl:rotate-180"
              />
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {formatNumber(overview?.counts.documents ?? 0, { locale })}
            </div>
            <div className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">
              {isRTL ? 'المستندات والعقود' : 'Shared Documents'}
            </div>
          </Link>
        )}
      </div>

      {/* Two Column Section: Recent Quotations & Invoices */}
      {(enabledSet.has('quotations') || enabledSet.has('invoices')) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Recent Quotations */}
          {enabledSet.has('quotations') && (
            <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                      <FileText size={18} />
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {isRTL ? 'أحدث عروض الأسعار' : 'Recent Quotations'}
                    </h2>
                  </div>
                  <Link
                    to={`/portal/quotations${previewQuery}`}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                  >
                    <span>{isRTL ? 'عرض الكل' : 'View All'}</span>
                    <ArrowRight size={14} className="rtl:rotate-180" />
                  </Link>
                </div>

                {recentQuotes.length === 0 ? (
                  <div className="text-center py-10 text-slate-400 text-sm">
                    {isRTL
                      ? 'لا توجد عروض أسعار متاحة حالياً.'
                      : 'No quotations available at this time.'}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {recentQuotes.map((q) => (
                      <div key={q.id} className="py-3.5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                              {q.reference}
                            </span>
                            <StatusBadge variant={getQuotationStatusVariant(q.status)}>
                              {quotationLabel(q.status)}
                            </StatusBadge>
                          </div>
                          <p className="text-xs text-slate-500 truncate mt-0.5">{q.title}</p>
                        </div>
                        <div className="text-end shrink-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            {q.total ? `${q.total} ${q.currency}` : '—'}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {q.validUntil ? `Valid: ${q.validUntil}` : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Recent Invoices */}
          {enabledSet.has('invoices') && (
            <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                      <Receipt size={18} />
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {isRTL ? 'أحدث الفواتير' : 'Recent Invoices'}
                    </h2>
                  </div>
                  <Link
                    to={`/portal/invoices${previewQuery}`}
                    className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <span>{isRTL ? 'عرض الكل' : 'View All'}</span>
                    <ArrowRight size={14} className="rtl:rotate-180" />
                  </Link>
                </div>

                {recentInvoices.length === 0 ? (
                  <div className="text-center py-10 text-slate-400 text-sm">
                    {isRTL ? 'لا توجد فواتير صادرة حالياً.' : 'No invoices issued at this time.'}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {recentInvoices.map((inv) => (
                      <div key={inv.id} className="py-3.5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                              {inv.number}
                            </span>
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
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {inv.issuedOn ? `Issued: ${inv.issuedOn}` : 'Official Invoice'}
                          </p>
                        </div>
                        <div className="text-end shrink-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white">
                            {inv.amount} {inv.currency}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {inv.dueOn ? `Due: ${inv.dueOn}` : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Company Profile Brief Card */}
      <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs">
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5 mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {isRTL ? 'معلومات الشركة المسجلة' : 'Registered Company Profile'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isRTL
                  ? 'بيانات شركتك المسجلة لدى Travneeds'
                  : 'Your organization information on file with Travneeds'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 size={13} />
                <span>{isRTL ? 'حساب شركات نشط' : 'Active Corporate Account'}</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 text-sm">
            <div>
              <span className="text-xs text-slate-400 block mb-1">
                {isRTL ? 'اسم الشركة' : 'Company Name'}
              </span>
              <strong className="text-slate-800 dark:text-slate-200">
                {company?.company || company?.fullName}
              </strong>
            </div>
            <div>
              <span className="text-xs text-slate-400 block mb-1">
                {isRTL ? 'البريد الإلكتروني' : 'Contact Email'}
              </span>
              <span className="text-slate-800 dark:text-slate-200 font-medium">
                {company?.email || '—'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block mb-1">
                {isRTL ? 'رقم الهاتف' : 'Contact Phone'}
              </span>
              <span className="text-slate-800 dark:text-slate-200 font-medium" dir="ltr">
                {company?.phone || '—'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-400 block mb-1">
                {isRTL ? 'مدير الحساب المسؤول' : 'Account Manager'}
              </span>
              <span className="text-slate-800 dark:text-slate-200 font-medium">
                {company?.assignedName || (isRTL ? 'فريق إدارة الشركات' : 'Corporate Team')}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
