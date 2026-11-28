import { useEffect, useState } from 'react';
import { Briefcase, Search } from 'lucide-react';
import { usePortal } from './usePortal';
import { useLocale } from '../../localization/useLocale';
import { Card, CardContent } from '../../components/ui/Card';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { getBookingStatusVariant } from '../bookings/bookingStatus';
import { Input } from '../../components/ui/Input';
import { Pagination } from '../../components/ui/Pagination';
import { usePagination } from '../../hooks/usePagination';
import type { PortalBookingRecord } from '../../../shared/portal/portal.contracts';

export function PortalBookingsPage() {
  const { portalFetch } = usePortal();
  const { isRTL } = useLocale();
  const [bookings, setBookings] = useState<PortalBookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    portalFetch<PortalBookingRecord[]>('/bookings')
      .then((data) => setBookings(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [portalFetch]);

  const filtered = bookings.filter((b) => {
    const term = search.toLowerCase();
    return (
      b.bookingReference.toLowerCase().includes(term) ||
      b.quotationReference.toLowerCase().includes(term) ||
      b.title.toLowerCase().includes(term)
    );
  });

  const pagination = usePagination(filtered, 6);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {isRTL ? 'الحجوزات المؤكدة والرحلات' : 'Confirmed Bookings & Trips'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isRTL
              ? 'سجل الحجوزات المؤكدة والرحلات المعتمدة لشركتك.'
              : 'Record of confirmed travel packages and journeys booked with Travneeds.'}
          </p>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs">
        <CardContent className="p-4 sm:p-5">
          <div className="relative">
            <Search className="absolute top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 start-4" />
            <Input
              aria-label={isRTL ? 'بحث في الحجوزات' : 'Search bookings'}
              placeholder={
                isRTL ? 'ابحث برقم الحجز أو عنوان الرحلة…' : 'Search by reference or title…'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 bg-slate-50 dark:bg-slate-950 border-0 rounded-2xl font-medium ps-11"
            />
          </div>
        </CardContent>
      </Card>

      {/* Bookings Grid Cards */}
      {loading ? (
        <div className="text-center py-16 text-slate-400">
          {isRTL ? 'جاري تحميل الحجوزات…' : 'Loading bookings…'}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 p-12 text-center text-slate-400">
          <Briefcase size={36} className="mx-auto mb-3 opacity-40" />
          <p className="font-semibold text-sm">
            {isRTL ? 'لا توجد حجوزات مؤكدة حالياً.' : 'No confirmed bookings at this time.'}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {pagination.pagedItems.map((b) => (
            <Card
              key={b.id}
              className="rounded-3xl border border-slate-200/70 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-800 transition-all shadow-xs p-6"
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-extrabold text-indigo-600 dark:text-indigo-400 text-sm">
                      {b.bookingReference}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">
                      ({b.quotationReference})
                    </span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white line-clamp-1">
                    {b.title}
                  </h3>
                </div>
                <StatusBadge variant={getBookingStatusVariant(b.status)}>{b.status}</StatusBadge>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
                <div>
                  <span className="text-slate-400 block mb-1">
                    {isRTL ? 'القيمة الإجمالية' : 'Commercial Value'}
                  </span>
                  <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                    {b.total ? `${b.total} ${b.currency}` : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-1">
                    {isRTL ? 'تاريخ الحجز' : 'Booking Date'}
                  </span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {b.createdAt ? new Date(b.createdAt).toLocaleDateString() : '—'}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      {filtered.length > 0 && (
        <Pagination
          page={pagination.page}
          pageSize={pagination.pageSize}
          total={pagination.total}
          onPage={pagination.setPage}
          onPageSize={pagination.setPageSize}
          pageSizeOptions={[6, 12, 24]}
        />
      )}
    </div>
  );
}
