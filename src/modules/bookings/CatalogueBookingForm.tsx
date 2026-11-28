import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Coins, FileText, Package, Users } from 'lucide-react';
import {
  catalogueKinds,
  catalogueTourKinds,
  type CatalogueKind,
} from '../../../shared/catalogue/catalogue-kinds';
import { catalogueName, catalogueNames } from '../../../shared/catalogue/catalogue.contracts';
import {
  bookingNights,
  bookingRoomFits,
  bookingUnitRate,
  catalogueBookingTotals,
  type CatalogueBookingOptions,
  type CatalogueBookingPricing,
  type BookingPriceBasis,
} from '../../../shared/bookings/catalogue-booking';
import type {
  Booking,
  CreateCatalogueBookingInput,
} from '../../../shared/bookings/booking.contracts';
import { formatFinanceMoney } from '../../../shared/finance/money';
import { Button } from '../../components/ui/Button';
import { Card, CardContent } from '../../components/ui/Card';
import { DataState } from '../../components/ui/DataState';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useToastContext } from '../../hooks/useToastContext';
import { useApiResource } from '../../lib/http/useApiResource';
import { apiRequest, ApiError } from '../../lib/http/api';
import { useAuth } from '../auth/useAuth';
import { useQuotationText } from '../quotations/quotation.labels';

interface CustomerOption {
  id: string;
  fullName: string;
  referenceCode: string;
  archivedAt?: string | null;
  status?: string;
  phone?: string | null;
  email?: string | null;
}
type Entry = CatalogueBookingOptions['entries'][number];
type AddOn = Omit<CatalogueBookingPricing['addOns'][number], 'version'>;

export function CatalogueBookingForm({
  customerId,
  currencyLabel,
  active,
}: {
  customerId: string | null;
  active: boolean;
  currencyLabel: (code: string, isRTL: boolean) => string;
}) {
  const { text, isRTL } = useQuotationText();
  const { user, csrfToken } = useAuth();
  const toast = useToastContext();
  const navigate = useNavigate();
  const options = useApiResource<CatalogueBookingOptions>(
    active ? '/bookings/catalogue/options' : null,
  );
  const { reload: reloadOptions } = options;
  const crmOptions = useApiResource<{ agents: { id: string; fullName: string }[] }>('/crm/options');
  const catCustomers = useApiResource<{ records: CustomerOption[] }>('/crm/customers?pageSize=100');
  const initialCustomer = useApiResource<CustomerOption>(
    customerId && /^[1-9]\d{0,18}$/.test(customerId) ? '/crm/customers/' + customerId : null,
  );
  const [catCustomerId, setCatCustomerId] = useState(customerId ?? '');
  const customers = (catCustomers.data?.records ?? []).filter(
    (customer) => !customer.archivedAt && customer.status !== 'Suspended',
  );
  const customerOptions =
    initialCustomer.data &&
    !initialCustomer.data.archivedAt &&
    initialCustomer.data.status !== 'Suspended' &&
    !customers.some(({ id }) => id === customerId)
      ? [initialCustomer.data, ...customers]
      : customers;
  const selectedCustomer = customerOptions.find(({ id }) => id === catCustomerId);
  const [kind, setKind] = useState<CatalogueKind | ''>('');
  const [entryId, setEntryId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [roomCount, setRoomCount] = useState(1);
  const [mealId, setMealId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [basis, setBasis] = useState<BookingPriceBasis>('service');
  const [unitPrice, setUnitPrice] = useState<string>();
  const [unitCost, setUnitCost] = useState<string | null>();
  const [addOns, setAddOns] = useState<AddOn[]>([]);
  const [catStartDate, setCatStartDate] = useState('');
  const [catEndDate, setCatEndDate] = useState('');
  const [catAdults, setCatAdults] = useState(1);
  const [catChildren, setCatChildren] = useState(0);
  const [catInfants, setCatInfants] = useState(0);
  const [catAgentId, setCatAgentId] = useState('');
  const [currencyOverride, setCatCurrency] = useState('');
  const [catNotes, setCatNotes] = useState('');
  const [catBusy, setCatBusy] = useState(false);
  const [catSubmittingConfirm, setCatSubmittingConfirm] = useState(false);
  const [catError, setCatError] = useState('');
  const requestKey = useRef<string | null>(null);

  useEffect(() => {
    if (!active) return;
    window.addEventListener('focus', reloadOptions);
    return () => window.removeEventListener('focus', reloadOptions);
  }, [active, reloadOptions]);

  const isAdmin = user?.roles.includes('admin') ?? false;
  const effectiveAgentId = catAgentId || user?.id || '';
  const entries = options.data?.entries ?? [];
  const services = entries.filter((entry) => entry.kind === kind);
  const catEntry = services.find((entry) => entry.id === entryId);
  const byId = (id: string | null | undefined) => entries.find((entry) => entry.id === id);
  const name = (entry: Entry) => catalogueName(entry.name, isRTL ? 'ar' : 'en');
  const hotel = catEntry?.kind === 'hotels' ? catEntry : byId(catEntry?.hotelId);
  const rooms = entries.filter((entry) => entry.kind === 'rooms' && entry.hotelId === hotel?.id);
  const room = catEntry?.kind === 'rooms' ? catEntry : rooms.find(({ id }) => id === roomId);
  const primary = room ?? catEntry;
  const linked = (id: string) =>
    options.data?.hotelOptions.some((link) => link.hotelId === hotel?.id && link.optionId === id);
  const meals = entries.filter(
    (entry) => entry.kind === 'meals' && (linked(entry.id) || room?.details.mealId === entry.id),
  );
  const destinations = entries.filter((entry) => entry.kind === 'destinations');
  const fixedDestination =
    catEntry?.kind === 'destinations'
      ? catEntry.id
      : (hotel?.details.destinationId ?? catEntry?.details.destinationId ?? '');
  const supportsDestination = Boolean(
    hotel || fixedDestination || catalogueTourKinds.some((tour) => tour === kind),
  );
  const fixedSupplier = hotel?.details.supplierId ?? catEntry?.details.supplierId ?? '';
  const selectedSupplier = supplierId || fixedSupplier;
  const selectedMeal = mealId || room?.details.mealId;
  const eligibleAddOns = entries.filter(
    (entry) =>
      entry.kind === 'travel-add-ons' &&
      entry.id !== entryId &&
      (linked(entry.id) ||
        !options.data?.hotelOptions.some(({ optionId }) => optionId === entry.id)),
  );
  const availableAddOns = eligibleAddOns.filter(
    (entry) => !addOns.some(({ id }) => id === entry.id),
  );
  const catalogueReferenceUnavailable = Boolean(
    (entryId && !catEntry) ||
    (roomId && !room) ||
    (selectedMeal && !meals.some(({ id }) => id === selectedMeal)) ||
    ((fixedDestination || destinationId) &&
      !destinations.some(({ id }) => id === (fixedDestination || destinationId))) ||
    (selectedSupplier && !options.data?.suppliers.some(({ id }) => id === selectedSupplier)) ||
    addOns.some((item) => !eligibleAddOns.some(({ id }) => id === item.id)),
  );
  const currencyLocked = Boolean(
    !isAdmin &&
    primary?.details.currency &&
    (primary.details.price !== undefined || primary.details.cost !== undefined),
  );
  const currencyDefault =
    primary?.details.currency &&
    (currencyLocked || options.data?.currencies.includes(primary.details.currency))
      ? primary.details.currency
      : (options.data?.defaultCurrency ?? '');
  const catCurrency = currencyLocked ? currencyDefault : currencyOverride || currencyDefault;
  const baseRates = bookingUnitRate(primary?.details ?? {}, catCurrency);
  const price =
    (isAdmin || baseRates.price === undefined ? unitPrice : undefined) ?? baseRates.price ?? '';
  const cost =
    (!isAdmin && baseRates.cost !== undefined) || unitCost === undefined
      ? (baseRates.cost ?? null)
      : unitCost;
  const roomFits =
    !room ||
    bookingRoomFits(
      room.details,
      { adults: catAdults, children: catChildren, infants: catInfants },
      roomCount,
    );
  const effectiveBasis = room ? 'room-night' : basis;
  const nights = bookingNights(catStartDate, catEndDate);
  const quantity = room
    ? nights * roomCount
    : basis === 'traveller'
      ? catAdults + catChildren + catInfants
      : 1;
  const pricedAddOns = addOns.flatMap((item) => {
    const entry = eligibleAddOns.find(({ id }) => id === item.id);
    if (!entry) return [];
    const rates = bookingUnitRate(entry.details, catCurrency);
    const price =
      (isAdmin || rates.price === undefined ? item.unitPrice : undefined) ?? rates.price ?? '';
    const cost =
      (isAdmin || rates.cost === undefined) && item.unitCost !== undefined
        ? item.unitCost
        : (rates.cost ?? null);
    return [{ id: entry.id, version: entry.version, quantity: item.quantity, price, cost }];
  });
  const totals = primary
    ? catalogueBookingTotals([{ price, cost, quantity }, ...pricedAddOns])
    : null;
  const addOnCurrencyConflict =
    !isAdmin &&
    pricedAddOns.some((item) => {
      const details = byId(item.id)?.details;
      return details?.price !== undefined && details.currency !== catCurrency;
    });
  const catFormValid = Boolean(
    selectedCustomer &&
    catEntry &&
    effectiveAgentId &&
    totals &&
    options.data?.currencies.includes(catCurrency) &&
    !options.error &&
    !catCustomers.error &&
    !crmOptions.error &&
    !catalogueReferenceUnavailable &&
    roomFits &&
    !addOnCurrencyConflict &&
    Number.isInteger(nights) &&
    nights >= 0 &&
    (!room || (Number.isInteger(roomCount) && roomCount >= 1 && roomCount <= 60 && nights > 0)) &&
    [
      [catAdults, 1],
      [catChildren, 0],
      [catInfants, 0],
    ].every(([count, min]) => Number.isInteger(count) && count >= min && count <= 60) &&
    pricedAddOns.every(({ quantity }) => quantity <= 1000),
  );

  function resetRates() {
    setCatCurrency('');
    setUnitPrice(undefined);
    setUnitCost(undefined);
    setAddOns((items) => items.map(({ id, quantity }) => ({ id, quantity })));
  }
  function resetService(id: string) {
    setEntryId(id);
    setRoomId('');
    setRoomCount(1);
    setMealId('');
    setDestinationId('');
    setSupplierId('');
    setBasis('service');
    setAddOns([]);
    resetRates();
    setCatError('');
  }
  async function submitCatalogue(confirmImmediately: boolean) {
    if (!catFormValid || !csrfToken || catBusy || !catEntry) return;
    setCatBusy(true);
    setCatSubmittingConfirm(confirmImmediately);
    setCatError('');
    requestKey.current ??= crypto.randomUUID();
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
        notes: catNotes,
        confirmImmediately,
        requestKey: requestKey.current,
        pricing: {
          entryVersion: catEntry.version,
          basis: effectiveBasis,
          roomCount: room ? roomCount : 1,
          room:
            room && catEntry.kind === 'hotels' ? { id: room.id, version: room.version } : undefined,
          mealId: mealId || undefined,
          destinationId: !fixedDestination && destinationId ? destinationId : undefined,
          supplierId: supplierId || undefined,
          unitPrice: price,
          unitCost: cost,
          addOns: pricedAddOns.map(({ id, version, quantity, price, cost }) => ({
            id,
            version,
            quantity,
            unitPrice: price,
            unitCost: cost,
          })),
        },
      };
      const booking = await apiRequest<Booking>('/bookings/catalogue', {
        method: 'POST',
        csrfToken,
        body: payload,
      });
      toast.saved();
      navigate(`/bookings/${booking.id}`, { replace: true });
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'CATALOGUE_BOOKING_CHANGED') {
        options.reload();
        setCatError(
          text(
            'Catalogue rates changed. Review the refreshed amounts before retrying.',
            'تغيرت أسعار الكتالوج. راجع المبالغ المحدّثة قبل إعادة المحاولة.',
          ),
        );
      } else if (cause instanceof ApiError && cause.code === 'BOOKING_REQUEST_CONFLICT') {
        setCatError(
          text(
            'This request may already have been saved. Check Bookings before starting another request.',
            'ربما تم حفظ هذا الطلب. راجع الحجوزات قبل بدء طلب آخر.',
          ),
        );
      } else {
        setCatError(
          text(
            'Booking could not be saved. Review the customer, dates, catalogue relationships, and rates, then retry.',
            'تعذّر حفظ الحجز. راجع العميل والتواريخ وعلاقات الكتالوج والأسعار وأعد المحاولة.',
          ),
        );
      }
    } finally {
      setCatBusy(false);
      setCatSubmittingConfirm(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submitCatalogue(false);
      }}
      className="w-full"
    >
      <Card className="rounded-3xl border border-gray-100 dark:border-gray-800">
        <CardContent className="p-6 sm:p-8 space-y-8">
          {/* Section 1: Customer Information */}
          <div className="space-y-4">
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

            <DataState {...catCustomers} retry={catCustomers.reload} />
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
              <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4 rounded-2xl bg-slate-50 dark:bg-gray-800/50 p-4 border border-gray-100 dark:border-gray-800 text-sm">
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
          </div>

          {/* Section 2: Service Information */}
          <div className="space-y-4 border-t border-gray-100 dark:border-gray-800 pt-6">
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

            <DataState {...options} retry={options.reload} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Select
                searchable
                id="booking-service-type"
                label={text('Service Type', 'نوع الخدمة')}
                value={kind}
                onChange={(event) => {
                  setKind(event.target.value as CatalogueKind | '');
                  resetService('');
                }}
                disabled={options.loading || options.error}
                required
              >
                <option value="">{text('Select service type', 'اختر نوع الخدمة')}</option>
                {catalogueKinds.map((value) => (
                  <option key={value} value={value}>
                    {value === 'multi-day-categories'
                      ? text('Multi-Day Tours', 'الرحلات متعددة الأيام')
                      : text(...catalogueNames[value])}
                  </option>
                ))}
              </Select>
              <Select
                searchable
                id="booking-service-select"
                label={text('Catalogue Service', 'خدمة الكتالوج')}
                value={catEntry?.id ?? ''}
                disabled={!kind || options.loading || options.error}
                onChange={(event) => resetService(event.target.value)}
                required
              >
                <option value="">{text('Select service', 'اختر الخدمة')}</option>
                {services.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {name(entry)}
                  </option>
                ))}
              </Select>
              {hotel && catEntry?.kind === 'rooms' && (
                <Select
                  id="booking-hotel"
                  label={text('Hotel', 'الفندق')}
                  value={hotel.id}
                  disabled
                >
                  <option value={hotel.id}>{name(hotel)}</option>
                </Select>
              )}
              {catEntry?.kind === 'hotels' && (
                <Select
                  searchable
                  id="booking-room"
                  label={text('Room', 'الغرفة')}
                  value={roomId}
                  onChange={(event) => {
                    setRoomId(event.target.value);
                    setMealId('');
                    resetRates();
                  }}
                >
                  <option value="">{text('No room selected', 'بدون غرفة محددة')}</option>
                  {rooms.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {name(entry)}
                    </option>
                  ))}
                </Select>
              )}
              {room && (
                <Input
                  type="number"
                  id="booking-room-count"
                  label={text('Rooms booked', 'عدد الغرف المحجوزة')}
                  min={1}
                  max={60}
                  value={roomCount}
                  onChange={(event) => setRoomCount(event.target.valueAsNumber || 0)}
                  required
                />
              )}
              {hotel && meals.length > 0 && (
                <Select
                  searchable
                  id="booking-meal"
                  label={text('Meal plan', 'نظام الوجبات')}
                  value={mealId || room?.details.mealId || ''}
                  onChange={(event) => setMealId(event.target.value)}
                >
                  <option value="">
                    {room?.details.mealId
                      ? text('Room meal plan', 'نظام وجبات الغرفة')
                      : text('No meal plan', 'بدون وجبات')}
                  </option>
                  {meals.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {name(entry)}
                    </option>
                  ))}
                </Select>
              )}
              {supportsDestination && (
                <Select
                  searchable
                  id="booking-destination"
                  label={text('Destination', 'الوجهة')}
                  value={fixedDestination || destinationId}
                  disabled={Boolean(fixedDestination)}
                  onChange={(event) => setDestinationId(event.target.value)}
                >
                  <option value="">{text('No destination selected', 'بدون وجهة محددة')}</option>
                  {destinations.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {name(entry)}
                    </option>
                  ))}
                </Select>
              )}
              {catEntry && (
                <Select
                  searchable
                  id="booking-supplier"
                  label={text('Supplier', 'المورد')}
                  value={supplierId || fixedSupplier}
                  disabled={Boolean(fixedSupplier && !isAdmin)}
                  onChange={(event) => setSupplierId(event.target.value)}
                >
                  <option value="">
                    {fixedSupplier
                      ? text('Catalogue supplier', 'مورد الكتالوج')
                      : text('No supplier selected', 'بدون مورد محدد')}
                  </option>
                  {(options.data?.suppliers ?? []).map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </Select>
              )}
            </div>
            {kind && options.data && !options.error && services.length === 0 && (
              <p role="status" className="text-sm text-slate-500 dark:text-slate-400">
                {text('No active services for this type.', 'لا توجد خدمات نشطة من هذا النوع.')}
              </p>
            )}
            {room && nights === 0 && (
              <p role="alert" className="text-sm text-rose-600">
                {text(
                  'A room booking needs at least one night.',
                  'يتطلب حجز الغرفة ليلة واحدة على الأقل.',
                )}
              </p>
            )}
            {catCurrency && !options.data?.currencies.includes(catCurrency) && (
              <p role="alert" className="text-sm text-rose-600">
                {text(
                  'This currency is disabled in Settings. Select another enabled currency or ask an administrator to reprice the service.',
                  'هذه العملة غير مفعّلة في الإعدادات. اختر عملة مفعّلة أو اطلب من المسؤول إعادة تسعير الخدمة.',
                )}
              </p>
            )}
            {!roomFits && (
              <p role="alert" className="text-sm text-rose-600">
                {text(
                  'Traveller counts exceed the configured room capacity.',
                  'عدد المسافرين يتجاوز سعة الغرف المحددة.',
                )}
              </p>
            )}
            {catalogueReferenceUnavailable && (
              <p role="alert" className="text-sm text-rose-600">
                {text(
                  'A catalogue relationship is unavailable. Refresh the catalogue or choose another service.',
                  'أحد السجلات المرتبطة بالخدمة غير متاح. حدّث الكتالوج أو اختر خدمة أخرى.',
                )}
              </p>
            )}
          </div>

          {/* Section 3: Booking Details */}
          <div className="space-y-6 border-t border-gray-100 dark:border-gray-800 pt-6">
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

            <DataState {...crmOptions} retry={crmOptions.reload} />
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
              <Select
                searchable
                id="cat-currency"
                label={text('Currency', 'العملة')}
                value={catCurrency}
                disabled={!primary || currencyLocked}
                onChange={(e) => {
                  setCatCurrency(e.target.value);
                  setUnitPrice(undefined);
                  setUnitCost(undefined);
                  setAddOns((items) => items.map(({ id, quantity }) => ({ id, quantity })));
                }}
                required
              >
                <option value="">{text('Select currency', 'اختر العملة')}</option>
                {(options.data?.currencies ?? []).map((code) => (
                  <option key={code} value={code}>
                    {currencyLabel(code, isRTL)}
                  </option>
                ))}
              </Select>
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
          </div>

          {/* Section 4: Financial Summary */}
          <div className="space-y-6 border-t border-gray-100 dark:border-gray-800 pt-6">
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

            {primary && (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Select
                    id="booking-price-basis"
                    label={text('Pricing Basis', 'طريقة التسعير')}
                    disabled={Boolean(room)}
                    value={effectiveBasis}
                    onChange={(event) => setBasis(event.target.value as BookingPriceBasis)}
                  >
                    <option value="service">{text('Total service', 'إجمالي الخدمة')}</option>
                    <option value="traveller">{text('Per traveller', 'لكل مسافر')}</option>
                    {room && (
                      <option value="room-night">
                        {text('Per room per night', 'لكل غرفة في الليلة')}
                      </option>
                    )}
                  </Select>
                  <Input
                    id="cat-selling-price"
                    label={text('Selling Price per Unit', 'سعر البيع للوحدة')}
                    inputMode="decimal"
                    value={price}
                    readOnly={!isAdmin && baseRates.price !== undefined}
                    onChange={(event) => setUnitPrice(event.target.value)}
                    required
                  />
                  <div className="space-y-1">
                    <Input
                      id="cat-supplier-cost"
                      label={text('Supplier Cost per Unit', 'تكلفة المورد للوحدة')}
                      inputMode="decimal"
                      value={cost ?? ''}
                      disabled={cost === null}
                      readOnly={!isAdmin && baseRates.cost !== undefined}
                      onChange={(event) => setUnitCost(event.target.value)}
                    />
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <input
                        type="checkbox"
                        id="cat-cost-unknown-toggle"
                        checked={cost === null}
                        disabled={!isAdmin && baseRates.cost !== undefined}
                        onChange={(event) =>
                          setUnitCost(event.target.checked ? null : (baseRates.cost ?? ''))
                        }
                      />
                      {text('Supplier cost unknown', 'تكلفة المورد مجهولة')}
                    </label>
                  </div>
                </div>
                {primary.details.currency && primary.details.currency !== catCurrency && (
                  <p role="status" className="text-sm text-amber-700 dark:text-amber-300">
                    {text(
                      'Catalogue amounts use a different currency. Enter rates in the booking currency.',
                      'مبالغ الكتالوج بعملة مختلفة. أدخل الأسعار بعملة الحجز.',
                    )}
                  </p>
                )}
                <div className="space-y-3">
                  <Select
                    searchable
                    id="booking-add-ons"
                    label={text('Travel Add-ons', 'إضافات السفر')}
                    value=""
                    disabled={!availableAddOns.length || addOns.length >= 30}
                    onChange={(event) => {
                      if (event.target.value)
                        setAddOns([...addOns, { id: event.target.value, quantity: 1 }]);
                    }}
                  >
                    <option value="">{text('Select an add-on', 'اختر إضافة')}</option>
                    {availableAddOns.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {name(entry)}
                      </option>
                    ))}
                  </Select>
                  {addOns.map((item, index) => {
                    const entry = eligibleAddOns.find(({ id }) => id === item.id);
                    const rates = bookingUnitRate(entry?.details ?? {}, catCurrency);
                    const edit = (change: Partial<AddOn>) =>
                      setAddOns(
                        addOns.map((row) => (row.id === item.id ? { ...row, ...change } : row)),
                      );
                    return (
                      <fieldset
                        key={item.id}
                        className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4"
                      >
                        <legend className="text-sm font-semibold" dir="auto">
                          {entry ? name(entry) : text('Unavailable add-on', 'إضافة غير متاحة')}
                        </legend>
                        <Input
                          type="number"
                          id={'booking-add-on-quantity-' + index}
                          label={text('Quantity', 'الكمية')}
                          min={1}
                          max={1000}
                          value={item.quantity}
                          onChange={(event) => edit({ quantity: event.target.valueAsNumber || 0 })}
                          required
                        />
                        <Input
                          id={'booking-add-on-price-' + index}
                          label={text('Unit selling price', 'سعر البيع للوحدة')}
                          inputMode="decimal"
                          value={
                            (!isAdmin && rates.price !== undefined
                              ? rates.price
                              : (item.unitPrice ?? rates.price)) ?? ''
                          }
                          readOnly={!isAdmin && rates.price !== undefined}
                          onChange={(event) => edit({ unitPrice: event.target.value })}
                          required
                        />
                        <Input
                          id={'booking-add-on-cost-' + index}
                          label={text('Unit cost', 'تكلفة الوحدة')}
                          inputMode="decimal"
                          placeholder={text('Unknown', 'مجهولة')}
                          readOnly={!isAdmin && rates.cost !== undefined}
                          value={
                            (!isAdmin && rates.cost !== undefined) || item.unitCost === undefined
                              ? (rates.cost ?? '')
                              : (item.unitCost ?? '')
                          }
                          onChange={(event) => edit({ unitCost: event.target.value || null })}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setAddOns(addOns.filter(({ id }) => id !== item.id))}
                        >
                          {text('Remove add-on', 'إزالة الإضافة')}
                        </Button>
                        {!isAdmin &&
                          entry?.details.currency &&
                          entry.details.currency !== catCurrency &&
                          entry.details.price !== undefined && (
                            <p role="alert" className="text-sm text-rose-600 sm:col-span-2">
                              {text(
                                'This add-on requires an administrator to reprice it in the booking currency.',
                                'يتطلب تسعير هذه الإضافة بعملة الحجز صلاحية المسؤول.',
                              )}
                            </p>
                          )}
                      </fieldset>
                    );
                  })}
                </div>
              </>
            )}
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                [text('Selling Price', 'السعر البيعي'), totals?.total],
                [text('Supplier Cost', 'تكلفة المورد'), totals?.cost],
                [text('Expected Profit', 'الربح المتوقع'), totals?.profit],
                [text('Profit Margin', 'هامش الربح'), totals?.margin],
              ].map(([label, value], index) => (
                <div
                  key={label}
                  className="rounded-2xl border border-gray-100 bg-slate-50 p-4 dark:border-gray-800 dark:bg-gray-800/60"
                >
                  <dt className="mb-1 text-xs font-bold text-gray-500 dark:text-gray-400">
                    {label}
                  </dt>
                  <dd className="break-words text-xl font-extrabold text-gray-900 dark:text-gray-100">
                    <bdi>
                      {value == null
                        ? '—'
                        : index === 3
                          ? value + '%'
                          : formatFinanceMoney(value, catCurrency, isRTL ? 'ar-EG' : 'en-US')}
                    </bdi>
                  </dd>
                </div>
              ))}
            </dl>
            {primary && totals?.cost == null && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {text(
                  'Profit is unavailable until all supplier costs are known.',
                  'يتاح احتساب الربح عند معرفة جميع تكاليف الموردين.',
                )}
              </p>
            )}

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
          </div>

          {/* Section 5: Notes */}
          <div className="space-y-4 border-t border-gray-100 dark:border-gray-800 pt-6">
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
                aria-label={text('Notes', 'الملاحظات')}
                id="cat-notes"
                rows={3}
                maxLength={2000}
                value={catNotes}
                onChange={(e) => setCatNotes(e.target.value)}
                placeholder={text('Optional booking notes...', 'ملاحظات اختيارية للحجز...')}
                className="ui-field-control block w-full rounded-2xl border border-gray-200/80 bg-slate-50 px-4 py-3 text-sm text-gray-900 transition-all duration-200 placeholder-gray-400 hover:border-blue-400/80 hover:bg-white focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-700/80 dark:bg-gray-800 dark:text-white dark:placeholder-gray-500 dark:hover:border-blue-500/60 dark:hover:bg-gray-800/90 dark:focus:border-blue-500 resize-none"
              />
            </div>
          </div>

          {catError && (
            <p role="alert" className="text-rose-600 font-medium text-sm px-1">
              {catError}
            </p>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 dark:border-gray-800 pt-6">
            <Button
              type="submit"
              variant="primary"
              disabled={!catFormValid || catBusy}
              loading={catBusy && !catSubmittingConfirm}
              className="px-6 py-2.5 font-bold shadow-md"
            >
              <CalendarClock size={16} />
              {text('Create as Pending', 'إنشاء كحجز قيد الانتظار')}
            </Button>
            {isAdmin && (
              <Button
                type="button"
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
            <Button
              type="button"
              variant="outline"
              disabled={catBusy}
              onClick={() => navigate('/bookings')}
            >
              {text('Cancel', 'إلغاء')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
