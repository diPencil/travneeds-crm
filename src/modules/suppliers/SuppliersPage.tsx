import { useState } from 'react';
import { Plus, Download, TrendingUp, Star, AlertTriangle, Archive, Building2 } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { supplierStatuses, type CrmDirectory } from '../../../shared/crm/crm.contracts';
import { useLocale } from '../../localization/useLocale';
import { useAuth } from '../auth/useAuth';
import { useCrmDirectory } from '../crm/useCrmDirectory';
import { CrmFilters, CrmActions, CrmPagination } from '../crm/CrmListControls';
import { crmLabel } from '../crm/crm.labels';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { DataState } from '../../components/ui/DataState';
import {
  TableHeaderCell,
  TableIndexHeader,
  TableIndexCell,
} from '../../components/ui/TableHeaderCell';
import { useTableSort } from '../../hooks/useTableSort';
import { useCsvExport } from '../../hooks/useCsvExport';
import { apiRequest } from '../../lib/http/api';
import { cn } from '../../utils/cn';

export function SuppliersPage() {
  const exportCsv = useCsvExport();
  const { isRTL } = useLocale();
  const { user } = useAuth();
  const navigate = useNavigate();
  const list = useCrmDirectory('suppliers');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const { sortKey, sortDirection, toggleSort, sortedItems } = useTableSort(list.records, '', 'asc');
  return (
    <div className="w-full space-y-6 pb-8">
      <PageHeader
        title={isRTL ? 'متابعة الموردين' : 'Supplier Tracker'}
        description={
          isRTL
            ? 'إدارة الموردين وجهات التواصل'
            : 'Manage supplier partnerships and contact details'
        }
        actions={
          <>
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
              title={isRTL ? 'تصدير كل النتائج المطابقة' : 'Export all matching suppliers'}
              onClick={async () => {
                setExporting(true);
                setExportError('');
                try {
                  const q = new URLSearchParams({
                    ...list.filters,
                    exportAll: 'true',
                  }).toString();
                  const res = await apiRequest<CrmDirectory>(`/crm/suppliers?${q}`);
                  exportCsv('suppliers.csv', [
                    [
                      isRTL ? 'الاسم' : 'Name',
                      isRTL ? 'البريد الإلكتروني' : 'Email',
                      isRTL ? 'الهاتف' : 'Phone',
                      isRTL ? 'التصنيف' : 'Category',
                      isRTL ? 'الدولة' : 'Country',
                      isRTL ? 'المدينة' : 'City',
                      isRTL ? 'الحالة' : 'Status',
                    ],
                    ...res.records.map((item) => [
                      item.fullName,
                      item.email || '',
                      item.phone || '',
                      item.category || '',
                      item.country || '',
                      item.city || '',
                      item.status,
                    ]),
                  ]);
                } catch {
                  setExportError(isRTL ? 'تعذر تصدير الموردين' : 'Could not export suppliers');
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
              onClick={() => navigate('/suppliers/new')}
            >
              <Plus className="h-4 w-4" />
              {isRTL ? 'مورد جديد' : 'New Supplier'}
            </Button>
          </>
        }
      />
      {exportError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          {exportError}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 mb-8">
        <StatCard
          label={isRTL ? 'إجمالي الشركاء' : 'Total Partners'}
          value={list.metrics?.total ?? '—'}
          icon={Building2}
          iconColor="text-blue-500"
          iconBg="bg-blue-50 dark:bg-blue-900/20"
        />
        <StatCard
          label={isRTL ? 'الشركاء النشطون' : 'Active Partners'}
          value={list.metrics?.active ?? '—'}
          icon={TrendingUp}
          iconColor="text-emerald-500"
          iconBg="bg-emerald-50 dark:bg-emerald-900/20"
        />
        <StatCard
          label={isRTL ? 'التصنيفات' : 'Categories'}
          value={list.metrics?.categories ?? '—'}
          icon={Star}
          iconColor="text-purple-500"
          iconBg="bg-purple-50 dark:bg-purple-900/20"
        />
        <StatCard
          label={isRTL ? 'تنبيهات العجز المالي' : 'Critical Overdue'}
          value={list.metrics?.criticalOverdue ?? 0}
          icon={AlertTriangle}
          iconColor={list.metrics?.criticalOverdue ? 'text-rose-500' : 'text-gray-400'}
          iconBg={
            list.metrics?.criticalOverdue
              ? 'bg-rose-50 dark:bg-rose-900/20'
              : 'bg-gray-50 dark:bg-gray-800'
          }
        />
      </div>
      <CrmFilters search={list.filters.search} onSearch={(text) => list.filter('search', text)}>
        <Select
          aria-label={isRTL ? 'الحالة' : 'Status'}
          value={list.filters.status}
          onChange={(event) => list.filter('status', event.target.value)}
          className="w-full md:w-48"
        >
          <option value="">{isRTL ? 'كل الحالات' : 'All Status'}</option>
          {supplierStatuses.map((item) => (
            <option key={item} value={item}>
              {crmLabel(item, isRTL)}
            </option>
          ))}
        </Select>
      </CrmFilters>
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-gray-500 mb-4">
        <p>
          {isRTL ? 'إجمالي الموردين: ' : 'Total Suppliers: '}
          {list.metrics?.total ?? '—'} · {isRTL ? 'نشط: ' : 'Active: '}
          {list.metrics?.active ?? '—'}
        </p>
      </div>
      <Card className="rounded-3xl border-0 bg-white dark:bg-gray-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-premium">
            <thead>
              <tr>
                <TableIndexHeader />
                <TableHeaderCell
                  sortable
                  active={sortKey === 'fullName'}
                  direction={sortDirection}
                  onSort={() => toggleSort('fullName')}
                >
                  {isRTL ? 'الشريك' : 'Partner'}
                </TableHeaderCell>
                <TableHeaderCell
                  sortable
                  active={sortKey === 'volume'}
                  direction={sortDirection}
                  onSort={() => toggleSort('volume')}
                >
                  {isRTL ? 'الأرصدة المتاحة' : 'Balances'}
                </TableHeaderCell>
                <TableHeaderCell
                  sortable
                  active={sortKey === 'performance'}
                  direction={sortDirection}
                  onSort={() => toggleSort('performance')}
                >
                  {isRTL ? 'الأداء' : 'Performance'}
                </TableHeaderCell>
                <TableHeaderCell
                  sortable
                  active={sortKey === 'responseRate'}
                  direction={sortDirection}
                  onSort={() => toggleSort('responseRate')}
                >
                  {isRTL ? 'معدل الاستجابة' : 'Response Rate'}
                </TableHeaderCell>
                <TableHeaderCell
                  sortable
                  active={sortKey === 'rating'}
                  direction={sortDirection}
                  onSort={() => toggleSort('rating')}
                >
                  {isRTL ? 'التقييم' : 'Rating'}
                </TableHeaderCell>
                <TableHeaderCell
                  sortable
                  active={sortKey === 'contact'}
                  direction={sortDirection}
                  onSort={() => toggleSort('contact')}
                >
                  {isRTL ? 'التواصل' : 'Contact'}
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
                      <Link
                        to={`/suppliers/${item.id}`}
                        className="font-bold hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                      >
                        {item.fullName}
                      </Link>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest bidi-isolate">
                          {item.referenceCode || `TN-SUP-${item.id}`}
                        </span>
                        <span className="text-xs text-gray-500">
                          {item.category} · {crmLabel(item.status, isRTL)}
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
                      {item.balances && item.balances.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {item.balances.map((b) => {
                            const isNeg = b.available.startsWith('-');
                            return (
                              <span
                                key={b.currency}
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-md bidi-isolate ${
                                  isNeg
                                    ? 'bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300'
                                    : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                {b.currency} {b.available}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-gray-400 text-xs">—</span>
                      )}
                    </td>
                    <td>—</td>
                    <td>—</td>
                    <td>—</td>
                    <td>
                      <div className="text-xs font-medium bidi-isolate">{item.email || '—'}</div>
                      <div className="text-[10px] text-gray-500 bidi-isolate">
                        {item.phone || '—'}
                      </div>
                    </td>
                    <td>
                      <CrmActions kind="suppliers" record={item} reload={list.reload} />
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
      <p className="mt-3 text-xs text-gray-500">
        {isRTL
          ? 'مؤشرات الأداء والطلبات تُحسب بعد ربط العمليات والحجوزات.'
          : 'Performance and request metrics require operations and booking integration.'}
      </p>
    </div>
  );
}
