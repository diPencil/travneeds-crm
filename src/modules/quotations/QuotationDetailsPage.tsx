import { SendQuotationEmail } from '../emails/SendQuotationEmail';
import { useRef, useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  FileDown,
  Pencil,
  Share2,
  CheckCircle2,
  XCircle,
  Calendar,
  Users,
  Compass,
  CreditCard,
  Check,
  X,
  Printer,
  Copy,
  Mail,
  Phone,
  Eye,
  FileText,
  Bed,
  Utensils,
  MapPin,
  Lock,
  Plus,
  Star,
  CheckCheck,
  Sparkles,
} from 'lucide-react';
import type { QuotationDocument } from '../../../shared/quotations/quotation.contracts';
import { formatFinanceMoney } from '../../../shared/finance/money';
import { apiRequest, ApiError } from '../../lib/http/api';
import { useApiResource } from '../../lib/http/useApiResource';
import type { QuotationBookingFile } from '../../../shared/bookings/booking.contracts';
import { useAuth } from '../auth/useAuth';
import { useToastContext } from '../../hooks/useToastContext';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { getQuotationStatusVariant } from './quotationStatus';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DataState } from '../../components/ui/DataState';
import { ConfirmationModal } from '../../components/ui/ConfirmationModal';
import { QuotationFrame } from './QuotationFrame';
import { downloadQuotationPdf } from './quotation.api';
import { useQuotationText } from './quotation.labels';
import { cn } from '../../utils/cn';

interface ShareRow {
  id: string;
  version: number;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export function QuotationDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToastContext();
  const { text, label, isRTL } = useQuotationText();
  const { csrfToken } = useAuth();
  const [query] = useSearchParams();
  const historicalVersion = query.get('version');

  const resource = useApiResource<QuotationDocument>(
    `/quotations/${id}${historicalVersion ? `?version=${encodeURIComponent(historicalVersion)}` : ''}`,
  );
  const booking = useApiResource<{ id: string }>(
    resource.data?.status === 'booked' ? `/bookings/quotation/${id}` : null,
  );
  const bookingFile = useApiResource<QuotationBookingFile>(
    id && !historicalVersion && resource.data && resource.data.status !== 'booked'
      ? '/bookings/quotation/' + id + '/file'
      : null,
  );
  const [converting, setConverting] = useState(false);
  const [convertedFile, setConvertedFile] = useState<{ id: string } | null>(null);
  const [updated, setUpdated] = useState<QuotationDocument | null>(null);
  const document = resource.error ? null : (updated ?? resource.data);

  const [activeTab, setActiveTab] = useState<'details' | 'preview' | 'shares'>('details');
  const [language, setLanguage] = useState<'en' | 'ar'>('en');

  const presentation = useApiResource<{ html: string }>(
    document
      ? `/quotations/${id}/presentation?version=${document.version}&locale=${language}`
      : null,
  );
  const shares = useApiResource<{ shares: ShareRow[] }>(
    document ? `/quotations/${id}/shares` : null,
  );

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  async function convertBookingFile() {
    if (!id || !document || !csrfToken || converting) return;
    setConverting(true);
    setFeedback('');
    try {
      await apiRequest<QuotationBookingFile>('/bookings/quotation/' + id + '/file', {
        method: 'POST',
        csrfToken,
        body: { quotationVersion: document.version },
      });
      setConvertedFile({ id });
      toast.saved();
    } catch {
      setFeedback(
        text(
          'Could not convert this version. Reload the quotation to check its status and retry.',
          'تعذّر تحويل هذا الإصدار. حدّث عرض السعر للتحقق من حالته وأعد المحاولة.',
        ),
      );
    } finally {
      setConverting(false);
    }
  }
  const [printFallback, setPrintFallback] = useState(false);
  const printFrame = useRef<HTMLIFrameElement>(null);
  const [url, setUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [currentTime] = useState(() => Date.now());
  const [expiry, setExpiry] = useState(() =>
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16),
  );

  const [confirmation, setConfirmation] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    variant: 'info' | 'warning' | 'danger' | 'success';
    onConfirm: () => void;
  } | null>(null);

  const canShare = document && ['ready', 'sent', 'accepted', 'booked'].includes(document.status);

  function requestStatusChange(value: 'ready' | 'sent' | 'accepted' | 'declined' | 'draft') {
    let title: string;
    let message: string;
    let variant: 'info' | 'warning' | 'danger' | 'success' = 'info';

    switch (value) {
      case 'ready':
        title = text('Mark Quotation Ready', 'تجهيز عرض السعر');
        message = text(
          'Are you sure you want to mark this quotation as ready for customer sharing?',
          'هل أنت متأكد من تجهيز هذا العرض للمشاركة مع العميل؟',
        );
        variant = 'info';
        break;
      case 'sent':
        title = text('Mark as Shared', 'تسجيل مشاركة العرض');
        message = text(
          'Are you sure you want to record that this quotation has been shared with the customer?',
          'هل أنت متأكد من تسجيل مشاركة هذا العرض مع العميل؟',
        );
        variant = 'info';
        break;
      case 'accepted':
        title = text('Record Customer Acceptance', 'تسجيل قبول العميل');
        message = text(
          'Are you sure you want to record customer acceptance for this quotation?',
          'هل أنت متأكد من تسجيل قبول وموافقة العميل على هذا العرض؟',
        );
        variant = 'success';
        break;
      case 'declined':
        title = text('Record Decline', 'تسجيل الرفض');
        message = text(
          'Are you sure you want to record that the customer declined this quotation?',
          'هل أنت متأكد من تسجيل رفض العميل لهذا العرض؟',
        );
        variant = 'danger';
        break;
      default:
        title = text('Confirm Status Update', 'تأكيد تغيير الحالة');
        message = text(
          'Are you sure you want to update the status of this quotation?',
          'هل أنت متأكد من تحديث حالة هذا العرض؟',
        );
    }

    setConfirmation({
      isOpen: true,
      title,
      message,
      variant,
      onConfirm: () => {
        setConfirmation(null);
        void status(value);
      },
    });
  }

  function requestRevoke(shareId: string) {
    setConfirmation({
      isOpen: true,
      title: text('Revoke Share Link', 'إلغاء رابط المشاركة'),
      message: text(
        'Are you sure you want to revoke this share link? The customer will no longer be able to access it.',
        'هل أنت متأكد من إلغاء هذا الرابط؟ لن يتمكن العميل من فتح العرض بعد الآن.',
      ),
      variant: 'danger',
      onConfirm: () => {
        setConfirmation(null);
        void revoke(shareId);
      },
    });
  }

  async function status(value: 'ready' | 'sent' | 'accepted' | 'declined' | 'draft') {
    if (!document || !csrfToken || busy) return;
    setBusy(true);
    setFeedback('');
    try {
      const res = await apiRequest<QuotationDocument>(`/quotations/${id}/status`, {
        method: 'POST',
        csrfToken,
        body: { status: value, version: document.version, requestKey: crypto.randomUUID() },
      });
      setUpdated(res);
      toast.success(
        text('Quotation status updated', 'تم تحديث حالة العرض بنجاح'),
        text(`Status changed to ${value}`, `تم تغيير الحالة إلى ${label(value)}`),
      );
    } catch (error) {
      const msg =
        error instanceof ApiError && error.code === 'RECORD_CHANGED'
          ? text(
              'Quotation changed. Reload before updating.',
              'الكوتيشن اتغير. أعد تحميله قبل التحديث.',
            )
          : text(
              'Could not update. Complete required customer, dates and pricing first.',
              'تعذّر التحديث. أكمل العميل والتواريخ والتسعير المطلوب أولًا.',
            );
      setFeedback(msg);
      toast.error(text('Update failed', 'فشل التحديث'), msg);
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    if (!document || !csrfToken || busy) return;
    setBusy(true);
    setFeedback('');
    try {
      const result = await apiRequest<{ url: string }>(`/quotations/${id}/shares`, {
        method: 'POST',
        csrfToken,
        body: { version: document.version, expiresAt: new Date(expiry + 'Z').toISOString() },
      });
      setUrl(result.url);
      shares.reload();
      toast.success(
        text('Share link created', 'تم إنشاء رابط المشاركة بنجاح'),
        text(
          'The customer can view the quotation using this link.',
          'يمكن للعميل فتح العرض عبر هذا الرابط.',
        ),
      );
    } catch {
      const msg = text(
        'Could not create the link. Use a ready quotation and an expiry within 30 days.',
        'تعذّر إنشاء الرابط. استخدم عرضًا جاهزًا وصلاحية خلال 30 يومًا.',
      );
      setFeedback(msg);
      toast.error(text('Creation failed', 'فشل إنشاء الرابط'), msg);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(shareId: string) {
    if (!csrfToken || busy) return;
    setBusy(true);
    try {
      await apiRequest(`/quotations/${id}/shares/${shareId}`, { method: 'DELETE', csrfToken });
      shares.reload();
      setUrl('');
      toast.success(
        text('Share link revoked', 'تم إلغاء رابط المشاركة'),
        text('The link is no longer accessible.', 'لم يعد الرابط متاحاً للعميل.'),
      );
    } catch {
      const msg = text('Could not revoke the link.', 'تعذّر إلغاء الرابط.');
      setFeedback(msg);
      toast.error(text('Revoke failed', 'فشل الإلغاء'), msg);
    } finally {
      setBusy(false);
    }
  }

  async function download() {
    if (!document || busy) return;
    setBusy(true);
    setFeedback('');
    setPrintFallback(false);
    try {
      await downloadQuotationPdf(
        `/quotations/${id}/pdf?version=${document.version}&locale=${language}`,
        `quotation-${document.reference}-${language}.pdf`,
      );
      toast.success(
        text('PDF download initiated', 'تم بدء تحميل ملف PDF'),
        text(`Quotation ${document.reference}`, `عرض السعر ${document.reference}`),
      );
    } catch (error) {
      if (error instanceof ApiError && error.code === 'PDF_ENGINE_UNAVAILABLE') {
        setPrintFallback(true);
        const msg = text(
          'Choose Print / Save PDF to save this quotation from your browser.',
          'اختار طباعة / حفظ PDF عشان تحفظ العرض من المتصفح.',
        );
        setFeedback(msg);
        toast.info(text('Print PDF mode available', 'طباعة PDF متاحة عبر المتصفح'), msg);
        setActiveTab('preview');
        return;
      }
      const msg = text(
        'Could not prepare the PDF. Retry or ask an administrator to check the PDF service.',
        'تعذّر تجهيز PDF. حاول مرة أخرى أو اطلب من الأدمن مراجعة خدمة PDF.',
      );
      setFeedback(msg);
      toast.error(text('Download failed', 'فشل التحميل'), msg);
    } finally {
      setBusy(false);
    }
  }

  const copyToClipboard = (textToCopy: string) => {
    void navigator.clipboard
      .writeText(textToCopy)
      .then(() => {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
        toast.success(
          text('Link copied to clipboard', 'تم نسخ الرابط إلى الحافظة'),
          text('Ready to share with client', 'جاهز للإرسال للعميل'),
        );
      })
      .catch(() => {
        toast.error(
          text('Failed to copy', 'تعذر النسخ'),
          text('Please copy manually', 'انسخ الرابط يدوياً'),
        );
      });
  };

  const c = document?.content;
  const p = document?.price;
  const totalTravelers =
    (c?.pricing?.adults || 0) + (c?.pricing?.children || 0) + (c?.pricing?.infants || 0);

  return (
    <div className="w-full pb-10 space-y-6">
      {/* Page Header */}
      <PageHeader
        back="/quotations"
        backLabel={text('All Quotations', 'كل العروض')}
        title={document?.reference ?? text('Quotation', 'عرض السعر')}
        description={
          document
            ? `${c?.title?.[isRTL ? 'ar' : 'en'] || c?.title?.en || text('Untitled Tour', 'رحلة بدون اسم')} · ${document.customer?.fullName ?? (document.customerName || text('General Client', 'عميل عام'))}`
            : ''
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {document && (
              <StatusBadge
                variant={getQuotationStatusVariant(document.status)}
                className="px-3 py-1 text-xs"
              >
                {label(document.status)}
              </StatusBadge>
            )}

            {document &&
              !historicalVersion &&
              !booking.data &&
              ['draft', 'ready', 'sent', 'accepted'].includes(document.status) &&
              (bookingFile.data || convertedFile?.id === id ? (
                <Button type="button" onClick={() => navigate('/bookings/new?quotationId=' + id)}>
                  {text('Open Booking File', 'فتح ملف الحجز')}
                </Button>
              ) : (
                <Button
                  type="button"
                  loading={converting}
                  disabled={bookingFile.loading}
                  onClick={() => void convertBookingFile()}
                >
                  <Plus size={15} aria-hidden="true" />
                  {text('Convert to Booking File', 'تحويل إلى ملف حجز')}
                </Button>
              ))}

            {booking.data && (
              <Link
                className="rounded-xl bg-white/15 px-4 py-2 text-sm font-bold text-white hover:bg-white/25 transition-all inline-flex items-center gap-1.5"
                to={`/bookings/${booking.data.id}`}
              >
                <CheckCheck size={15} />
                {text('View Booking', 'عرض الحجز')}
              </Link>
            )}

            {document && !historicalVersion && document.status !== 'booked' && (
              <Link
                className="rounded-xl bg-white/15 px-4 py-2 text-sm font-bold text-white hover:bg-white/25 transition-all inline-flex items-center gap-1.5"
                to={`/quotations/${id}/edit`}
              >
                <Pencil size={15} />
                {text('Edit', 'تعديل')}
              </Link>
            )}

            <Button
              className="bg-white text-blue-600 hover:bg-gray-50 font-bold shadow-xs flex items-center gap-1.5"
              disabled={!document || busy}
              loading={busy}
              onClick={() => void download()}
            >
              <FileDown size={15} />
              {text('Download PDF', 'تحميل PDF')}
            </Button>
          </div>
        }
      />

      <DataState {...resource} retry={resource.reload} />

      {feedback && (
        <div
          role="status"
          className="rounded-2xl p-4 bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-100 dark:border-blue-900/50 flex items-center justify-between"
        >
          <span className="text-sm font-medium">{feedback}</span>
          {printFallback && presentation.data && !presentation.error && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => printFrame.current?.contentWindow?.print()}
              className="bg-white text-xs font-bold"
            >
              <Printer size={14} className="me-1" />
              {text('Print / Save PDF', 'طباعة / حفظ PDF')}
            </Button>
          )}
        </div>
      )}

      {document && c && (
        <>
          {/* Executive Metrics / KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label={text('Customer', 'العميل')}
              value={document.customer?.fullName ?? (document.customerName || '—')}
              trend={
                document.customer?.email ||
                document.customer?.phone ||
                text('Unassigned Client', 'عميل غير مسجل')
              }
              trendType="neutral"
              icon={Users}
              iconColor="text-blue-500"
              onClick={
                document.customer?.id || document.customerId
                  ? () => navigate(`/customers/${document.customer?.id || document.customerId}`)
                  : undefined
              }
            />

            <StatCard
              label={text('Travelers & Dates', 'المسافرين والتواريخ')}
              value={
                totalTravelers > 0
                  ? `${totalTravelers} ${text('Travelers', 'مسافرين')}`
                  : text('No pax set', 'لم يحدد')
              }
              trend={
                c.pricing.startDate && c.pricing.endDate
                  ? `${c.pricing.startDate} → ${c.pricing.endDate}`
                  : c.duration?.[isRTL ? 'ar' : 'en'] || c.duration?.en || '—'
              }
              trendType="neutral"
              icon={Calendar}
              iconColor="text-emerald-500"
            />

            <StatCard
              label={text('Tour Type & Destination', 'نوع الرحلة والوجهة')}
              value={label(c.type)}
              trend={
                c.destination?.[isRTL ? 'ar' : 'en'] ||
                c.destination?.en ||
                c.location?.[isRTL ? 'ar' : 'en'] ||
                '—'
              }
              trendType="neutral"
              icon={Compass}
              iconColor="text-indigo-500"
            />

            <StatCard
              label={text('Total Commercial Value', 'القيمة التجارية الإجمالية')}
              value={
                formatFinanceMoney(
                  p?.total ?? null,
                  c.pricing.currency,
                  isRTL ? 'ar-EG' : 'en-US',
                ) || '—'
              }
              trend={
                document.validUntil
                  ? `${text('Valid until', 'صالح حتى')}: ${document.validUntil}`
                  : text('No validity limit', 'بدون تاريخ انتهاء')
              }
              trendType="neutral"
              icon={CreditCard}
              iconColor="text-amber-500"
            />
          </div>

          {/* Workflow Lifecycle Card */}
          <Card className="rounded-3xl border-0 shadow-sm bg-gradient-to-r from-blue-50/70 via-indigo-50/40 to-white dark:from-gray-900 dark:via-gray-900/90 dark:to-gray-800">
            <CardContent className="p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    {text('Quotation Lifecycle', 'مسار عرض السعر')}
                  </span>
                  <StatusBadge variant={getQuotationStatusVariant(document.status)}>
                    {label(document.status)}
                  </StatusBadge>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-300 font-medium">
                  {document.status === 'draft' &&
                    text(
                      'This quotation is currently in draft. Complete requirements and mark as ready to present to client.',
                      'عرض السعر قيد الإعداد (مسودة). أكمل التفاصيل والتسعير لتجهيزه للمشاركة مع العميل.',
                    )}
                  {document.status === 'ready' &&
                    text(
                      'Quotation is priced and ready. Generate a protected client share link or record as sent.',
                      'عرض السعر جاهز ومُسعر. يمكنك إنشاء رابط مشاركة محمي للعميل أو تسجيل إرساله.',
                    )}
                  {document.status === 'sent' &&
                    text(
                      'Quotation is shared with the client. Awaiting customer review and acceptance.',
                      'تمت مشاركة العرض مع العميل. في انتظار المراجعة والموافقة.',
                    )}
                  {document.status === 'accepted' &&
                    text(
                      'Client approved this proposal. You can convert it into a booking file.',
                      'وافق العميل على العرض. يمكنك تحويله إلى ملف حجز.',
                    )}
                  {document.status === 'booked' &&
                    text(
                      'A travel booking was created from this quotation.',
                      'تم تحويل عرض السعر بنجاح إلى حجز تجاري فعّال.',
                    )}
                  {document.status === 'declined' &&
                    text(
                      'Quotation was declined by the client. You can create a new version or review pricing.',
                      'تم رفض عرض السعر من قبل العميل. يمكنك إنشاء إصدار جديد أو مراجعة التسعير.',
                    )}
                  {document.status === 'expired' &&
                    text(
                      'Quotation validity has expired according to the set validity date.',
                      'انتهت صلاحية عرض السعر بناءً على تاريخ الصلاحية المحدد.',
                    )}
                </p>
              </div>

              {/* Status Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {!historicalVersion && document.status === 'draft' && (
                  <Button
                    loading={busy}
                    onClick={() => requestStatusChange('ready')}
                    className="font-bold flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={16} />
                    {text('Mark Ready', 'تجهيز العرض')}
                  </Button>
                )}

                {!historicalVersion && document.status === 'ready' && (
                  <Button
                    variant="outline"
                    loading={busy}
                    onClick={() => requestStatusChange('sent')}
                    className="bg-white dark:bg-gray-800 font-bold flex items-center gap-1.5"
                  >
                    <Share2 size={16} />
                    {text('Mark Shared', 'تسجيل المشاركة')}
                  </Button>
                )}

                {!historicalVersion && ['ready', 'sent'].includes(document.status) && (
                  <Button
                    loading={busy}
                    onClick={() => requestStatusChange('accepted')}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5"
                  >
                    <CheckCircle2 size={16} />
                    {text('Record Acceptance', 'تسجيل قبول العميل')}
                  </Button>
                )}

                {!historicalVersion && ['ready', 'sent', 'accepted'].includes(document.status) && (
                  <Button
                    variant="outline"
                    loading={busy}
                    onClick={() => requestStatusChange('declined')}
                    className="text-rose-600 border-rose-200 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold flex items-center gap-1.5"
                  >
                    <XCircle size={16} />
                    {text('Record Decline', 'تسجيل الرفض')}
                  </Button>
                )}

                <Button
                  variant="outline"
                  disabled={!canShare || busy || Boolean(historicalVersion)}
                  onClick={() => setActiveTab('shares')}
                  className="bg-white dark:bg-gray-800 font-bold flex items-center gap-1.5"
                >
                  <Share2 size={16} />
                  {text('Share Links', 'روابط المشاركة')}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Senior Navigation Tabs */}
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
            <nav className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('details')}
                className={cn(
                  'px-4 py-2.5 rounded-2xl text-sm font-bold transition-all flex items-center gap-2 cursor-pointer',
                  activeTab === 'details'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-100 dark:border-gray-700',
                )}
              >
                <FileText size={16} />
                <span>{text('Quotation Details & Costing', 'تفاصيل العرض والتسعير')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={cn(
                  'px-4 py-2.5 rounded-2xl text-sm font-bold transition-all flex items-center gap-2 cursor-pointer',
                  activeTab === 'preview'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-100 dark:border-gray-700',
                )}
              >
                <Eye size={16} />
                <span>{text('Customer Presentation Preview', 'معاينة العرض للعميل')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('shares')}
                className={cn(
                  'px-4 py-2.5 rounded-2xl text-sm font-bold transition-all flex items-center gap-2 cursor-pointer',
                  activeTab === 'shares'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-100 dark:border-gray-700',
                )}
              >
                <Share2 size={16} />
                <span>{text('Share Links & Access', 'روابط المشاركة والتتبع')}</span>
                {shares.data?.shares && shares.data.shares.length > 0 && (
                  <span className="ms-1 px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300">
                    {shares.data.shares.length}
                  </span>
                )}
              </button>
            </nav>

            {activeTab === 'preview' && (
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-gray-500">
                  {text('Language', 'اللغة')}:
                </span>
                <div className="flex rounded-xl bg-gray-100 dark:bg-gray-800 p-0.5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setLanguage('en')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg transition-all',
                      language === 'en'
                        ? 'bg-white dark:bg-gray-900 text-blue-600 shadow-2xs font-extrabold'
                        : 'text-gray-500 hover:text-gray-900',
                    )}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage('ar')}
                    className={cn(
                      'px-2.5 py-1 rounded-lg transition-all',
                      language === 'ar'
                        ? 'bg-white dark:bg-gray-900 text-blue-600 shadow-2xs font-extrabold'
                        : 'text-gray-500 hover:text-gray-900',
                    )}
                  >
                    عربي
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* TAB 1: Quotation Details & Costing */}
          {activeTab === 'details' && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              {/* Main Column */}
              <div className="space-y-6 xl:col-span-8">
                {/* Trip Overview Card */}
                <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-gray-900">
                  <CardHeader className="flex flex-row items-center justify-between pb-4">
                    <CardTitle className="text-lg font-bold flex items-center gap-2">
                      <Compass className="text-blue-600 h-5 w-5" />
                      <span>{text('Program Overview', 'نظرة عامة على البرنامج')}</span>
                    </CardTitle>
                    {c.categories && c.categories.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {c.categories.map((cat) => (
                          <span
                            key={cat}
                            className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50/70 dark:bg-gray-800/40 border border-slate-100 dark:border-gray-800">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          {text('Duration', 'المدة')}
                        </div>
                        <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5">
                          {c.duration?.[isRTL ? 'ar' : 'en'] || c.duration?.en || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          {text('Group Size', 'حجم المجموعة')}
                        </div>
                        <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5">
                          {c.groupSize?.[isRTL ? 'ar' : 'en'] || c.groupSize?.en || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          {text('Travel Style', 'نمط الرحلة')}
                        </div>
                        <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5">
                          {c.travelStyle?.[isRTL ? 'ar' : 'en'] || c.travelStyle?.en || '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          {text('Destination', 'الوجهة')}
                        </div>
                        <div className="text-sm font-bold text-gray-900 dark:text-white mt-0.5">
                          {c.destination?.[isRTL ? 'ar' : 'en'] || c.destination?.en || '—'}
                        </div>
                      </div>
                    </div>

                    {(c.overview?.[isRTL ? 'ar' : 'en'] || c.overview?.en) && (
                      <div className="pt-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                          {text('Summary & Experience', 'ملخص الرحلة')}
                        </h4>
                        <div
                          className="prose dark:prose-invert max-w-none text-sm text-gray-700 dark:text-gray-300 leading-relaxed"
                          dangerouslySetInnerHTML={{
                            __html: c.overview?.[isRTL ? 'ar' : 'en'] || c.overview?.en,
                          }}
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Itinerary Timeline */}
                <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-gray-900">
                  <CardHeader>
                    <CardTitle className="text-lg font-bold flex items-center gap-2">
                      <Calendar className="text-blue-600 h-5 w-5" />
                      <span>{text('Detailed Itinerary', 'برنامج الرحلة المفصل')}</span>
                      <span className="text-xs font-medium text-gray-400 ms-1">
                        ({c.itinerary?.length || 0} {text('Days', 'أيام')})
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {(!c.itinerary || c.itinerary.length === 0) && (
                      <p className="text-sm text-gray-400 italic text-center py-6">
                        {text(
                          'No itinerary days configured for this quotation.',
                          'لا يوجد برنامج أيام مدخل في هذا العرض.',
                        )}
                      </p>
                    )}

                    {c.itinerary?.map((day, idx) => (
                      <div
                        key={day.id || idx}
                        className="rounded-2xl border border-gray-100 dark:border-gray-800 p-4.5 bg-slate-50/40 dark:bg-gray-800/30 space-y-2.5 transition-all hover:border-blue-200 dark:hover:border-blue-900/40"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-blue-600 text-white shadow-2xs">
                              {day.day?.[isRTL ? 'ar' : 'en'] ||
                                day.day?.en ||
                                `${text('Day', 'اليوم')} ${idx + 1}`}
                            </span>
                            <h4 className="text-sm font-bold text-gray-900 dark:text-white">
                              {day.title?.[isRTL ? 'ar' : 'en'] || day.title?.en}
                            </h4>
                          </div>

                          {(day.meals?.[isRTL ? 'ar' : 'en'] || day.meals?.en) && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-900">
                              <Utensils size={12} />
                              <span>{day.meals?.[isRTL ? 'ar' : 'en'] || day.meals?.en}</span>
                            </span>
                          )}
                        </div>

                        {(day.description?.[isRTL ? 'ar' : 'en'] || day.description?.en) && (
                          <div
                            className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed ps-1"
                            dangerouslySetInnerHTML={{
                              __html: day.description?.[isRTL ? 'ar' : 'en'] || day.description?.en,
                            }}
                          />
                        )}
                      </div>
                    ))}

                    {(c.itineraryNote?.[isRTL ? 'ar' : 'en'] || c.itineraryNote?.en) && (
                      <div className="mt-3 p-3 rounded-xl bg-amber-50/70 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200 border border-amber-200/60 text-xs leading-relaxed">
                        <strong>{text('Note', 'ملاحظة')}: </strong>
                        {c.itineraryNote?.[isRTL ? 'ar' : 'en'] || c.itineraryNote?.en}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Hotels & Accommodations */}
                <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-gray-900">
                  <CardHeader>
                    <CardTitle className="text-lg font-bold flex items-center gap-2">
                      <Bed className="text-blue-600 h-5 w-5" />
                      <span>{text('Hotels & Accommodations', 'الفنادق والإقامة')}</span>
                      <span className="text-xs font-medium text-gray-400 ms-1">
                        ({c.hotels?.length || 0})
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {(!c.hotels || c.hotels.length === 0) && (
                      <p className="text-sm text-gray-400 italic text-center py-6">
                        {text(
                          'No hotels selected for this quotation.',
                          'لم يتم إضافة فنادق في هذا العرض.',
                        )}
                      </p>
                    )}

                    {c.hotels?.map((hotel) => (
                      <div
                        key={hotel.id}
                        className="rounded-2xl border border-gray-100 dark:border-gray-800 p-4 bg-slate-50/40 dark:bg-gray-800/30 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-base font-bold text-gray-900 dark:text-white">
                                {hotel.name?.[isRTL ? 'ar' : 'en'] || hotel.name?.en}
                              </h4>
                              {hotel.rating && (
                                <div className="flex items-center text-amber-400">
                                  {Array.from({ length: Number(hotel.rating) || 0 }).map((_, i) => (
                                    <Star key={i} size={13} className="fill-amber-400" />
                                  ))}
                                </div>
                              )}
                            </div>
                            <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                              <MapPin size={12} />
                              {hotel.location?.[isRTL ? 'ar' : 'en'] || hotel.location?.en}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                'px-2.5 py-1 rounded-xl text-xs font-bold',
                                hotel.includedInPackage
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-100'
                                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-100',
                              )}
                            >
                              {hotel.includedInPackage
                                ? text('Included in package', 'مشمول بالسعر')
                                : text('Additional charge', 'رسوم إضافية')}
                            </span>
                            {hotel.checkIn && hotel.checkOut && (
                              <span className="text-xs text-gray-500 font-semibold bg-white dark:bg-gray-800 px-2.5 py-1 rounded-xl border border-gray-200 dark:border-gray-700">
                                {hotel.checkIn} → {hotel.checkOut}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Rooms Table */}
                        {hotel.rooms && hotel.rooms.length > 0 && (
                          <div className="overflow-x-auto rounded-xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900">
                            <table className="w-full text-xs text-left rtl:text-right">
                              <thead className="bg-gray-50 dark:bg-gray-800 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                                <tr>
                                  <th className="px-3 py-2.5">{text('Room Type', 'نوع الغرفة')}</th>
                                  <th className="px-3 py-2.5">{text('Meal Plan', 'الإقامة')}</th>
                                  <th className="px-3 py-2.5">{text('Count', 'العدد')}</th>
                                  <th className="px-3 py-2.5">{text('Occupancy', 'الإشغال')}</th>
                                  <th className="px-3 py-2.5 text-end">
                                    {text('Rate / Night', 'سعر الليلة')}
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                                {hotel.rooms.map((room) => (
                                  <tr key={room.id}>
                                    <td className="px-3 py-2 font-bold text-gray-900 dark:text-white">
                                      {room.name?.[isRTL ? 'ar' : 'en'] || room.name?.en}
                                    </td>
                                    <td className="px-3 py-2 text-gray-600 dark:text-gray-300">
                                      {room.board?.[isRTL ? 'ar' : 'en'] || room.board?.en || '—'}
                                    </td>
                                    <td className="px-3 py-2 font-semibold">{room.count}</td>
                                    <td className="px-3 py-2 text-gray-500">
                                      {room.adults} {text('Adults', 'بالغين')}
                                      {room.children > 0 &&
                                        `, ${room.children} ${text('Kids', 'أطفال')}`}
                                    </td>
                                    <td className="px-3 py-2 text-end font-bold text-gray-900 dark:text-white">
                                      {formatFinanceMoney(
                                        room.sellPerNight,
                                        c.pricing.currency,
                                        isRTL ? 'ar-EG' : 'en-US',
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>

                {/* Inclusions & Exclusions */}
                {(() => {
                  const includedText =
                    (isRTL ? c.included?.ar : c.included?.en) ||
                    c.included?.en ||
                    c.included?.ar ||
                    '';
                  const excludedText =
                    (isRTL ? c.excluded?.ar : c.excluded?.en) ||
                    c.excluded?.en ||
                    c.excluded?.ar ||
                    '';

                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Inclusions */}
                      <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-gray-900">
                        <CardHeader className="pb-3 border-b border-gray-100 dark:border-gray-800">
                          <CardTitle className="text-base font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                            <Check className="h-4 w-4 text-emerald-600" />
                            <span>
                              {text('Inclusions (What is included)', 'المشمول في البرنامج')}
                            </span>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4">
                          {includedText ? (
                            <ul className="space-y-2 text-xs text-gray-700 dark:text-gray-300">
                              {includedText
                                .split('\n')
                                .filter(Boolean)
                                .map((line, idx) => (
                                  <li key={idx} className="flex items-start gap-2">
                                    <span className="text-emerald-500 mt-0.5 shrink-0">✓</span>
                                    <span>{line.replace(/^[-•*]\s*/, '')}</span>
                                  </li>
                                ))}
                            </ul>
                          ) : (
                            <p className="text-xs text-gray-400 italic">
                              {text('No inclusions specified.', 'لم يتم تحديد البنود المشمولة.')}
                            </p>
                          )}
                        </CardContent>
                      </Card>

                      {/* Exclusions */}
                      <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-gray-900">
                        <CardHeader className="pb-3 border-b border-gray-100 dark:border-gray-800">
                          <CardTitle className="text-base font-bold text-rose-700 dark:text-rose-400 flex items-center gap-2">
                            <X className="h-4 w-4 text-rose-600" />
                            <span>
                              {text('Exclusions (Not included)', 'غير المشمول في البرنامج')}
                            </span>
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4">
                          {excludedText ? (
                            <ul className="space-y-2 text-xs text-gray-700 dark:text-gray-300">
                              {excludedText
                                .split('\n')
                                .filter(Boolean)
                                .map((line, idx) => (
                                  <li key={idx} className="flex items-start gap-2">
                                    <span className="text-rose-400 mt-0.5 shrink-0">✕</span>
                                    <span>{line.replace(/^[-•*]\s*/, '')}</span>
                                  </li>
                                ))}
                            </ul>
                          ) : (
                            <p className="text-xs text-gray-400 italic">
                              {text('No exclusions specified.', 'لم يتم تحديد البنود المستثناة.')}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    </div>
                  );
                })()}

                {/* Optional Add-ons */}
                {c.addOns && c.addOns.length > 0 && (
                  <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-gray-900">
                    <CardHeader>
                      <CardTitle className="text-lg font-bold flex items-center gap-2">
                        <Sparkles className="text-blue-600 h-5 w-5" />
                        <span>{text('Optional Add-ons', 'الإضافات الاختيارية')}</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {c.addOns.map((addon) => {
                          const isSelected = c.pricing.selectedAddOns?.includes(addon.id);
                          return (
                            <div
                              key={addon.id}
                              className={cn(
                                'p-3.5 rounded-2xl border transition-all flex items-center justify-between',
                                isSelected
                                  ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                                  : 'border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900',
                              )}
                            >
                              <div>
                                <h5 className="text-xs font-bold text-gray-900 dark:text-white">
                                  {addon.title?.[isRTL ? 'ar' : 'en'] || addon.title?.en}
                                </h5>
                                <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                                  {addon.price
                                    ? formatFinanceMoney(
                                        addon.price,
                                        c.pricing.currency,
                                        isRTL ? 'ar-EG' : 'en-US',
                                      )
                                    : text('On Request', 'حسب الطلب')}
                                </span>
                              </div>
                              {isSelected && (
                                <StatusBadge variant="blue">{text('Selected', 'محدد')}</StatusBadge>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Terms & Internal Notes */}
                <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-gray-900">
                  <CardContent className="p-6 space-y-4">
                    {(c.terms?.[isRTL ? 'ar' : 'en'] || c.terms?.en) && (
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-1">
                          {text('Terms & Conditions', 'الشروط والأحكام')}
                        </h4>
                        <p className="text-xs text-gray-600 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
                          {c.terms?.[isRTL ? 'ar' : 'en'] || c.terms?.en}
                        </p>
                      </div>
                    )}

                    {c.internalNotes && (
                      <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 mb-1">
                          <Lock size={13} />
                          <span>
                            {text(
                              'Internal Agent Notes (Not visible to customer)',
                              'ملاحظات داخلية لفريق العمل (سرية ولا تظهر للعميل)',
                            )}
                          </span>
                        </div>
                        <p className="text-xs text-amber-900 dark:text-amber-200 whitespace-pre-wrap leading-relaxed">
                          {c.internalNotes}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Sidebar Column */}
              <div className="space-y-6 xl:col-span-4">
                {/* Commercial Pricing Summary Card */}
                <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-gray-900 overflow-hidden">
                  <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-4">
                    <CardTitle className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                      <CreditCard className="text-blue-600 h-4 w-4" />
                      <span>{text('Financial & Pricing Summary', 'تفاصيل التسعير والحسابات')}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 space-y-4">
                    <div className="space-y-2.5 text-xs">
                      <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                        <span>{text('Base Package Price', 'السعر الأساسي للباقة')}</span>
                        <span className="font-semibold text-gray-900 dark:text-white">
                          {formatFinanceMoney(
                            c.pricing.basePrice,
                            c.pricing.currency,
                            isRTL ? 'ar-EG' : 'en-US',
                          )}
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                        <span>
                          {text('Travelers Subtotal', 'إجمالي المسافرين')} ({totalTravelers}{' '}
                          {text('Pax', 'فرد')})
                        </span>
                        <span className="font-semibold text-gray-900 dark:text-white">
                          {formatFinanceMoney(
                            p?.travelersTotal ?? null,
                            c.pricing.currency,
                            isRTL ? 'ar-EG' : 'en-US',
                          )}
                        </span>
                      </div>

                      {p?.discount && Number(p.discount) > 0 && (
                        <div className="flex justify-between items-center text-emerald-600 font-semibold">
                          <span>
                            {text('Discount Applied', 'الخصم المطبق')} ({c.pricing.discountPercent}
                            %)
                          </span>
                          <span>
                            -
                            {formatFinanceMoney(
                              p.discount,
                              c.pricing.currency,
                              isRTL ? 'ar-EG' : 'en-US',
                            )}
                          </span>
                        </div>
                      )}

                      {p?.hotelTotal && Number(p.hotelTotal) > 0 && (
                        <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                          <span>{text('Hotels & Accommodations', 'إجمالي الفنادق')}</span>
                          <span className="font-semibold text-gray-900 dark:text-white">
                            {formatFinanceMoney(
                              p.hotelTotal,
                              c.pricing.currency,
                              isRTL ? 'ar-EG' : 'en-US',
                            )}
                          </span>
                        </div>
                      )}

                      {p?.addOnTotal && Number(p.addOnTotal) > 0 && (
                        <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                          <span>{text('Add-ons Total', 'إجمالي الإضافات')}</span>
                          <span className="font-semibold text-gray-900 dark:text-white">
                            {formatFinanceMoney(
                              p.addOnTotal,
                              c.pricing.currency,
                              isRTL ? 'ar-EG' : 'en-US',
                            )}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Final Grand Total Box */}
                    <div className="rounded-2xl bg-blue-600 text-white p-5 space-y-1 shadow-md">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
                        {text('Grand Client Total', 'إجمالي سعر العميل')}
                      </div>
                      <div className="text-3xl font-extrabold tracking-tight">
                        {formatFinanceMoney(
                          p?.total ?? null,
                          c.pricing.currency,
                          isRTL ? 'ar-EG' : 'en-US',
                        )}
                      </div>
                      {p?.units?.adult && (
                        <div className="text-xs text-blue-100 pt-1">
                          {formatFinanceMoney(
                            p.units.adult,
                            c.pricing.currency,
                            isRTL ? 'ar-EG' : 'en-US',
                          )}{' '}
                          / {text('Per Adult', 'لكل فرد بالغ')}
                        </div>
                      )}
                    </div>

                    {/* Profit & Commercial Margin (Internal) */}
                    {p?.totalCost && (
                      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-gray-800/40 border border-slate-100 dark:border-gray-800 space-y-1.5 text-xs">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          {text('Internal Profitability', 'الربحية التقديرية')}
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">
                            {text('Total Cost', 'إجمالي التكلفة')}:
                          </span>
                          <span className="font-semibold">
                            {formatFinanceMoney(
                              p.totalCost,
                              c.pricing.currency,
                              isRTL ? 'ar-EG' : 'en-US',
                            )}
                          </span>
                        </div>
                        {p.total && (
                          <div className="flex justify-between text-emerald-600 font-bold">
                            <span>{text('Gross Profit', 'هامش الربح')}:</span>
                            <span>
                              {formatFinanceMoney(
                                (Number(p.total) - Number(p.totalCost)).toFixed(2),
                                c.pricing.currency,
                                isRTL ? 'ar-EG' : 'en-US',
                              )}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Customer Quick Card */}
                {(document.customer || document.customerId) && (
                  <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-gray-900">
                    <CardHeader className="border-b border-gray-100 dark:border-gray-800 pb-3">
                      <CardTitle className="text-sm font-bold text-gray-900 dark:text-white flex items-center justify-between">
                        <span>{text('Client Record', 'ملف العميل')}</span>
                        <span className="text-[11px] font-bold text-blue-600 bidi-isolate">
                          {document.customer?.referenceCode ||
                            `TN-CU-${document.customer?.id || document.customerId}`}
                        </span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-5 space-y-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 font-extrabold flex items-center justify-center text-sm shrink-0">
                          {(document.customer?.fullName || document.customerName || 'CU')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-gray-900 dark:text-white truncate">
                            {document.customer?.fullName ||
                              document.customerName ||
                              text('Client', 'العميل')}
                          </div>
                          <div className="text-xs text-gray-400">
                            {text('Verified Profile', 'ملف عميل مؤكد')}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs pt-1">
                        {document.customer?.email && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                            <Mail size={13} className="text-gray-400 shrink-0" />
                            <a
                              href={`mailto:${document.customer.email}`}
                              className="truncate hover:underline text-blue-600 dark:text-blue-400"
                            >
                              {document.customer.email}
                            </a>
                          </div>
                        )}

                        {document.customer?.phone && (
                          <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                            <Phone size={13} className="text-gray-400 shrink-0" />
                            <a
                              href={`tel:${document.customer.phone}`}
                              className="hover:underline font-mono"
                            >
                              {document.customer.phone}
                            </a>
                          </div>
                        )}
                      </div>

                      <Link
                        to={`/customers/${document.customer?.id || document.customerId}`}
                        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-all"
                      >
                        <Users size={14} />
                        <span>{text('Open Customer File', 'فتح ملف العميل')}</span>
                      </Link>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Customer Presentation Preview */}
          {activeTab === 'preview' && (
            <div className="space-y-4">
              {/* Presentation Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-xs">
                <div className="flex items-center gap-2">
                  <Eye className="text-blue-600 h-5 w-5" />
                  <span className="text-sm font-bold text-gray-900 dark:text-white">
                    {text('Live Customer Proposal View', 'معاينة العرض كما يراه العميل')}
                  </span>
                  <span className="text-xs text-gray-400">
                    ({language === 'ar' ? 'العربية' : 'English'})
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => printFrame.current?.contentWindow?.print()}
                    className="font-bold flex items-center gap-1.5 text-xs bg-white dark:bg-gray-800"
                  >
                    <Printer size={14} />
                    <span>{text('Print Proposal', 'طباعة العرض')}</span>
                  </Button>

                  <Button
                    size="sm"
                    loading={busy}
                    onClick={() => void download()}
                    className="font-bold flex items-center gap-1.5 text-xs"
                  >
                    <FileDown size={14} />
                    <span>{text('Download PDF', 'تحميل PDF')}</span>
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab('shares')}
                    className="font-bold flex items-center gap-1.5 text-xs bg-white dark:bg-gray-800"
                  >
                    <Share2 size={14} />
                    <span>{text('Share Link', 'رابط المشاركة')}</span>
                  </Button>
                </div>
              </div>

              {/* Browser Device Mockup Frame */}
              <div className="rounded-3xl border border-gray-200 dark:border-gray-800 overflow-hidden shadow-lg bg-white dark:bg-gray-950">
                {/* Mockup Titlebar */}
                <div className="bg-slate-100 dark:bg-gray-800 px-4 py-2.5 flex items-center gap-3 border-b border-gray-200 dark:border-gray-700">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-red-400 inline-block" />
                    <span className="w-3 h-3 rounded-full bg-amber-400 inline-block" />
                    <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block" />
                  </div>
                  <div className="flex-1 max-w-md mx-auto px-3 py-1 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-center text-xs text-gray-500 font-mono truncate flex items-center justify-center gap-1.5">
                    <Lock size={11} className="text-emerald-500" />
                    <span>
                      travneeds.com/quotes/{document.reference}?locale={language}
                    </span>
                  </div>
                </div>

                {/* Rendered Document */}
                <DataState {...presentation} retry={presentation.reload} />
                {presentation.data && !presentation.error && (
                  <div className="p-2 sm:p-4 bg-slate-50/50 dark:bg-gray-950">
                    <QuotationFrame
                      html={presentation.data.html}
                      title={text('Quotation presentation', 'عرض الكوتيشن')}
                      printFrame={printFrame}
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Share Links & Tracking */}
          {activeTab === 'shares' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Generator Card */}
              <div className="space-y-6 lg:col-span-5">
                <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-gray-900">
                  <CardHeader>
                    <CardTitle className="text-base font-bold flex items-center gap-2">
                      <Share2 className="text-blue-600 h-5 w-5" />
                      <span>
                        {text('Generate Protected Customer Link', 'إنشاء رابط مشاركة محمي')}
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-xs text-gray-500 leading-relaxed">
                      {text(
                        'Generates an encrypted, time-limited public link for the customer. The customer can review proposal details, itinerary, pricing and terms.',
                        'يقوم النظام بتوليد رابط مشفر ومحدد الصلاحية زمنياً للعميل ليتمكن من الاطلاع على تفاصيل البرنامج والتسعير.',
                      )}
                    </p>

                    <div className="space-y-2">
                      <label
                        htmlFor="share-expiry"
                        className="text-xs font-bold text-gray-700 dark:text-gray-300"
                      >
                        {text('Link Expiration (UTC)', 'تاريخ ووقت انتهاء الصلاحية (UTC)')}
                      </label>
                      <Input
                        id="share-expiry"
                        type="datetime-local"
                        value={expiry}
                        onChange={(event) => setExpiry(event.target.value)}
                        className="rounded-xl text-sm"
                      />
                    </div>

                    <Button
                      disabled={busy || !canShare}
                      loading={busy}
                      onClick={() => void share()}
                      className="w-full font-bold flex items-center justify-center gap-2"
                    >
                      <Plus size={16} />
                      <span>{text('Create Protected Share Link', 'إنشاء الرابط المحمي')}</span>
                    </Button>

                    {url && (
                      <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 space-y-3">
                        <div className="text-xs font-bold text-blue-900 dark:text-blue-200">
                          {text('Generated Secure Link', 'الرابط المحمي المُنشأ')}
                        </div>
                        <Input
                          id="quotation-share-url"
                          readOnly
                          value={url}
                          dir="ltr"
                          className="font-mono text-xs bg-white dark:bg-gray-900"
                        />
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            onClick={() => copyToClipboard(url)}
                            className="flex-1 font-bold flex items-center justify-center gap-1.5 text-xs bg-white dark:bg-gray-800"
                          >
                            {copiedLink ? (
                              <CheckCheck size={14} className="text-emerald-500" />
                            ) : (
                              <Copy size={14} />
                            )}
                            <span>
                              {copiedLink
                                ? text('Copied!', 'تم النسخ!')
                                : text('Copy Link', 'نسخ الرابط')}
                            </span>
                          </Button>
                        </div>

                        {document && (
                          <div className="pt-2 border-t border-blue-100 dark:border-blue-900">
                            <SendQuotationEmail
                              key={url}
                              quotationId={document.id}
                              link={url}
                              recipient={document.customer?.email ?? null}
                              locale={language}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Shares Table */}
              <div className="space-y-6 lg:col-span-7">
                <Card className="rounded-3xl border-0 shadow-sm bg-white dark:bg-gray-900">
                  <CardHeader>
                    <CardTitle className="text-base font-bold flex items-center justify-between">
                      <span>{text('Active & Historical Share Links', 'سجل روابط المشاركة')}</span>
                      <span className="text-xs font-medium text-gray-400">
                        {shares.data?.shares?.length || 0} {text('links', 'روابط')}
                      </span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <DataState {...shares} retry={shares.reload} />

                    {shares.data?.shares && shares.data.shares.length === 0 && (
                      <div className="p-8 text-center text-sm text-gray-400">
                        {text(
                          'No share links created yet for this quotation.',
                          'لم يتم إنشاء أي روابط مشاركة بعد لهذا العرض.',
                        )}
                      </div>
                    )}

                    {shares.data?.shares && shares.data.shares.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left rtl:text-right">
                          <thead className="bg-gray-50 dark:bg-gray-800 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                            <tr>
                              <th className="px-4 py-3">{text('Share Link', 'رابط المشاركة')}</th>
                              <th className="px-4 py-3">{text('Created On', 'تاريخ الإنشاء')}</th>
                              <th className="px-4 py-3">{text('Expires At (UTC)', 'الانتهاء')}</th>
                              <th className="px-4 py-3">{text('Status', 'الحالة')}</th>
                              <th className="px-4 py-3 text-end">{text('Actions', 'الإجراءات')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                            {shares.data.shares.map((item) => (
                              <tr
                                key={item.id}
                                className="hover:bg-slate-50/50 dark:hover:bg-gray-800/40"
                              >
                                <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">
                                  #{item.id.slice(0, 8)}
                                </td>
                                <td className="px-4 py-3 text-gray-500 font-mono">
                                  {item.createdAt.slice(0, 10)}
                                </td>
                                <td className="px-4 py-3 text-gray-600 dark:text-gray-300 font-mono">
                                  {item.expiresAt.replace('T', ' ').slice(0, 16)}
                                </td>
                                <td className="px-4 py-3">
                                  {item.revokedAt ? (
                                    <StatusBadge variant="rose">
                                      {text('Revoked', 'ملغى')}
                                    </StatusBadge>
                                  ) : new Date(item.expiresAt).getTime() < currentTime ? (
                                    <StatusBadge variant="gray">
                                      {text('Expired', 'منتهي')}
                                    </StatusBadge>
                                  ) : (
                                    <StatusBadge variant="emerald">
                                      {text('Active', 'ساري')}
                                    </StatusBadge>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-end">
                                  {!item.revokedAt &&
                                    new Date(item.expiresAt).getTime() > currentTime && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={busy}
                                        onClick={() => requestRevoke(item.id)}
                                        className="text-rose-600 hover:bg-rose-50 border-rose-200 text-xs py-1 px-2.5 rounded-lg"
                                      >
                                        {text('Revoke', 'إلغاء')}
                                      </Button>
                                    )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </>
      )}

      {/* Confirmation Modal */}
      {confirmation && (
        <ConfirmationModal
          isOpen={confirmation.isOpen}
          title={confirmation.title}
          message={confirmation.message}
          variant={confirmation.variant}
          isLoading={busy}
          onClose={() => setConfirmation(null)}
          onConfirm={confirmation.onConfirm}
        />
      )}
    </div>
  );
}
