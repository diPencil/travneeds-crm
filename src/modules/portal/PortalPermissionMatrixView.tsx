import { useState, useMemo } from 'react';
import {
  Building2,
  Check,
  X,
  Search,
  RotateCcw,
  Save,
  Loader2,
  ExternalLink,
  ShieldCheck,
  Lock,
  Layers,
  LayoutDashboard,
  FileText,
  Receipt,
  Briefcase,
  FolderOpen,
  UserCheck,
  Compass,
  type LucideIcon,
} from 'lucide-react';
import type {
  PortalPermissionMatrixResponse,
  PortalModuleDefinition,
} from '../../../shared/portal/portal.contracts';
import { useApiResource } from '../../lib/http/useApiResource';
import { apiRequest } from '../../lib/http/api';
import { useLocale } from '../../localization/useLocale';
import { useAuth } from '../auth/useAuth';
import { useToastContext } from '../../hooks/useToastContext';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Pagination } from '../../components/ui/Pagination';
import { usePagination } from '../../hooks/usePagination';
import { cn } from '../../utils/cn';

const ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard,
  FileText,
  Receipt,
  Briefcase,
  FolderOpen,
  UserCheck,
};

export function PortalPermissionMatrixView() {
  const { isRTL } = useLocale();
  const { csrfToken } = useAuth();
  const toast = useToastContext();

  const resource = useApiResource<PortalPermissionMatrixResponse>('/portal/permissions/matrix');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');
  const [edits, setEdits] = useState<Record<string, Record<string, boolean>>>({});
  const [saving, setSaving] = useState(false);
  const [resettingId, setResettingId] = useState<string | null>(null);

  const modules: PortalModuleDefinition[] = resource.data?.modules ?? [];
  const rawCustomers = useMemo(() => resource.data?.customers ?? [], [resource.data?.customers]);

  // Filter customers
  const filteredCustomers = useMemo(() => {
    return rawCustomers.filter((c) => {
      const term = search.toLowerCase();
      const matchSearch =
        c.company.toLowerCase().includes(term) ||
        c.name.toLowerCase().includes(term) ||
        (c.email && c.email.toLowerCase().includes(term));

      if (!matchSearch) return false;
      if (statusFilter === 'active') return c.portalEnabled;
      if (statusFilter === 'disabled') return !c.portalEnabled;
      return true;
    });
  }, [rawCustomers, search, statusFilter]);

  const pagination = usePagination(filteredCustomers, 10);

  const hasUnsavedChanges = Object.keys(edits).length > 0;
  const changedCustomersCount = Object.keys(edits).length;

  const getModulePermission = (customerId: string, moduleId: string): boolean => {
    if (edits[customerId] && edits[customerId][moduleId] !== undefined) {
      return edits[customerId][moduleId];
    }
    const customer = rawCustomers.find((c) => c.customerId === customerId);
    if (customer && customer.permissions[moduleId] !== undefined) {
      return customer.permissions[moduleId];
    }
    const mod = modules.find((m) => m.id === moduleId);
    return mod ? mod.defaultEnabled : true;
  };

  const togglePermission = (customerId: string, moduleId: string) => {
    const current = getModulePermission(customerId, moduleId);
    const next = !current;

    setEdits((prev) => {
      const customerEdits = { ...(prev[customerId] || {}) };
      customerEdits[moduleId] = next;

      // Check if this matches baseline from server
      const customer = rawCustomers.find((c) => c.customerId === customerId);
      const baseline = customer?.permissions[moduleId];

      if (baseline !== undefined && customerEdits[moduleId] === baseline) {
        delete customerEdits[moduleId];
      }

      const newEdits = { ...prev };
      if (Object.keys(customerEdits).length === 0) {
        delete newEdits[customerId];
      } else {
        newEdits[customerId] = customerEdits;
      }
      return newEdits;
    });
  };

  const handleSaveAll = async () => {
    if (!csrfToken || saving || !hasUnsavedChanges) return;
    setSaving(true);
    try {
      for (const [customerId, customerPerms] of Object.entries(edits)) {
        await apiRequest(`/portal/permissions/customer/${customerId}`, {
          method: 'PATCH',
          body: { permissions: customerPerms },
          csrfToken,
        });
      }
      setEdits({});
      toast.success(
        isRTL
          ? 'تم حفظ صلاحيات بوابة الشركات بنجاح'
          : 'Corporate portal permissions saved successfully',
      );
      await resource.reload();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save permissions';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleResetCustomer = async (customerId: string) => {
    if (!csrfToken || resettingId) return;
    setResettingId(customerId);
    try {
      await apiRequest(`/portal/permissions/customer/${customerId}/reset`, {
        method: 'POST',
        csrfToken,
      });
      setEdits((prev) => {
        const copy = { ...prev };
        delete copy[customerId];
        return copy;
      });
      toast.success(
        isRTL ? 'تم استعادة الصلاحيات الافتراضية للشركة' : 'Customer permissions reset to defaults',
      );
      await resource.reload();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reset customer permissions';
      toast.error(msg);
    } finally {
      setResettingId(null);
    }
  };

  const handleDiscardChanges = () => {
    setEdits({});
    toast.info(isRTL ? 'تم إلغاء التعديلات غير المحفوظة' : 'Unsaved changes discarded');
  };

  const activeCount = rawCustomers.filter((c) => c.portalEnabled).length;
  const customOverrideCount = rawCustomers.filter((c) => c.hasCustomOverrides).length;

  return (
    <div className="space-y-6">
      {/* 1. Quick Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-gray-400">
              {isRTL ? 'شركات CRM' : 'Corporate Clients'}
            </span>
            <span className="p-2 rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
              <Building2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-gray-900 dark:text-white">
              {rawCustomers.length}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {isRTL ? 'حساب شركة مسجل' : 'Registered corporate accounts'}
            </span>
          </div>
        </Card>

        <Card className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-gray-400">
              {isRTL ? 'مفعلين على البوابة' : 'Portal Active'}
            </span>
            <span className="p-2 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-gray-900 dark:text-white">{activeCount}</span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {isRTL ? 'لديهم وصول نشط للبوابة' : 'With active login credentials'}
            </span>
          </div>
        </Card>

        <Card className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-gray-400">
              {isRTL ? 'موديولات البوابة' : 'Portal Modules'}
            </span>
            <span className="p-2 rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400">
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-gray-900 dark:text-white">
              {modules.length}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {isRTL ? 'خدمات وميزات معرفة' : 'Extensible system services'}
            </span>
          </div>
        </Card>

        <Card className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider dark:text-gray-400">
              {isRTL ? 'تخصيصات استثنائية' : 'Custom Overrides'}
            </span>
            <span className="p-2 rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400">
              <Lock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-gray-900 dark:text-white">
              {customOverrideCount}
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {isRTL ? 'شركات معدل صلاحياتها' : 'Companies with custom overrides'}
            </span>
          </div>
        </Card>
      </div>

      {/* 2. Main Matrix Card */}
      <Card className="rounded-3xl border border-gray-100 bg-white shadow-xs dark:border-gray-800 dark:bg-gray-900 overflow-hidden">
        <CardContent className="p-6">
          {/* Header Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-gray-100 dark:border-gray-800">
            {/* Legend & Info Note */}
            <div>
              <h2 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <span>
                  {isRTL ? 'مصفوفة صلاحيات بوابة الشركات' : 'Corporate Portal Module Matrix'}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200/60">
                  {isRTL ? 'ديناميكية وتلقائية' : 'Dynamic Auto-Inherit'}
                </span>
              </h2>
              <p className="text-xs text-gray-500 mt-1 max-w-2xl leading-relaxed">
                {isRTL
                  ? 'أي موديول أو ميزة جديدة تضاف للبوابة تصبح مفعلة افتراضياً وفورياً لجميع الشركات دون الحاجة لتعديل يدوي، ما لم يتم استبعادها استثنائياً لشركة محددة أدناه.'
                  : 'Any newly developed portal module is instantly enabled by default for all corporate accounts unless customized per company below.'}
              </p>
            </div>

            {/* Actions: Save / Discard */}
            <div className="flex items-center gap-2">
              {hasUnsavedChanges && (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleDiscardChanges}
                    disabled={saving}
                    className="h-9 px-3 text-xs font-semibold text-gray-500 hover:text-gray-700"
                  >
                    <RotateCcw className="w-3.5 h-3.5 me-1.5" />
                    <span>{isRTL ? 'تراجع' : 'Discard'}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleSaveAll()}
                    disabled={saving}
                    className="h-9 px-4 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-500/20"
                  >
                    {saving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin me-1.5" />
                    ) : (
                      <Save className="w-3.5 h-3.5 me-1.5" />
                    )}
                    <span>
                      {isRTL
                        ? `حفظ التعديلات (${changedCustomersCount})`
                        : `Save Changes (${changedCustomersCount})`}
                    </span>
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 py-4 border-b border-gray-100 dark:border-gray-800">
            <div className="relative min-w-[260px]">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isRTL ? 'ابحث باسم الشركة أو البريد...' : 'Search company or email...'}
                className="w-full h-9 ps-9 pe-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 text-xs font-medium text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800/60 p-1 rounded-xl text-xs font-semibold">
              {[
                { id: 'all', labelEn: 'All Companies', labelAr: 'كل الشركات' },
                { id: 'active', labelEn: 'Portal Active', labelAr: 'مفعلين بالبوابة' },
                { id: 'disabled', labelEn: 'Portal Inactive', labelAr: 'غير مفعلين' },
              ].map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setStatusFilter(filter.id as 'all' | 'active' | 'disabled')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg transition-all cursor-pointer text-xs font-medium',
                    statusFilter === filter.id
                      ? 'bg-white dark:bg-gray-900 text-blue-600 dark:text-blue-400 shadow-2xs font-bold'
                      : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white',
                  )}
                >
                  {isRTL ? filter.labelAr : filter.labelEn}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Matrix Table */}
          <div className="overflow-x-auto -mx-6">
            {resource.loading && !resource.data ? (
              <p role="status" className="p-12 text-center text-gray-500">
                {isRTL ? 'جارٍ التحميل…' : 'Loading…'}
              </p>
            ) : resource.error ? (
              <div role="alert" className="p-12 text-center space-y-3 text-red-600">
                <p>{isRTL ? 'تعذر تحميل البيانات' : 'Could not load data'}</p>
                <Button variant="outline" onClick={() => void resource.reload()}>
                  {isRTL ? 'إعادة المحاولة' : 'Retry'}
                </Button>
              </div>
            ) : filteredCustomers.length === 0 ? (
              <p className="p-12 text-center text-gray-500">
                {isRTL ? 'لا توجد شركات مطابقة' : 'No matching corporate accounts'}
              </p>
            ) : (
              <table className="w-full text-start border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40 text-gray-500 uppercase tracking-wider font-bold">
                    <th className="py-3.5 px-6 text-start min-w-[220px]">
                      {isRTL ? 'الشركة / جهة الاتصال' : 'Company / Contact'}
                    </th>
                    <th className="py-3.5 px-4 text-center min-w-[120px]">
                      {isRTL ? 'حالة البوابة' : 'Portal Access'}
                    </th>
                    {modules.map((mod) => {
                      const Icon = ICON_MAP[mod.icon] || Compass;
                      return (
                        <th key={mod.id} className="py-3.5 px-4 text-center min-w-[140px]">
                          <div className="flex flex-col items-center gap-1">
                            <span className="p-1 rounded-md bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 shadow-2xs">
                              <Icon size={14} />
                            </span>
                            <span className="text-[11px] font-bold">
                              {isRTL ? mod.nameAr : mod.nameEn}
                            </span>
                            {mod.isCore && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-500 font-normal">
                                {isRTL ? 'أساسي' : 'Core'}
                              </span>
                            )}
                          </div>
                        </th>
                      );
                    })}
                    <th className="py-3.5 px-6 text-center min-w-[140px]">
                      {isRTL ? 'إجراءات سريعة' : 'Actions'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {pagination.pagedItems.map((customer) => {
                    const custEdits = edits[customer.customerId];
                    const hasLocalEdit = Boolean(custEdits && Object.keys(custEdits).length > 0);

                    return (
                      <tr
                        key={customer.customerId}
                        className={cn(
                          'hover:bg-gray-50/60 dark:hover:bg-gray-850/40 transition-colors',
                          hasLocalEdit && 'bg-amber-50/20 dark:bg-amber-950/10',
                        )}
                      >
                        {/* Company Info */}
                        <td className="py-3.5 px-6">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold flex items-center justify-center shrink-0 text-xs">
                              {customer.company.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-gray-900 dark:text-white truncate">
                                {customer.company}
                              </div>
                              <div className="text-[11px] text-gray-500 truncate">
                                {customer.name}
                                {customer.email && ` · ${customer.email}`}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Portal Status */}
                        <td className="py-3.5 px-4 text-center">
                          {customer.portalEnabled ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800">
                              <Check size={11} strokeWidth={2.5} />
                              <span>{isRTL ? 'مفعل' : 'Active'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-gray-50 text-gray-500 border border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700">
                              <X size={11} strokeWidth={2.5} />
                              <span>{isRTL ? 'غير مفعل' : 'Inactive'}</span>
                            </span>
                          )}
                        </td>

                        {/* Dynamic Modules Permission Toggles */}
                        {modules.map((mod) => {
                          if (mod.isCore) {
                            return (
                              <td key={mod.id} className="py-3.5 px-4 text-center">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold text-slate-500 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700">
                                  <Lock size={10} />
                                  <span>{isRTL ? 'أساسي' : 'Core'}</span>
                                </span>
                              </td>
                            );
                          }

                          const isGranted = getModulePermission(customer.customerId, mod.id);
                          const isModified = custEdits && custEdits[mod.id] !== undefined;

                          return (
                            <td key={mod.id} className="py-3.5 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => togglePermission(customer.customerId, mod.id)}
                                className={cn(
                                  'inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer active:scale-95 shadow-2xs select-none',
                                  isGranted
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 hover:bg-emerald-100'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800 hover:bg-rose-100',
                                )}
                                title={
                                  isGranted
                                    ? isRTL
                                      ? 'مفعّل لهذا العميل (انقر للتعطيل)'
                                      : 'Enabled (click to disable)'
                                    : isRTL
                                      ? 'معطّل لهذا العميل (انقر للتفعيل)'
                                      : 'Disabled (click to enable)'
                                }
                              >
                                {isGranted ? (
                                  <Check size={12} strokeWidth={3} />
                                ) : (
                                  <X size={12} strokeWidth={2.5} />
                                )}
                                <span>
                                  {isGranted
                                    ? isRTL
                                      ? 'مفعّل'
                                      : 'Enabled'
                                    : isRTL
                                      ? 'معطّل'
                                      : 'Hidden'}
                                </span>
                                {isModified && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse ms-0.5"
                                    title={isRTL ? 'تعديل محلي غير محفوظ' : 'Unsaved change'}
                                  />
                                )}
                              </button>
                            </td>
                          );
                        })}

                        {/* Actions */}
                        <td className="py-3.5 px-6 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {customer.hasCustomOverrides && (
                              <button
                                type="button"
                                onClick={() => void handleResetCustomer(customer.customerId)}
                                disabled={resettingId === customer.customerId}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                                title={isRTL ? 'استعادة الافتراضي' : 'Reset to Defaults'}
                              >
                                <RotateCcw
                                  size={14}
                                  className={cn(
                                    resettingId === customer.customerId &&
                                      'animate-spin text-blue-600',
                                  )}
                                />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                window.open(
                                  `/portal?previewCustomerId=${customer.customerId}`,
                                  '_blank',
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                              title={isRTL ? 'معاينة كشركة في تاب جديدة' : 'Preview as Corporate'}
                            >
                              <ExternalLink size={12} />
                              <span className="hidden xl:inline">
                                {isRTL ? 'معاينة' : 'Preview'}
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            {filteredCustomers.length > 0 && (
              <Pagination
                page={pagination.page}
                pageSize={pagination.pageSize}
                total={pagination.total}
                onPage={pagination.setPage}
                onPageSize={pagination.setPageSize}
                pageSizeOptions={[5, 10, 20, 50]}
                cardFooter
              />
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
