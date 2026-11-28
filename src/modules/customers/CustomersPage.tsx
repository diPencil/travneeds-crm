import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '../../utils/cn';
import {
  Plus,
  Download,
  Building2,
  Users,
  Activity,
  Star,
  TrendingUp,
  Mail,
  Archive,
  User,
} from 'lucide-react';
import {
  customerTypes,
  customerStatuses,
  type CrmDirectory,
} from '../../../shared/crm/crm.contracts';
import { useLocale } from '../../localization/useLocale';
import { useAuth } from '../auth/useAuth';
import { useCrmDirectory } from '../crm/useCrmDirectory';
import { CrmFilters, CrmActions, CrmPagination } from '../crm/CrmListControls';
import { crmLabel } from '../crm/crm.labels';
import { PageHeader } from '../../components/ui/PageHeader';
import { NationalityLabel } from '../../components/ui/NationalityLabel';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DataState } from '../../components/ui/DataState';
import {
  TableHeaderCell,
  TableIndexHeader,
  TableIndexCell,
} from '../../components/ui/TableHeaderCell';
import { useTableSort } from '../../hooks/useTableSort';
import { useCsvExport } from '../../hooks/useCsvExport';
import { apiRequest } from '../../lib/http/api';

export function CustomersPage({
  corporate = false,
  type,
}: {
  corporate?: boolean;
  type?: 'Individual' | 'Corporate' | '';
}) {
  const exportCsv = useCsvExport();
  const { isRTL } = useLocale();
  const { user } = useAuth();
  const navigate = useNavigate();
  const initialType = type ?? (corporate ? 'Corporate' : '');
  const list = useCrmDirectory('customers', false, initialType);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const { sortKey, sortDirection, toggleSort, sortedItems } = useTableSort(
    list.records,
    '',
    'asc',
    {
      bookings: (item) => item.bookingCount ?? 0,
    },
  );
  const value = (key: string) => list.metrics?.[key] ?? '—';
  return (
    <div className="w-full space-y-6 pb-8">
      <PageHeader
        back={initialType ? '/customers' : undefined}
        title={
          initialType === 'Individual'
            ? isRTL
              ? 'حسابات الأفراد'
              : 'Individual Accounts'
            : initialType === 'Corporate'
              ? isRTL
                ? 'حسابات الشركات'
                : 'Corporate Accounts'
              : isRTL
                ? 'دليل العملاء'
                : 'Customer Directory'
        }
        description={
          initialType === 'Individual'
            ? isRTL
              ? 'إدارة العملاء والمسافرين الأفراد'
              : 'Manage individual clients and travelers'
            : initialType === 'Corporate'
              ? isRTL
                ? 'إدارة الشركات وممثلي الحسابات التجارية'
                : 'Manage corporate clients and business accounts'
              : isRTL
                ? 'إدارة علاقات الأفراد والشركات'
                : 'Manage individual and corporate relationships'
        }
        actions={
          <>
            {!initialType && (
              <>
                <Button
                  variant="outline"
                  className={cn(
                    'border-transparent transition-all',
                    list.filters.type === 'Individual'
                      ? 'bg-white text-blue-600 hover:bg-white/90 shadow-xs'
                      : 'bg-white/10 text-white hover:bg-white/20',
                  )}
                  onClick={() => navigate('/customers/individual')}
                >
                  <User className="h-4 w-4" />
                  {isRTL ? 'الأفراد' : 'Individual Accounts'}
                </Button>
                <Button
                  variant="outline"
                  className={cn(
                    'border-transparent transition-all',
                    list.filters.type === 'Corporate'
                      ? 'bg-white text-blue-600 hover:bg-white/90 shadow-xs'
                      : 'bg-white/10 text-white hover:bg-white/20',
                  )}
                  onClick={() => navigate('/customers/corporate')}
                >
                  <Building2 className="h-4 w-4" />
                  {isRTL ? 'الشركات' : 'Corporate Accounts'}
                </Button>
              </>
            )}
            {user?.roles.includes('admin') && (
              <Button
                variant="outline"
                className={cn(
                  'border-transparent transition-all',
                  list.filters.archived === 'true'
                    ? 'bg-white text-blue-600 hover:bg-white/90 shadow-xs'
                    : 'bg-white/10 text-white hover:bg-white/20',
                )}
                onClick={() => {
                  list.filter('archived', list.filters.archived === 'true' ? 'false' : 'true');
                }}
                title={
                  list.filters.archived === 'true'
                    ? isRTL
                      ? 'إخفاء المؤرشفين'
                      : 'Hide archived'
                    : isRTL
                      ? 'عرض المؤرشفين'
                      : 'Show archived'
                }
              >
                <Archive className="h-4 w-4" />
                <span>
                  {list.filters.archived === 'true'
                    ? isRTL
                      ? 'إخفاء المؤرشف'
                      : 'Hide archived'
                    : isRTL
                      ? 'عرض المؤرشف'
                      : 'Show archived'}
                </span>
              </Button>
            )}
            <Button
              variant="outline"
              className="bg-white/10 text-white border-transparent hover:bg-white/20"
              disabled={!list.data || Boolean(list.error)}
              loading={exporting}
              title={isRTL ? 'تصدير كل النتائج المطابقة' : 'Export all matching records'}
              onClick={async () => {
                setExporting(true);
                setExportError('');
                try {
                  const q = new URLSearchParams({
                    ...list.filters,
                    overdue: 'false',
                    exportAll: 'true',
                  }).toString();
                  const res = await apiRequest<CrmDirectory>(`/crm/customers?${q}`);
                  exportCsv('customers.csv', [
                    [
                      isRTL ? 'الاسم' : 'Name',
                      isRTL ? 'البريد الإلكتروني' : 'Email',
                      isRTL ? 'الهاتف' : 'Phone',
                      isRTL ? 'النوع' : 'Type',
                      isRTL ? 'الحالة' : 'Status',
                      isRTL ? 'الجنسية' : 'Nationality',
                      isRTL ? 'عدد الحجوزات' : 'Bookings Count',
                    ],
                    ...res.records.map((item) => [
                      item.fullName,
                      item.email || '',
                      item.phone || '',
                      item.type || '',
                      item.status,
                      item.nationality || '',
                      item.bookingCount ?? 0,
                    ]),
                  ]);
                } catch {
                  setExportError(isRTL ? 'تعذر تصدير البيانات' : 'Could not export customers');
                } finally {
                  setExporting(false);
                }
              }}
            >
              <Download className="h-4 w-4" />
              {isRTL ? 'تصدير' : 'Export'}
            </Button>
            <Button
              className="bg-white text-blue-600 hover:bg-gray-50"
              onClick={() => navigate('/customers/new')}
            >
              <Plus className="h-4 w-4" />
              {isRTL ? 'إضافة عميل' : 'Add Customer'}
            </Button>
          </>
        }
      />
      {exportError && (
        <p role="alert" className="text-red-600 text-sm font-medium">
          {exportError}
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <StatCard
          label={isRTL ? 'إجمالي العملاء' : 'Total Profiles'}
          value={value('total')}
          icon={Users}
          iconColor="text-blue-500"
          iconBg="bg-blue-50 dark:bg-blue-900/20"
        />
        <StatCard
          label={isRTL ? 'العملاء النشطون' : 'Active Clients'}
          value={value('active')}
          icon={Activity}
          iconColor="text-emerald-500"
          iconBg="bg-emerald-50 dark:bg-emerald-900/20"
        />
        <StatCard
          label={isRTL ? 'العملاء المميزون' : 'VIP Clients'}
          value={value('vip')}
          icon={Star}
          iconColor="text-purple-500"
          iconBg="bg-purple-50 dark:bg-purple-900/20"
        />
        <StatCard
          label={isRTL ? 'إجمالي الإنفاق' : 'Life Time Value'}
          value="—"
          icon={TrendingUp}
          iconColor="text-indigo-500"
          iconBg="bg-indigo-50 dark:bg-indigo-900/20"
        />
      </div>
      <CrmFilters search={list.filters.search} onSearch={(text) => list.filter('search', text)}>
        <Select
          aria-label={isRTL ? 'النوع' : 'Type'}
          value={list.filters.type}
          onChange={(event) => list.filter('type', event.target.value)}
          className="w-full md:w-48"
        >
          <option value="">{isRTL ? 'كل الأنواع' : 'All Types'}</option>
          {customerTypes.map((item) => (
            <option key={item} value={item}>
              {crmLabel(item, isRTL)}
            </option>
          ))}
        </Select>
        <Select
          aria-label={isRTL ? 'الحالة' : 'Status'}
          value={list.filters.status}
          onChange={(event) => list.filter('status', event.target.value)}
          className="w-full md:w-48"
        >
          <option value="">{isRTL ? 'كل الحالات' : 'All Status'}</option>
          {customerStatuses.map((item) => (
            <option key={item} value={item}>
              {crmLabel(item, isRTL)}
            </option>
          ))}
        </Select>
        <Button
          disabled
          className="h-12 rounded-2xl bg-blue-50 text-blue-600"
          title={
            isRTL
              ? 'إرسال الحملات يحتاج ربط خدمة بريد'
              : 'Campaign delivery requires an email integration'
          }
        >
          <Mail className="h-4 w-4" />
          {isRTL ? 'حملة بريدية' : 'Campaign'}
        </Button>
      </CrmFilters>
      <Card className="rounded-3xl border-0 shadow-[0_4px_24px_-8px_rgba(0,0,0,0.05)] bg-white dark:bg-gray-900 overflow-hidden mb-8">
        <div className="overflow-x-auto">
          <table className="table-premium w-full text-start border-collapse">
            <thead>
              <tr className="bg-slate-50/50 dark:bg-gray-800/50">
                <TableIndexHeader />
                <TableHeaderCell
                  sortable
                  active={sortKey === 'fullName'}
                  direction={sortDirection}
                  onSort={() => toggleSort('fullName')}
                >
                  {isRTL ? 'اسم العميل' : 'Customer Name'}
                </TableHeaderCell>
                <TableHeaderCell
                  sortable
                  active={sortKey === 'email'}
                  direction={sortDirection}
                  onSort={() => toggleSort('email')}
                >
                  {isRTL ? 'بيانات التواصل' : 'Contact Details'}
                </TableHeaderCell>
                <TableHeaderCell
                  sortable
                  active={sortKey === 'category'}
                  direction={sortDirection}
                  onSort={() => toggleSort('category')}
                >
                  {isRTL ? 'التصنيف' : 'Category'}
                </TableHeaderCell>
                <TableHeaderCell
                  sortable
                  active={sortKey === 'nationality'}
                  direction={sortDirection}
                  onSort={() => toggleSort('nationality')}
                >
                  {isRTL ? 'الجنسية' : 'Nationality'}
                </TableHeaderCell>
                <TableHeaderCell
                  sortable
                  active={sortKey === 'status'}
                  direction={sortDirection}
                  onSort={() => toggleSort('status')}
                >
                  {isRTL ? 'الحالة' : 'Status'}
                </TableHeaderCell>
                <TableHeaderCell
                  sortable
                  active={sortKey === 'bookings'}
                  direction={sortDirection}
                  onSort={() => toggleSort('bookings')}
                >
                  {isRTL ? 'الحجوزات' : 'Bookings'}
                </TableHeaderCell>
                <TableHeaderCell
                  sortable
                  active={sortKey === 'totalSpent'}
                  direction={sortDirection}
                  onSort={() => toggleSort('totalSpent')}
                >
                  {isRTL ? 'إجمالي الإنفاق' : 'Total Spent'}
                </TableHeaderCell>
                <th>{isRTL ? 'الإجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody>
              {!list.error &&
                sortedItems.map((item, index) => (
                  <tr key={item.id}>
                    <TableIndexCell
                      index={index}
                      page={Number(list.filters.page) || 1}
                      pageSize={list.data?.pageSize ?? 10}
                    />
                    <td>
                      <div className="font-bold">{item.fullName}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest bidi-isolate">
                          {item.referenceCode || `TN-CU-${item.id}`}
                        </span>
                        {item.archivedAt && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400">
                            <Archive className="w-2.5 h-2.5" />
                            {isRTL ? 'مؤرشف' : 'Archived'}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="text-xs font-medium bidi-isolate">{item.email || '—'}</div>
                      <div className="text-[10px] text-gray-500 bidi-isolate">
                        {item.phone || '—'}
                      </div>
                    </td>
                    <td>
                      <StatusBadge variant={item.type === 'Corporate' ? 'indigo' : 'blue'}>
                        {crmLabel(item.type, isRTL)}
                      </StatusBadge>
                    </td>
                    <td>
                      <div className="text-xs font-medium">
                        <NationalityLabel value={item.nationality} />
                      </div>
                    </td>
                    <td>
                      <StatusBadge
                        variant={
                          item.status === 'Suspended'
                            ? 'rose'
                            : item.status === 'VIP'
                              ? 'purple'
                              : 'emerald'
                        }
                      >
                        {crmLabel(item.status, isRTL)}
                      </StatusBadge>
                    </td>
                    <td>
                      <Link
                        className="text-xs font-bold text-blue-600 hover:underline"
                        to={`/bookings?customerId=${item.id}`}
                        aria-label={`${isRTL ? 'حجوزات' : 'Bookings for'} ${item.fullName}`}
                      >
                        {item.bookingCount ?? '—'}
                      </Link>
                    </td>
                    <td>
                      <div className="text-xs font-bold text-emerald-600">—</div>
                    </td>
                    <td className="text-end">
                      <CrmActions kind="customers" record={item} reload={list.reload} />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <DataState {...list} empty={!list.records.length} retry={list.reload} />
        {list.data && (
          <CrmPagination
            {...list.data}
            cardFooter
            onPage={(page) => list.filter('page', page)}
            onPageSize={(size) => list.filter('pageSize', String(size))}
          />
        )}
      </Card>
      <p className="text-xs text-gray-500 mt-3">
        {isRTL
          ? 'العدد يشمل الحجوزات المؤكدة والمكتملة المتاحة لحسابك. بيانات الإنفاق تعتمد على المدفوعات المسجلة.'
          : 'Counts include confirmed and completed bookings available to your account. Spending requires recorded payments.'}
      </p>
    </div>
  );
}
