import { useState, useMemo } from 'react';
import { Link, useNavigate, useSearchParams, useParams } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Plus,
  Download,
  XCircle,
  Users,
  Coins,
  Package,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import {
  bookingStatuses,
  bookingTransitions,
  type Booking,
  type BookingDirectory,
  type BookingStatus,
  type CreateCatalogueBookingInput,
} from '../../../shared/bookings/booking.contracts';
import { formatFinanceMoney } from '../../../shared/finance/money';
import type {
  QuotationSummary,
  QuotationDocument,
} from '../../../shared/quotations/quotation.contracts';
import type { CatalogueEntry } from '../../../shared/catalogue/catalogue.contracts';
import { catalogueName, catalogueNames } from '../../../shared/catalogue/catalogue.contracts';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { DataState } from '../../components/ui/DataState';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmationModal } from '../../components/ui/ConfirmationModal';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import {
  TableHeaderCell,
  TableIndexHeader,
  TableIndexCell,
} from '../../components/ui/TableHeaderCell';
import { useTableSort } from '../../hooks/useTableSort';
import { apiRequest, ApiError } from '../../lib/http/api';
import { useApiResource } from '../../lib/http/useApiResource';
import { useAuth } from '../auth/useAuth';
import { useToastContext } from '../../hooks/useToastContext';
import { useCsvExport } from '../../hooks/useCsvExport';
import { useQuotationText } from '../quotations/quotation.labels';

const statusLabels = {
  pending: ['Pending', 'قيد الانتظار'],
  confirmed: ['Confirmed', 'مؤكد'],
  completed: ['Completed', 'مكتمل'],
  cancelled: ['Cancelled', 'ملغى'],
} as const;
const icons = {
  pending: CalendarClock,
  confirmed: CalendarCheck,
  completed: CheckCircle2,
  cancelled: XCircle,
};

const currencyNamesEn = new Intl.DisplayNames(['en'], { type: 'currency' });
const currencyNamesAr = new Intl.DisplayNames(['ar'], { type: 'currency' });

function getCurrencyOptionLabel(code: string, isRTL: boolean) {
  try {
    const name = isRTL ? currencyNamesAr.of(code) : currencyNamesEn.of(code);
    return name && name !== code ? `${code} — ${name}` : code;
  } catch {
    return code;
  }
}

export function BookingsPage() {
  const navigate = useNavigate();
  const { text, isRTL } = useQuotationText();
  const exportCsv = useCsvExport();
  const [parameters] = useSearchParams();
  const customerId = parameters.get('customerId');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const query = new URLSearchParams({ search, page: String(page), pageSize: String(pageSize) });
  if (status) query.set('status', status);
  if (customerId) query.set('customerId', customerId);
  const resource = useApiResource<BookingDirectory>(`/bookings?${query}`);
  const data = resource.error ? null : resource.data;

  async function handleExport() {
    setExporting(true);
    setExportError('');
    try {
      const exportParams = new URLSearchParams({ search, exportAll: 'true' });
      if (status) exportParams.set('status', status);
      if (customerId) exportParams.set('customerId', customerId);

      const res = await apiRequest<BookingDirectory>(`/bookings?${exportParams.toString()}`);
      const rows = [
        [
          isRTL ? 'المرجع' : 'Reference',
          isRTL ? 'العميل' : 'Customer',
          isRTL ? 'العنوان' : 'Title',
          isRTL ? 'تاريخ البدء' : 'Start Date',
          isRTL ? 'تاريخ الانتهاء' : 'End Date',
          isRTL ? 'الحالة' : 'Status',
          isRTL ? 'العملة' : 'Currency',
          isRTL ? 'الإجمالي' : 'Total',
        ],
        ...res.bookings.map((b) => [
          b.reference,
          b.customerName,
          b.title[isRTL ? 'ar' : 'en'] || b.title[isRTL ? 'en' : 'ar'] || '',
          b.startDate,
          b.endDate,
          statusLabels[b.status]?.[isRTL ? 1 : 0] || b.status,
          b.currency,
          b.total,
        ]),
      ];
      exportCsv('bookings.csv', rows);
    } catch {
      setExportError(isRTL ? 'تعذر تصدير الحجوزات' : 'Could not export bookings');
    } finally {
      setExporting(false);
    }
  }

  const availableCurrencies = useMemo(() => {
    const set = new Set<string>();
    if (data?.currencies) {
      for (const c of data.currencies) set.add(c);
    }
    if (data?.totals) {
      for (const t of data.totals) set.add(t.currency);
    }
    if (set.size === 0) set.add('USD');
    return Array.from(set);
  }, [data]);

  const activeCurrency =
    selectedCurrency && availableCurrencies.includes(selectedCurrency)
      ? selectedCurrency
      : data?.totals?.[0]?.currency || availableCurrencies[0] || 'USD';

  const matchingTotal = data?.totals?.find((item) => item.currency === activeCurrency);
  const currentTotalAmount = matchingTotal?.amount ?? '0.00';
  const hasBookingsForCurrency = Boolean(matchingTotal && Number(matchingTotal.amount) > 0);

  const { sortKey, sortDirection, toggleSort, sortedItems } = useTableSort(
    data?.bookings ?? [],
    '',
    'asc',
    {
      title: (item) => item.title[isRTL ? 'ar' : 'en'] || item.title[isRTL ? 'en' : 'ar'] || '',
      total: (item) => Number(item.total) || 0,
    },
  );
  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title={text('Travel Bookings', 'حجوزات السفر')}
        description={text(
          'Follow bookings from quotation to completion.',
          'تابع الحجوزات من الكوتيشن إلى اكتمال الرحلة.',
        )}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              className="bg-white/10 text-white border-transparent hover:bg-white/20"
              disabled={!data || Boolean(resource.error)}
              loading={exporting}
              title={text('Export all matching bookings', 'تصدير كل الحجوزات المطابقة')}
              onClick={handleExport}
            >
              <Download size={16} />
              {text('Export', 'تصدير')}
            </Button>
            <Button
              className="bg-white text-blue-600 hover:bg-gray-50"
              onClick={() =>
                navigate(
                  `/bookings/new${customerId ? `?customerId=${encodeURIComponent(customerId)}` : ''}`,
                )
              }
            >
              <Plus size={16} />
              {text('Create Booking', 'إنشاء حجز')}
            </Button>
          </div>
        }
      />
      {exportError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {exportError}
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {bookingStatuses.map((key) => (
          <StatCard
            key={key}
            label={text(statusLabels[key][0], statusLabels[key][1])}
            value={data?.counts[key] ?? '—'}
            icon={icons[key]}
          />
        ))}
      </div>
      {/* Confirmed and Completed Totals Summary Card */}
      <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
              <Coins size={22} />
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                {text('Confirmed and completed totals', 'إجمالي الحجوزات المؤكدة والمكتملة')}
              </h2>
              <p className="mt-0.5 text-xs text-gray-400 dark:text-gray-500">
                {text(
                  'Gross value from confirmed and completed bookings for the selected currency',
                  'إجمالي قيمة الحجوزات المؤكدة والمكتملة بالعملة المختارة',
                )}
              </p>
            </div>
          </div>

          <div className="w-full sm:w-64">
            <Select
              id="totals-currency-select"
              aria-label={text('Select currency', 'اختر العملة')}
              value={activeCurrency}
              onChange={(event) => setSelectedCurrency(event.target.value)}
            >
              {availableCurrencies.map((code) => (
                <option key={code} value={code}>
                  {getCurrencyOptionLabel(code, isRTL)}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-baseline gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
          <bdi className="text-3xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            {formatFinanceMoney(currentTotalAmount, activeCurrency, isRTL ? 'ar-EG' : 'en-US')}
          </bdi>
          {hasBookingsForCurrency ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {text('Confirmed revenue', 'إيرادات مؤكدة ومكتملة')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-500 dark:bg-gray-800 dark:text-gray-400">
              <span className="h-1.5 w-1.5 rounded-full bg-gray-400" />
              {text('No confirmed bookings in this currency', 'لا توجد حجوزات مؤكدة بهذه العملة')}
            </span>
          )}
        </div>
      </div>
      <div className="grid gap-4 rounded-3xl bg-white p-5 dark:bg-gray-900 sm:grid-cols-[1fr_15rem]">
        <Input
          aria-label={text('Search', 'بحث')}
          placeholder={text(
            'Search booking, quotation or customer',
            'ابحث بالحجز أو الكوتيشن أو العميل',
          )}
          value={search}
          maxLength={120}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <Select
          aria-label={text('Status', 'الحالة')}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">{text('All statuses', 'كل الحالات')}</option>
          {bookingStatuses.map((key) => (
            <option key={key} value={key}>
              {text(statusLabels[key][0], statusLabels[key][1])}
            </option>
          ))}
        </Select>
      </div>
      <div className="table-container">
        <table className="table-premium">
          <thead>
            <tr>
              <TableIndexHeader />
              <TableHeaderCell
                sortable
                active={sortKey === 'reference'}
                direction={sortDirection}
                onSort={() => toggleSort('reference')}
              >
                {text('Booking', 'الحجز')}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'customerName'}
                direction={sortDirection}
                onSort={() => toggleSort('customerName')}
              >
                {text('Customer', 'العميل')}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'quotationReference'}
                direction={sortDirection}
                onSort={() => toggleSort('quotationReference')}
              >
                {text('Quotation', 'الكوتيشن')}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'startDate'}
                direction={sortDirection}
                onSort={() => toggleSort('startDate')}
              >
                {text('Travel date', 'تاريخ السفر')}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'total'}
                direction={sortDirection}
                onSort={() => toggleSort('total')}
              >
                {text('Total', 'الإجمالي')}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'status'}
                direction={sortDirection}
                onSort={() => toggleSort('status')}
              >
                {text('Status', 'الحالة')}
              </TableHeaderCell>
            </tr>
          </thead>
          <tbody>
            {sortedItems.map((booking, index) => (
              <tr key={booking.id}>
                <TableIndexCell index={index} page={data?.page} pageSize={data?.pageSize} />
                <td>
                  <Link className="font-bold text-blue-600" to={`/bookings/${booking.id}`}>
                    <bdi>{booking.reference}</bdi>
                  </Link>
                  <p className="mt-1 text-sm">
                    {booking.title[isRTL ? 'ar' : 'en'] || booking.title[isRTL ? 'en' : 'ar']}
                  </p>
                </td>
                <td>{booking.customerName}</td>
                <td>
                  <bdi>{booking.quotationReference ?? '—'}</bdi>
                </td>
                <td>
                  <bdi>{booking.startDate}</bdi>
                </td>
                <td>
                  <bdi>
                    {formatFinanceMoney(booking.total, booking.currency, isRTL ? 'ar-EG' : 'en-US')}
                  </bdi>
                </td>
                <td>
                  <StatusBadge
                    variant={
                      booking.status === 'cancelled'
                        ? 'rose'
                        : booking.status === 'pending'
                          ? 'blue'
                          : 'emerald'
                    }
                  >
                    {text(statusLabels[booking.status][0], statusLabels[booking.status][1])}
                  </StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <DataState {...resource} empty={!data?.bookings.length} retry={resource.reload} />
      </div>
      {data && (
        <Pagination
          page={page}
          pageSize={data.pageSize}
          total={data.total}
          onPage={(next) => setPage(next)}
          onPageSize={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      )}
    </div>
  );
}

type Candidate = Pick<
  QuotationSummary,
  'id' | 'reference' | 'version' | 'customerName' | 'total' | 'currency' | 'status'
>;

// ── Types for catalogue booking form ───────────────────────────────────────
interface CustomerOption {
  id: string;
  fullName: string;
  referenceCode: string;
  phone?: string | null;
  email?: string | null;
  company?: string | null;
}
interface AgentOption {
  id: string;
  fullName: string;
}
interface CrmOptions {
  agents: AgentOption[];
  baseCurrency: string;
}
interface CustomerList {
  records: CustomerOption[];
}

// ── Tab indicator ──────────────────────────────────────────────────────────
function SourceTab({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
        active
          ? 'bg-blue-600 text-white shadow-md'
          : 'bg-slate-100 text-gray-600 hover:bg-slate-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

export function NewBookingPage() {
  const { text, label, isRTL } = useQuotationText();
  const { csrfToken, user } = useAuth();
  const toast = useToastContext();
  const navigate = useNavigate();
  const [parameters] = useSearchParams();

  // ── Source tab ─────────────────────────────────────────────────────────
  const [source, setSource] = useState<'quotation' | 'catalogue'>('quotation');

  // ── Quotation path state ───────────────────────────────────────────────
  const initialId = parameters.get('quotationId');
  const [selection, setSelection] = useState(initialId ?? '');
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [quotBusy, setQuotBusy] = useState(false);
  const [quotConfirming, setQuotConfirming] = useState(false);
  const [quotError, setQuotError] = useState('');

  const customerId = parameters.get('customerId');
  const candidatesQuery = customerId ? `?customerId=${encodeURIComponent(customerId)}` : '';
  const candidates = useApiResource<{ quotations: Candidate[] }>(
    `/bookings/candidates${candidatesQuery}`,
  );

  const activeId = selection;
  const quoteDoc = useApiResource<QuotationDocument>(
    activeId ? `/quotations/${encodeURIComponent(activeId)}` : null,
  );

  const selectedCandidate = candidates.data?.quotations.find((item) => item.id === activeId);
  const doc = quoteDoc.data;

  const reference = doc?.reference || selectedCandidate?.reference || '';
  const version = doc?.version ?? selectedCandidate?.version ?? 1;
  const customerName = doc?.customer?.fullName || selectedCandidate?.customerName || '';
  const totalAmount = doc?.price?.total || selectedCandidate?.total || '0';
  const currency = doc?.price?.currency || selectedCandidate?.currency || 'USD';
  const qStatus = doc?.status || selectedCandidate?.status || 'ready';
  const canBook = Boolean(activeId) && ['ready', 'sent', 'accepted'].includes(qStatus);

  async function submitQuotation(confirmImmediately: boolean) {
    if (!activeId || !canBook || !csrfToken || quotBusy) return;
    setQuotBusy(true);
    setQuotConfirming(confirmImmediately);
    setQuotError('');
    try {
      const booking = await apiRequest<Booking>('/bookings', {
        method: 'POST',
        csrfToken,
        body: { quotationId: activeId, quotationVersion: version, requestKey, confirmImmediately },
      });
      toast.saved();
      navigate(`/bookings/${booking.id}`, { replace: true });
    } catch (cause) {
      setQuotError(
        cause instanceof ApiError && cause.status === 409
          ? text(
              'This version cannot be booked. Check the quotation status, expiry, and any unpriced extras.',
              'الإصدار ده غير قابل للحجز. راجع الحالة والصلاحية والإضافات اللي سعرها حسب الطلب.',
            )
          : text('Booking could not be saved. Try again.', 'تعذّر حفظ الحجز. حاول مرة تانية.'),
      );
    } finally {
      setQuotBusy(false);
      setQuotConfirming(false);
    }
  }

  // ── Catalogue path state ───────────────────────────────────────────────
  const crmOptions = useApiResource<CrmOptions>('/crm/options');
  const catCustomers = useApiResource<CustomerList>('/crm/customers?pageSize=100&status=Active');
  const [catCustomerId, setCatCustomerId] = useState('');
  const [catEntry, setCatEntry] = useState<CatalogueEntry | null>(null);

  // Catalogue services - fetch travel-add-ons and rooms with pricing
  const catAddons = useApiResource<{ entries: CatalogueEntry[] }>(
    '/catalogue/travel-add-ons?pageSize=100',
  );
  const catRooms = useApiResource<{ entries: CatalogueEntry[] }>('/catalogue/rooms?pageSize=100');

  const allCatEntries = useMemo(() => {
    const addons = catAddons.data?.entries ?? [];
    const rooms = catRooms.data?.entries ?? [];
    return [...addons, ...rooms].filter((e) => e.active);
  }, [catAddons.data, catRooms.data]);

  const selectedCustomer = useMemo(() => {
    return catCustomers.data?.records.find((c) => c.id === catCustomerId) ?? null;
  }, [catCustomers.data, catCustomerId]);

  const [catStartDate, setCatStartDate] = useState('');
  const [catEndDate, setCatEndDate] = useState('');
  const [catAdults, setCatAdults] = useState(1);
  const [catChildren, setCatChildren] = useState(0);
  const [catInfants, setCatInfants] = useState(0);
  const [catAgentId, setCatAgentId] = useState('');
  const [catCurrency, setCatCurrency] = useState('');
  const [catTotalAmount, setCatTotalAmount] = useState('');
  const [catCostUnknown, setCatCostUnknown] = useState(false);
  const [catCostAmount, setCatCostAmount] = useState('');
  const [catNotes, setCatNotes] = useState('');
  const [catBusy, setCatBusy] = useState(false);
  const [catSubmittingConfirm, setCatSubmittingConfirm] = useState(false);
  const [catError, setCatError] = useState('');
  const [catRequestKey] = useState(() => crypto.randomUUID());

  const isAdmin = user?.roles.includes('admin') ?? false;
  const effectiveAgentId = catAgentId || user?.id || '';

  function selectCatEntry(entry: CatalogueEntry | null) {
    setCatEntry(entry);
    if (!entry) {
      setCatCurrency('');
      setCatTotalAmount('');
      setCatCostAmount('');
      setCatCostUnknown(false);
      return;
    }
    setCatCurrency(entry.details.currency ?? '');
    setCatTotalAmount(entry.details.price ?? '');
    if (entry.details.cost) {
      setCatCostAmount(entry.details.cost);
      setCatCostUnknown(false);
    } else {
      setCatCostAmount('');
      setCatCostUnknown(true);
    }
  }

  // Profit preview calculation
  const catProfit = useMemo(() => {
    if (!catTotalAmount) return null;
    if (catCostUnknown || !catCostAmount) return null;
    const total = Number(catTotalAmount);
    const cost = Number(catCostAmount);
    if (isNaN(total) || isNaN(cost)) return null;
    return total - cost;
  }, [catTotalAmount, catCostAmount, catCostUnknown]);

  const catFormValid =
    Boolean(catCustomerId) &&
    Boolean(catEntry) &&
    Boolean(catStartDate) &&
    Boolean(catEndDate) &&
    catAdults >= 1 &&
    Boolean(catCurrency) &&
    Boolean(catTotalAmount) &&
    Boolean(effectiveAgentId) &&
    catStartDate <= catEndDate;

  async function submitCatalogue(confirmImmediately: boolean) {
    if (!catFormValid || !csrfToken || catBusy || !catEntry) return;
    setCatBusy(true);
    setCatSubmittingConfirm(confirmImmediately);
    setCatError('');
    try {
      const payload: CreateCatalogueBookingInput = {
        catalogueEntryId: catEntry.id,
        customerId: catCustomerId,
        startDate: catStartDate,
        endDate: catEndDate,
        adults: catAdults,
        children: catChildren,
        infants: catInfants,
        agentId: effectiveAgentId,
        currency: catCurrency,
        totalAmount: catTotalAmount,
        supplierCostAmount: catCostUnknown ? null : catCostAmount || null,
        notes: catNotes,
        confirmImmediately,
        requestKey: catRequestKey,
      };
      const booking = await apiRequest<Booking>('/bookings/catalogue', {
        method: 'POST',
        csrfToken,
        body: payload,
      });
      toast.saved();
      navigate(`/bookings/${booking.id}`, { replace: true });
    } catch (cause) {
      setCatError(
        cause instanceof ApiError && cause.status === 409
          ? text(
              'Could not create booking. The customer, agent, or catalogue entry may be unavailable.',
              'تعذّر إنشاء الحجز. تأكد من توفر العميل والوكيل والخدمة المختارة.',
            )
          : text('Booking could not be saved. Try again.', 'تعذّر حفظ الحجز. حاول مرة تانية.'),
      );
    } finally {
      setCatBusy(false);
      setCatSubmittingConfirm(false);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        back="/bookings"
        title={text('Create Booking', 'إنشاء حجز')}
        description={text(
          'Create a booking from an eligible quotation or directly from the service catalogue.',
          'أنشئ حجزًا من عرض سعر مؤهل أو مباشرةً من كتالوج الخدمات.',
        )}
      />

      {/* Source selector */}
      <div className="flex flex-wrap items-center gap-3 rounded-3xl bg-white p-4 shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:bg-gray-900 border border-gray-100 dark:border-gray-800">
        <span className="text-sm font-bold text-gray-500 dark:text-gray-400 me-2">
          {text('Booking source:', 'مصدر الحجز:')}
        </span>
        <SourceTab
          active={source === 'quotation'}
          onClick={() => setSource('quotation')}
          icon={<FileText size={15} />}
          label={text('From Quotation', 'من عرض سعر')}
        />
        <SourceTab
          active={source === 'catalogue'}
          onClick={() => setSource('catalogue')}
          icon={<Package size={15} />}
          label={text('From Catalogue', 'من الكتالوج')}
        />
      </div>

      {/* ════════════════ QUOTATION PATH ════════════════ */}
      {source === 'quotation' && (
        <div className="w-full space-y-6">
          {/* Quotation Selection Card */}
          <Card className="rounded-3xl border border-gray-100 dark:border-gray-800">
            <CardContent className="p-6 sm:p-8 space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
                    {text('Select Eligible Quotation', 'اختيار عرض سعر مؤهل')}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {text(
                      'Choose a ready, sent, or accepted quotation to convert into a booking',
                      'اختر عرض سعر بحالة جاهز أو مرسل أو مقبول لتحويله لحجز',
                    )}
                  </p>
                </div>
              </div>

              <div>
                {candidates.loading ? (
                  <Select
                    disabled
                    id="booking-quotation-select"
                    label={text('Eligible Quotation', 'عرض السعر المؤهل')}
                    value=""
                  >
                    <option value="">
                      {text('Loading eligible quotations…', 'جاري تحميل عروض الأسعار المؤهلة…')}
                    </option>
                  </Select>
                ) : !candidates.data?.quotations || candidates.data.quotations.length === 0 ? (
                  <Select
                    disabled
                    id="booking-quotation-select"
                    label={text('Eligible Quotation', 'عرض السعر المؤهل')}
                    value=""
                  >
                    <option value="">
                      {text(
                        'No eligible quotations available',
                        'لا توجد عروض أسعار مؤهلة للحجز حالياً',
                      )}
                    </option>
                  </Select>
                ) : (
                  <Select
                    searchable
                    id="booking-quotation-select"
                    label={text('Eligible Quotation', 'عرض السعر المؤهل')}
                    value={selection}
                    disabled={quotBusy}
                    onChange={(event) => {
                      setSelection(event.target.value);
                      setRequestKey(crypto.randomUUID());
                    }}
                  >
                    <option value="">
                      {text('— Select an eligible quotation —', '— اختر عرض سعر مؤهل —')}
                    </option>
                    {candidates.data.quotations.map((quote) => (
                      <option key={quote.id} value={quote.id}>
                        {quote.reference} · {quote.customerName} ·{' '}
                        {formatFinanceMoney(quote.total, quote.currency, isRTL ? 'ar-EG' : 'en-US')}{' '}
                        [{label(quote.status)}]
                      </option>
                    ))}
                  </Select>
                )}
              </div>

              {!candidates.loading &&
                (!candidates.data?.quotations || candidates.data.quotations.length === 0) && (
                  <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 p-4 border border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-200 text-sm">
                    <p className="font-semibold mb-1">
                      {text(
                        'No eligible quotations available for booking',
                        'لا توجد عروض أسعار مؤهلة للحجز حالياً',
                      )}
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-300 mb-3">
                      {text(
                        'Quotations must be priced, have future validity, and be in Ready, Sent, or Accepted status to be booked.',
                        'يشترط أن يكون عرض السعر مسعّراً وله تاريخ صلاحية سارٍ وبحالة جاهز (Ready) أو مرسل (Sent) أو مقبول (Accepted).',
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-4">
                      <Link
                        to="/quotations"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-100 underline hover:no-underline"
                      >
                        {text('View all quotations', 'عرض كل عروض الأسعار')}
                      </Link>
                      <Link
                        to="/quotations/new"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 underline hover:no-underline"
                      >
                        + {text('Create New Quotation', 'إنشاء عرض سعر جديد')}
                      </Link>
                    </div>
                  </div>
                )}
            </CardContent>
          </Card>

          {activeId && (
            <div className="space-y-6">
              {/* Section 1: Customer Information */}
              <Card className="rounded-3xl border border-gray-100 dark:border-gray-800">
                <CardContent className="p-6 sm:p-8 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
                        {text('Customer Information', 'معلومات العميل')}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {text(
                          'Primary customer linked to quotation',
                          'بيانات العميل المرتبط بعرض السعر',
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4 rounded-2xl bg-slate-50 dark:bg-gray-800/50 p-4 border border-gray-100 dark:border-gray-800 text-sm">
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Full Name', 'الاسم الكامل')}
                      </span>
                      <span className="font-bold text-gray-900 dark:text-white">
                        {customerName || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Quotation Reference', 'مرجع عرض السعر')}
                      </span>
                      <span className="font-bold text-gray-900 dark:text-white bidi-isolate">
                        {reference}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Status', 'الحالة')}
                      </span>
                      <div>
                        <StatusBadge
                          variant={
                            qStatus === 'accepted' || qStatus === 'ready' ? 'emerald' : 'blue'
                          }
                        >
                          {label(qStatus)}
                        </StatusBadge>
                      </div>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Phone', 'الهاتف')}
                      </span>
                      <span className="text-gray-700 dark:text-gray-300 bidi-isolate">
                        {doc?.customer?.phone || '—'}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Section 2: Service Information */}
              <Card className="rounded-3xl border border-gray-100 dark:border-gray-800">
                <CardContent className="p-6 sm:p-8 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Package className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
                        {text('Service Information', 'معلومات الخدمة')}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {text(
                          'Trip program and travel itinerary details',
                          'تفاصيل الرحلة والبرنامج السياحي',
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4 rounded-2xl bg-slate-50 dark:bg-gray-800/50 p-4 border border-gray-100 dark:border-gray-800 text-sm">
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Trip Title', 'عنوان الرحلة')}
                      </span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {doc?.content?.title?.[isRTL ? 'ar' : 'en'] ||
                          doc?.content?.title?.en ||
                          '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Trip Type', 'نوع الرحلة')}
                      </span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {label(doc?.content?.type || 'standard')}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Destination', 'الوجهة')}
                      </span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {doc?.content?.destination?.[isRTL ? 'ar' : 'en'] ||
                          doc?.content?.destination?.en ||
                          '—'}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Section 3: Booking Details */}
              <Card className="rounded-3xl border border-gray-100 dark:border-gray-800">
                <CardContent className="p-6 sm:p-8 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <CalendarClock className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
                        {text('Booking Details', 'تفاصيل الحجز')}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {text(
                          'Travel dates and traveler counts from quotation',
                          'مواعيد السفر وأعداد المسافرين من عرض السعر',
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4 rounded-2xl bg-slate-50 dark:bg-gray-800/50 p-4 border border-gray-100 dark:border-gray-800 text-sm">
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Travel Dates', 'مواعيد السفر')}
                      </span>
                      <span className="font-bold text-gray-900 dark:text-white bidi-isolate">
                        {doc?.content?.pricing?.startDate || '—'}
                        {doc?.content?.pricing?.endDate ? ` → ${doc.content.pricing.endDate}` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Travelers', 'المسافرون')}
                      </span>
                      <span className="font-bold text-gray-900 dark:text-white">
                        {doc?.content?.pricing?.adults ?? 1} {text('Adults', 'بالغين')}
                        {(doc?.content?.pricing?.children ?? 0) > 0
                          ? ` · ${doc?.content?.pricing?.children} ${text('Children', 'أطفال')}`
                          : ''}
                        {(doc?.content?.pricing?.infants ?? 0) > 0
                          ? ` · ${doc?.content?.pricing?.infants} ${text('Infants', 'رضع')}`
                          : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Currency', 'العملة')}
                      </span>
                      <span className="font-bold text-gray-900 dark:text-white">{currency}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Section 4: Financial Summary */}
              <Card className="rounded-3xl border border-gray-100 dark:border-gray-800">
                <CardContent className="p-6 sm:p-8 space-y-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Coins className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
                        {text('Financial Summary', 'الملخص المالي')}
                      </h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {text(
                          'Quotation commercial value and supplier breakdown',
                          'القيمة التجارية ومستحقات الموردين',
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4">
                    <div className="rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 p-4 border border-blue-100 dark:border-blue-900/40">
                      <div className="text-xs font-bold text-blue-500 uppercase tracking-wider mb-1">
                        {text('Selling Price', 'السعر البيعي')}
                      </div>
                      <div className="text-xl font-extrabold text-blue-700 dark:text-blue-300">
                        <bdi>
                          {formatFinanceMoney(totalAmount, currency, isRTL ? 'ar-EG' : 'en-US')}
                        </bdi>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-slate-50 dark:bg-gray-800/60 p-4 border border-gray-100 dark:border-gray-800">
                      <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                        {text('Supplier Cost', 'تكلفة المورد')}
                      </div>
                      <div className="text-xl font-extrabold text-gray-800 dark:text-gray-200">
                        {doc?.price?.supplierCost ? (
                          <bdi>
                            {formatFinanceMoney(
                              doc.price.supplierCost,
                              currency,
                              isRTL ? 'ar-EG' : 'en-US',
                            )}
                          </bdi>
                        ) : (
                          text('Unknown', 'مجهولة')
                        )}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-slate-50 dark:bg-gray-800/60 p-4 border border-gray-100 dark:border-gray-800">
                      <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                        {text('Expected Profit', 'الربح المتوقع')}
                      </div>
                      <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                        {doc?.price?.supplierCost ? (
                          <bdi>
                            {formatFinanceMoney(
                              String(Number(totalAmount) - Number(doc.price.supplierCost)),
                              currency,
                              isRTL ? 'ar-EG' : 'en-US',
                            )}
                          </bdi>
                        ) : (
                          <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                            {text('Cannot calculate', 'لا يمكن الاحتساب')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 p-4 border border-blue-100 dark:border-blue-900/30 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
                      <p className="font-bold mb-0.5">
                        {text('Automatic Finance Integration', 'ربط مالي تلقائي')}
                      </p>
                      <p>
                        {text(
                          'Creating this booking will automatically project its commercial and supplier figures into Financial Controls and link it to the customer account.',
                          'عند تأكيد إنشاء الحجز، سيتم ترحيل البيانات التجارية وحسابات الموردين تلقائياً إلى إدارة المالية (Financial Controls) وربطها بسجل العميل.',
                        )}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Status Warning if not bookable */}
              {!canBook && (
                <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/30 p-4 border border-rose-200 dark:border-rose-900/40 text-rose-700 dark:text-rose-300 text-sm">
                  {text(
                    'This quotation cannot be booked in its current status. It must be in Ready, Sent, or Accepted status.',
                    'حالة عرض السعر الحالية لا تسمح بالحجز. يجب أن يكون بحالة جاهز أو مرسل أو مقبول.',
                  )}
                </div>
              )}

              {quotError && (
                <p role="alert" className="text-rose-600 font-medium text-sm">
                  {quotError}
                </p>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  variant="primary"
                  disabled={!canBook || quotBusy || quoteDoc.loading || Boolean(quoteDoc.error)}
                  loading={quotBusy && !quotConfirming}
                  onClick={() => void submitQuotation(false)}
                  className="px-6 py-2.5 font-bold shadow-md"
                >
                  <CalendarClock size={16} />
                  {text('Create as Pending', 'إنشاء كحجز قيد الانتظار')}
                </Button>
                {isAdmin && (
                  <Button
                    variant="primary"
                    disabled={!canBook || quotBusy || quoteDoc.loading || Boolean(quoteDoc.error)}
                    loading={quotBusy && quotConfirming}
                    onClick={() => void submitQuotation(true)}
                    className="px-6 py-2.5 font-bold shadow-md bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                  >
                    <CheckCircle2 size={16} />
                    {text('Create & Confirm', 'إنشاء وتأكيد الحجز')}
                  </Button>
                )}
                <Button variant="outline" disabled={quotBusy} onClick={() => navigate('/bookings')}>
                  {text('Cancel', 'إلغاء')}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ════════════════ CATALOGUE PATH ════════════════ */}
      {source === 'catalogue' && (
        <div className="w-full space-y-6">
          {/* Section 1: Customer Information */}
          <Card className="rounded-3xl border border-gray-100 dark:border-gray-800">
            <CardContent className="p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
                    {text('Customer Information', 'معلومات العميل')}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {text(
                      'Select a registered customer for this booking',
                      'اختر عميلاً مسجلاً لهذا الحجز',
                    )}
                  </p>
                </div>
              </div>

              <div>
                <Select
                  searchable
                  id="booking-customer-select"
                  label={text('Customer', 'العميل')}
                  value={catCustomerId}
                  onChange={(e) => setCatCustomerId(e.target.value)}
                  required
                >
                  <option value="">{text('— Select customer —', '— اختر العميل —')}</option>
                  {(catCustomers.data?.records ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.referenceCode} · {c.fullName}
                    </option>
                  ))}
                </Select>
              </div>

              {selectedCustomer && (
                <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4 rounded-2xl bg-slate-50 dark:bg-gray-800/50 p-4 border border-gray-100 dark:border-gray-800 text-sm mt-3">
                  <div>
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                      {text('Reference', 'الرقم المرجعي')}
                    </span>
                    <span className="font-bold text-gray-900 dark:text-white bidi-isolate">
                      {selectedCustomer.referenceCode}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                      {text('Full Name', 'الاسم الكامل')}
                    </span>
                    <span className="font-semibold text-gray-900 dark:text-white">
                      {selectedCustomer.fullName}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                      {text('Phone', 'الهاتف')}
                    </span>
                    <span className="text-gray-700 dark:text-gray-300 bidi-isolate">
                      {selectedCustomer.phone || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                      {text('Email', 'البريد الإلكتروني')}
                    </span>
                    <span className="text-gray-700 dark:text-gray-300 bidi-isolate">
                      {selectedCustomer.email || '—'}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Section 2: Service Information */}
          <Card className="rounded-3xl border border-gray-100 dark:border-gray-800">
            <CardContent className="p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
                    {text('Service Information', 'معلومات الخدمة')}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {text(
                      'Select a service, tour, or room from the catalogue',
                      'اختر خدمة أو جولة أو غرفة من الكتالوج',
                    )}
                  </p>
                </div>
              </div>

              <div>
                <Select
                  searchable
                  id="booking-service-select"
                  label={text('Catalogue Service', 'خدمة الكتالوج')}
                  value={catEntry?.id ?? ''}
                  onChange={(e) => {
                    const found = allCatEntries.find((x) => x.id === e.target.value) ?? null;
                    selectCatEntry(found);
                  }}
                  required
                >
                  <option value="">{text('— Select service —', '— اختر الخدمة —')}</option>
                  {allCatEntries.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      [{catalogueNames[entry.kind]?.[isRTL ? 1 : 0] || entry.kind}]{' '}
                      {catalogueName(entry.name, isRTL ? 'ar' : 'en') || entry.name.en}
                      {entry.details.price
                        ? ` (${entry.details.price} ${entry.details.currency ?? ''})`
                        : text(' — No price', ' — بدون سعر')}
                    </option>
                  ))}
                </Select>
              </div>

              {catEntry && (
                <div className="rounded-2xl bg-slate-50 dark:bg-gray-800/50 p-4 border border-gray-100 dark:border-gray-800 space-y-3 mt-3">
                  <div className="grid sm:grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Category', 'الفئة')}
                      </span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {catalogueNames[catEntry.kind]?.[isRTL ? 1 : 0] || catEntry.kind}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Catalogue Price', 'سعر الكتالوج')}
                      </span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {catEntry.details.price ? (
                          `${catEntry.details.price} ${catEntry.details.currency ?? ''}`
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400">
                            {text('Not set', 'غير محدد')}
                          </span>
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-0.5">
                        {text('Catalogue Cost', 'تكلفة الكتالوج')}
                      </span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {catEntry.details.cost ? (
                          `${catEntry.details.cost} ${catEntry.details.currency ?? ''}`
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400">
                            {text('Unknown', 'مجهولة')}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                  {!catEntry.details.price && (
                    <div className="flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 p-3 text-amber-800 dark:text-amber-300 text-xs">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      {text(
                        'No catalogue price — you must enter the selling price manually.',
                        'لا يوجد سعر في الكتالوج — يجب إدخال السعر البيعي يدويًا.',
                      )}
                    </div>
                  )}
                  {!catEntry.details.cost && (
                    <div className="flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 p-3 text-amber-800 dark:text-amber-300 text-xs">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      {text(
                        'Supplier cost unknown — expected profit cannot be calculated.',
                        'تكلفة المورد مجهولة — لا يمكن احتساب الربح المتوقع.',
                      )}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Section 3: Booking Details */}
          <Card className="rounded-3xl border border-gray-100 dark:border-gray-800">
            <CardContent className="p-6 sm:p-8 space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <CalendarClock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
                    {text('Booking Details', 'تفاصيل الحجز')}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {text(
                      'Travel dates, traveler counts, currency, and agent assignment',
                      'مواعيد السفر وأعداد المسافرين والعملة وتعيين الموظف المسؤول',
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                <Input
                  type="date"
                  id="cat-start-date"
                  label={text('Start Date', 'تاريخ البدء')}
                  value={catStartDate}
                  onChange={(e) => setCatStartDate(e.target.value)}
                  required
                />
                <Input
                  type="date"
                  id="cat-end-date"
                  label={text('End Date', 'تاريخ الانتهاء')}
                  min={catStartDate || undefined}
                  value={catEndDate}
                  onChange={(e) => setCatEndDate(e.target.value)}
                  required
                />
                <Input
                  id="cat-currency"
                  label={text('Currency', 'العملة')}
                  placeholder="USD"
                  value={catCurrency}
                  maxLength={3}
                  onChange={(e) => setCatCurrency(e.target.value.toUpperCase())}
                  required
                />
                <Input
                  type="number"
                  id="cat-adults"
                  min={1}
                  max={60}
                  label={text('Adults', 'البالغين')}
                  value={catAdults}
                  onChange={(e) => setCatAdults(Math.max(1, Number(e.target.value)))}
                  required
                />
                <Input
                  type="number"
                  id="cat-children"
                  min={0}
                  max={60}
                  label={text('Children', 'الأطفال')}
                  value={catChildren}
                  onChange={(e) => setCatChildren(Math.max(0, Number(e.target.value)))}
                />
                <Input
                  type="number"
                  id="cat-infants"
                  min={0}
                  max={60}
                  label={text('Infants', 'الرضع')}
                  value={catInfants}
                  onChange={(e) => setCatInfants(Math.max(0, Number(e.target.value)))}
                />
                <div className="sm:col-span-2 lg:col-span-3">
                  <Select
                    searchable
                    id="cat-agent-select"
                    label={text('Responsible Agent', 'الموظف المسؤول')}
                    value={effectiveAgentId}
                    disabled={!isAdmin}
                    onChange={(e) => setCatAgentId(e.target.value)}
                    required
                  >
                    <option value="">{text('— Select agent —', '— اختر الموظف —')}</option>
                    {(crmOptions.data?.agents ?? []).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.fullName}
                      </option>
                    ))}
                  </Select>
                  {!isAdmin && (
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                      {text('Assigned to your account.', 'مخصص لحسابك.')}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 4: Financial Summary */}
          <Card className="rounded-3xl border border-gray-100 dark:border-gray-800">
            <CardContent className="p-6 sm:p-8 space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
                    {text('Financial Summary', 'الملخص المالي')}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {text(
                      'Commercial pricing, supplier cost, and expected profit breakdown',
                      'القيمة البيعية وتكلفة المورد وتفصيل الأرباح المتوقعة',
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <Input
                  id="cat-selling-price"
                  label={text('Selling Price', 'السعر البيعي')}
                  placeholder="0.00"
                  value={catTotalAmount}
                  onChange={(e) => setCatTotalAmount(e.target.value)}
                  required
                />
                <div className="space-y-1">
                  <Input
                    id="cat-supplier-cost"
                    label={text('Supplier Cost', 'تكلفة المورد')}
                    placeholder="0.00"
                    value={catCostUnknown ? '' : catCostAmount}
                    disabled={catCostUnknown}
                    onChange={(e) => setCatCostAmount(e.target.value)}
                  />
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="cat-cost-unknown-toggle"
                      className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800"
                      checked={catCostUnknown}
                      onChange={(e) => {
                        setCatCostUnknown(e.target.checked);
                        if (e.target.checked) setCatCostAmount('');
                      }}
                    />
                    <label
                      htmlFor="cat-cost-unknown-toggle"
                      className="text-xs font-medium text-gray-600 dark:text-gray-400 cursor-pointer select-none"
                    >
                      {text('Supplier cost unknown', 'تكلفة المورد مجهولة')}
                    </label>
                  </div>
                </div>
              </div>

              {/* Metric Cards */}
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 p-4 border border-blue-100 dark:border-blue-900/40">
                  <div className="text-xs font-bold text-blue-500 uppercase tracking-wider mb-1">
                    {text('Selling Price', 'السعر البيعي')}
                  </div>
                  <div className="text-xl font-extrabold text-blue-700 dark:text-blue-300">
                    <bdi>
                      {catTotalAmount
                        ? formatFinanceMoney(
                            catTotalAmount,
                            catCurrency || 'USD',
                            isRTL ? 'ar-EG' : 'en-US',
                          )
                        : '—'}
                    </bdi>
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-gray-800/60 p-4 border border-gray-100 dark:border-gray-800">
                  <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                    {text('Supplier Cost', 'تكلفة المورد')}
                  </div>
                  <div className="text-xl font-extrabold text-gray-800 dark:text-gray-200">
                    {catCostUnknown ? (
                      <span className="text-amber-600 dark:text-amber-400 text-sm font-bold">
                        {text('Unknown', 'مجهولة')}
                      </span>
                    ) : catCostAmount ? (
                      <bdi>
                        {formatFinanceMoney(
                          catCostAmount,
                          catCurrency || 'USD',
                          isRTL ? 'ar-EG' : 'en-US',
                        )}
                      </bdi>
                    ) : (
                      '—'
                    )}
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-gray-800/60 p-4 border border-gray-100 dark:border-gray-800">
                  <div className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                    {text('Expected Profit', 'الربح المتوقع')}
                  </div>
                  <div
                    className={`text-xl font-extrabold ${
                      catProfit === null
                        ? 'text-amber-600 dark:text-amber-400'
                        : catProfit >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {catProfit === null ? (
                      <span className="text-sm font-bold">
                        {text('Cannot calculate', 'لا يمكن الاحتساب')}
                      </span>
                    ) : (
                      <bdi>
                        {formatFinanceMoney(
                          String(catProfit),
                          catCurrency || 'USD',
                          isRTL ? 'ar-EG' : 'en-US',
                        )}
                      </bdi>
                    )}
                  </div>
                </div>
              </div>

              {/* Automatic Finance Integration Banner */}
              <div className="rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 p-4 border border-blue-100 dark:border-blue-900/30 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
                  <p className="font-bold mb-0.5">
                    {text('Automatic Finance Integration', 'ربط مالي تلقائي')}
                  </p>
                  <p>
                    {text(
                      'Creating this booking will project its commercial figures into Financial Controls. Confirmed bookings are immediately included in financial reports and revenue metrics.',
                      'عند إنشاء الحجز، سيتم ترحيل بياناته المالية تلقائياً إلى إدارة المالية. الحجوزات المؤكدة تُدرج فوراً في التقارير المالية ومؤشرات الإيرادات.',
                    )}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Section 5: Notes */}
          <Card className="rounded-3xl border border-gray-100 dark:border-gray-800">
            <CardContent className="p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-gray-800 text-slate-700 dark:text-gray-300 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
                    {text('Notes', 'الملاحظات')}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {text(
                      'Optional internal notes or travel requirements',
                      'ملاحظات داخلية أو متطلبات خاصة بالرحلة',
                    )}
                  </p>
                </div>
              </div>

              <div className="ui-field space-y-1">
                <textarea
                  id="cat-notes"
                  rows={3}
                  maxLength={2000}
                  value={catNotes}
                  onChange={(e) => setCatNotes(e.target.value)}
                  placeholder={text('Optional booking notes...', 'ملاحظات اختيارية للحجز...')}
                  className="ui-field-control block w-full rounded-2xl border border-gray-200/80 bg-slate-50 px-4 py-3 text-sm text-gray-900 transition-all duration-200 placeholder-gray-400 hover:border-blue-400/80 hover:bg-white focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700/80 dark:bg-gray-800 dark:text-white dark:placeholder-gray-500 dark:hover:border-blue-500/60 dark:hover:bg-gray-800/90 dark:focus:border-blue-500 resize-none"
                />
              </div>
            </CardContent>
          </Card>

          {catError && (
            <p role="alert" className="text-rose-600 font-medium text-sm px-1">
              {catError}
            </p>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="primary"
              disabled={!catFormValid || catBusy}
              loading={catBusy && !catSubmittingConfirm}
              onClick={() => void submitCatalogue(false)}
              className="px-6 py-2.5 font-bold shadow-md"
            >
              <CalendarClock size={16} />
              {text('Create as Pending', 'إنشاء كحجز قيد الانتظار')}
            </Button>
            {isAdmin && (
              <Button
                variant="primary"
                disabled={!catFormValid || catBusy}
                loading={catBusy && catSubmittingConfirm}
                onClick={() => void submitCatalogue(true)}
                className="px-6 py-2.5 font-bold shadow-md bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
              >
                <CheckCircle2 size={16} />
                {text('Create & Confirm', 'إنشاء وتأكيد الحجز')}
              </Button>
            )}
            <Button variant="outline" disabled={catBusy} onClick={() => navigate('/bookings')}>
              {text('Cancel', 'إلغاء')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export { NewBookingPage as CreateBookingPage };
export function BookingDetailsPage() {
  const { id } = useParams();
  const { text, isRTL } = useQuotationText();
  const { csrfToken, user } = useAuth();
  const resource = useApiResource<Booking>(id ? `/bookings/${encodeURIComponent(id)}` : null);
  const booking = resource.error ? null : resource.data;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmStatus, setConfirmStatus] = useState<BookingStatus | null>(null);

  // Cancellation settlement state
  const [cancellationFee, setCancellationFee] = useState('0.00');
  const [refundAmount, setRefundAmount] = useState('0.00');
  const [supplierPenalty, setSupplierPenalty] = useState('0.00');
  const [cancellationReason, setCancellationReason] = useState('');

  async function changeStatus(status: BookingStatus) {
    if (!booking || !csrfToken || busy) return;
    setError('');
    setBusy(true);
    try {
      if (status === 'cancelled') {
        await apiRequest(`/bookings/${booking.id}/cancel-settlement`, {
          method: 'POST',
          csrfToken,
          body: {
            cancellationFee,
            refundAmount,
            supplierPenalty,
            reason: cancellationReason,
            requestKey: crypto.randomUUID(),
          },
        });
      } else {
        await apiRequest(`/bookings/${booking.id}/status`, {
          method: 'PATCH',
          csrfToken,
          body: { status, version: booking.version },
        });
      }
      setConfirmStatus(null);
      resource.reload();
    } catch {
      setError(
        text(
          'Status could not be updated. Refresh and try again.',
          'تعذّر تحديث الحالة. حدّث الصفحة وحاول مرة تانية.',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  const actions = {
    pending: '',
    confirmed: text('Confirm booking', 'تأكيد الحجز'),
    completed: text('Complete booking', 'إكمال الحجز'),
    cancelled: text('Cancel booking', 'إلغاء الحجز'),
  };
  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        back="/bookings"
        title={booking?.reference ?? text('Booking', 'الحجز')}
        description={
          booking ? text(statusLabels[booking.status][0], statusLabels[booking.status][1]) : ''
        }
      />
      <DataState {...resource} retry={resource.reload} />
      {booking && (
        <div className="space-y-6 rounded-3xl bg-white p-6 dark:bg-gray-900">
          <h2 className="text-lg font-bold">
            {booking.title[isRTL ? 'ar' : 'en'] || booking.title[isRTL ? 'en' : 'ar']}
          </h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt>{text('Customer', 'العميل')}</dt>
              <dd>{booking.customerName}</dd>
            </div>
            <div>
              <dt>{text('Quotation', 'الكوتيشن')}</dt>
              <dd>
                {booking.quotationId && booking.quotationReference ? (
                  <Link
                    className="text-blue-600"
                    to={`/quotations/${booking.quotationId}?version=${booking.quotationVersion ?? 1}`}
                  >
                    <bdi>{booking.quotationReference}</bdi>
                  </Link>
                ) : (
                  <span className="text-gray-500 dark:text-gray-400">
                    {text('Direct booking (Catalogue)', 'حجز مباشر (من الكتالوج)')}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>{text('Travel dates', 'تواريخ السفر')}</dt>
              <dd>
                <bdi>{[booking.startDate, booking.endDate].filter(Boolean).join(' – ')}</bdi>
              </dd>
            </div>
            <div>
              <dt>{text('Total', 'الإجمالي')}</dt>
              <dd>
                <bdi>
                  {formatFinanceMoney(booking.total, booking.currency, isRTL ? 'ar-EG' : 'en-US')}
                </bdi>
              </dd>
            </div>
          </dl>

          {booking.status === 'cancelled' && booking.cancellationSettlement && (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900/40 bg-rose-50/50 dark:bg-rose-950/20 p-5 space-y-3">
              <h3 className="font-bold text-rose-800 dark:text-rose-200 text-sm flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                {text('Financial Cancellation Settlement', 'التسوية المالية للإلغاء')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-gray-500 block mb-0.5">
                    {text('Cancellation Fee', 'غرامة الإلغاء المحتجزة')}
                  </span>
                  <span className="font-bold text-gray-900 dark:text-gray-100 bidi-isolate">
                    {formatFinanceMoney(
                      booking.cancellationSettlement.cancellationFee,
                      booking.currency,
                      isRTL ? 'ar-EG' : 'en-US',
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block mb-0.5">
                    {text('Customer Refund', 'المبلغ المسترد للعميل')}
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 bidi-isolate">
                    {formatFinanceMoney(
                      booking.cancellationSettlement.refundAmount,
                      booking.currency,
                      isRTL ? 'ar-EG' : 'en-US',
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500 block mb-0.5">
                    {text('Supplier Penalty', 'غرامة المورد')}
                  </span>
                  <span className="font-bold text-gray-900 dark:text-gray-100 bidi-isolate">
                    {formatFinanceMoney(
                      booking.cancellationSettlement.supplierPenalty,
                      booking.currency,
                      isRTL ? 'ar-EG' : 'en-US',
                    )}
                  </span>
                </div>
              </div>
              {booking.cancellationSettlement.reason && (
                <p className="text-xs text-gray-600 dark:text-gray-400 pt-1 border-t border-rose-100 dark:border-rose-900/30">
                  <span className="font-semibold">{text('Reason:', 'السبب:')}</span>{' '}
                  {booking.cancellationSettlement.reason}
                </p>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="text-rose-600">
              {error}{' '}
              <button type="button" className="underline" onClick={resource.reload}>
                {text('Refresh', 'تحديث')}
              </button>
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {bookingTransitions[booking.status].map((next) => (
              <Button
                key={next}
                variant={next === 'cancelled' ? 'outline' : 'primary'}
                disabled={busy || resource.loading}
                onClick={() => setConfirmStatus(next)}
              >
                {actions[next]}
              </Button>
            ))}
            {user?.roles.includes('admin') && (
              <Link
                className="font-semibold text-blue-600"
                to={`/finance/bookings/${booking.financeId}`}
              >
                {text('Open finance record', 'فتح السجل المالي')}
              </Link>
            )}
          </div>
        </div>
      )}
      {confirmStatus === 'cancelled' && (
        <Modal
          isOpen={true}
          title={text('Cancel Booking & Settle Finances', 'إلغاء الحجز والتسوية المالية')}
          onClose={() => setConfirmStatus(null)}
        >
          <div className="space-y-4">
            <p className="text-sm text-gray-500">
              {text(
                'Specify the financial settlement terms for this cancellation, including any retained cancellation fee, refund to the customer, and supplier penalties.',
                'حدد شروط التسوية المالية لهذا الإلغاء، بما يشمل غرامة الإلغاء المحتجزة، المبلغ المسترد للعميل، وغرامات الموردين.',
              )}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">
                  {text(
                    `Cancellation Fee (${booking?.currency})`,
                    `غرامة الإلغاء (${booking?.currency})`,
                  )}
                </label>
                <Input
                  value={cancellationFee}
                  onChange={(e) => setCancellationFee(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 block mb-1">
                  {text(
                    `Customer Refund (${booking?.currency})`,
                    `المبلغ المسترد للعميل (${booking?.currency})`,
                  )}
                </label>
                <Input
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-500 block mb-1">
                  {text(
                    `Supplier Penalty (${booking?.currency})`,
                    `رسوم/غرامة المورد (${booking?.currency})`,
                  )}
                </label>
                <Input
                  value={supplierPenalty}
                  onChange={(e) => setSupplierPenalty(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-500 block mb-1">
                  {text('Reason / Notes', 'سبب الإلغاء / الملاحظات')}
                </label>
                <Input
                  value={cancellationReason}
                  onChange={(e) => setCancellationReason(e.target.value)}
                  placeholder={text(
                    'e.g. Customer requested cancellation due to schedule change',
                    'مثال: طلب العميل الإلغاء',
                  )}
                />
              </div>
            </div>
            {error && (
              <p role="alert" className="text-sm text-rose-600">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-3 pt-3">
              <Button variant="outline" onClick={() => setConfirmStatus(null)} disabled={busy}>
                {text('Cancel', 'تراجع')}
              </Button>
              <Button
                variant="danger"
                onClick={() => void changeStatus('cancelled')}
                loading={busy}
                disabled={busy}
              >
                {text('Confirm Cancellation', 'تأكيد إلغاء الحجز')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {confirmStatus && confirmStatus !== 'cancelled' && (
        <ConfirmationModal
          isOpen={Boolean(confirmStatus)}
          title={text('Update Booking Status', 'تحديث حالة الحجز')}
          message={text(
            `Are you sure you want to change this booking status to "${actions[confirmStatus]}"?`,
            `هل أنت متأكد من تغيير حالة هذا الحجز إلى "${actions[confirmStatus]}"؟`,
          )}
          variant="info"
          isLoading={busy}
          onClose={() => setConfirmStatus(null)}
          onConfirm={() => void changeStatus(confirmStatus)}
        />
      )}
    </div>
  );
}
