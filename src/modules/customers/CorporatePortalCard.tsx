import { useEffect, useState } from 'react';
import {
  Building2,
  ExternalLink,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Copy,
  Check,
  X,
  Layers,
  Lock,
  Loader2,
  FileText,
  Receipt,
  Briefcase,
  FolderOpen,
  LayoutDashboard,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import type { PortalAccessInfo } from '../../../shared/portal/portal.contracts';
import { PORTAL_MODULES } from '../../../shared/portal/portal.contracts';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmationModal } from '../../components/ui/ConfirmationModal';
import { apiRequest } from '../../lib/http/api';
import { useAuth } from '../auth/useAuth';
import { useToastContext } from '../../hooks/useToastContext';
import { useLocale } from '../../localization/useLocale';
import { cn } from '../../utils/cn';

const MODULE_ICONS: Record<string, LucideIcon> = {
  overview: LayoutDashboard,
  quotations: FileText,
  invoices: Receipt,
  bookings: Briefcase,
  documents: FolderOpen,
  account: UserCheck,
};

export function CorporatePortalCard({
  customerId,
  customerName,
  customerEmail,
  isArchived,
}: {
  customerId: string | number;
  customerName: string;
  customerEmail?: string | null;
  isArchived?: boolean;
}) {
  const { user, csrfToken } = useAuth();
  const { isRTL } = useLocale();
  const toast = useToastContext();

  const [portalInfo, setPortalInfo] = useState<PortalAccessInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [disableModalOpen, setDisableModalOpen] = useState(false);
  const [permissionsModalOpen, setPermissionsModalOpen] = useState(false);
  const [localPerms, setLocalPerms] = useState<Record<string, boolean>>({});
  const [savingPerms, setSavingPerms] = useState(false);
  const [credentialsModal, setCredentialsModal] = useState<{
    email: string;
    password?: string;
    title: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const isAdmin = user?.roles.includes('admin');

  const reloadInfo = async () => {
    try {
      setLoading(true);
      const data = await apiRequest<PortalAccessInfo>(`/crm/customers/${customerId}/portal`);
      setPortalInfo(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    if (isAdmin) {
      apiRequest<PortalAccessInfo>(`/crm/customers/${customerId}/portal`)
        .then((data) => {
          if (active) setPortalInfo(data);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [customerId, isAdmin]);

  if (!isAdmin) return null;

  const handleEnable = async () => {
    if (!csrfToken || busy) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ password: string; email: string }>(
        `/crm/customers/${customerId}/portal/enable`,
        {
          method: 'POST',
          body: { email: customerEmail || '' },
          csrfToken,
        },
      );
      await reloadInfo();
      setCredentialsModal({
        email: res.email,
        password: res.password,
        title: isRTL ? 'بيانات دخول بوابة الشركات' : 'Corporate Portal Credentials',
      });
      toast.success(isRTL ? 'تم تفعيل بوابة الشركات بنجاح' : 'Corporate portal access enabled');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to enable portal';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async () => {
    if (!csrfToken || busy) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ password: string }>(
        `/crm/customers/${customerId}/portal/reset-password`,
        {
          method: 'POST',
          csrfToken,
        },
      );
      await reloadInfo();
      setCredentialsModal({
        email: portalInfo?.email || customerEmail || '',
        password: res.password,
        title: isRTL ? 'كلمة المرور المؤقتة الجديدة' : 'New Temporary Password',
      });
      toast.success(isRTL ? 'تم إعادة تعيين كلمة المرور' : 'Portal password reset successfully');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reset password';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    if (!csrfToken || busy) return;
    setBusy(true);
    try {
      await apiRequest(`/crm/customers/${customerId}/portal/disable`, {
        method: 'POST',
        csrfToken,
      });
      setDisableModalOpen(false);
      await reloadInfo();
      toast.success(isRTL ? 'تم تعطيل بوابة الشركات بنجاح' : 'Corporate portal access disabled');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to disable portal';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const copyCredentials = () => {
    if (!credentialsModal?.password) return;
    const text = `URL: ${window.location.origin}/portal/login\nEmail: ${credentialsModal.email}\nPassword: ${credentialsModal.password}`;
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLoginAsCorporate = async () => {
    if (!csrfToken || busy) return;
    setBusy(true);
    try {
      await apiRequest<{ success: boolean; redirectUrl: string }>(
        `/crm/customers/${customerId}/portal/login-as`,
        {
          method: 'POST',
          csrfToken,
        },
      );
      window.open('/portal', '_blank');
      toast.success(
        isRTL
          ? 'تم تسجيل الدخول بالنيابة عن العميل بنجاح'
          : 'Successfully logged in as corporate client',
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to login as corporate';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleSavePermissions = async () => {
    if (!csrfToken || savingPerms) return;
    setSavingPerms(true);
    try {
      await apiRequest(`/portal/permissions/customer/${customerId}`, {
        method: 'PATCH',
        body: { permissions: localPerms },
        csrfToken,
      });
      await reloadInfo();
      setPermissionsModalOpen(false);
      toast.success(
        isRTL
          ? 'تم حفظ وتطبيق صلاحيات موديولات البوابة'
          : 'Portal module permissions updated successfully',
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update module permissions';
      toast.error(msg);
    } finally {
      setSavingPerms(false);
    }
  };

  const handleResetPermissions = async () => {
    if (!csrfToken || savingPerms) return;
    setSavingPerms(true);
    try {
      await apiRequest(`/portal/permissions/customer/${customerId}/reset`, {
        method: 'POST',
        csrfToken,
      });
      await reloadInfo();
      setPermissionsModalOpen(false);
      toast.success(
        isRTL ? 'تم استعادة الصلاحيات الافتراضية للبوابة' : 'Portal permissions reset to defaults',
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reset permissions';
      toast.error(msg);
    } finally {
      setSavingPerms(false);
    }
  };

  return (
    <>
      <Card className="flex h-full flex-col rounded-3xl border border-blue-200/60 dark:border-blue-900/40 bg-blue-50/20 dark:bg-blue-950/10 shadow-xs">
        <CardContent className="flex flex-1 flex-col justify-between gap-5 p-5 sm:p-6">
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/60 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-blue-600/10 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400 flex items-center justify-center font-bold shrink-0">
                  <Building2 size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {isRTL ? 'بوابة الشركات (Corporate Portal)' : 'Corporate Client Portal'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isRTL
                      ? 'إدارة حساب ودخول الشركة إلى لوحة متابعة الحجوزات والفواتير'
                      : 'Manage client portal credentials and workspace access'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <StatusBadge variant={portalInfo?.enabled ? 'emerald' : 'gray'}>
                  {loading
                    ? '…'
                    : portalInfo?.enabled
                      ? isRTL
                        ? 'مفعل'
                        : 'Enabled'
                      : isRTL
                        ? 'معطل / غير منشأ'
                        : 'Disabled'}
                </StatusBadge>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl bg-white/75 dark:bg-slate-900/50 p-4 border border-blue-100/80 dark:border-blue-900/30 text-xs">
              <div className="min-w-0">
                <span className="text-slate-400 block mb-1">
                  {isRTL ? 'بريد تسجيل الدخول للبوابة' : 'Portal Login Email'}
                </span>
                <strong className="text-slate-800 dark:text-slate-200 font-mono text-xs break-all">
                  {portalInfo?.email || customerEmail || '—'}
                </strong>
              </div>
              <div className="min-w-0">
                <span className="text-slate-400 block mb-1">
                  {isRTL ? 'آخر تسجيل دخول' : 'Last Portal Sign-in'}
                </span>
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  {portalInfo?.lastLoginAt
                    ? new Date(portalInfo.lastLoginAt).toLocaleString()
                    : isRTL
                      ? 'لم يدخل بعد'
                      : 'Never signed in'}
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-slate-400 block mb-1">
                  {isRTL ? 'حالة التفعيل' : 'Access Status'}
                </span>
                <span className="text-slate-700 dark:text-slate-300 font-medium">
                  {portalInfo?.enabled
                    ? isRTL
                      ? 'الحساب نشط وجاهز للاستخدام'
                      : 'Account active & accessible'
                    : isRTL
                      ? 'غير مفعل'
                      : 'Inactive'}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          {!isArchived && (
            <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800/80">
              {/* Login as Corporate */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleLoginAsCorporate()}
                disabled={busy}
                className="bg-white dark:bg-slate-900 border-blue-300 dark:border-blue-800 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950 font-bold text-xs h-9 rounded-xl gap-1.5"
              >
                <ExternalLink size={14} />
                <span>
                  {isRTL ? 'فتح البوابة كعميل (Login as Corporate)' : 'Login as Corporate'}
                </span>
              </Button>

              {/* Enable / Create */}
              {!portalInfo?.enabled && (
                <Button
                  size="sm"
                  onClick={() => void handleEnable()}
                  disabled={busy}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-9 rounded-xl gap-1.5 shadow-xs"
                >
                  <KeyRound size={14} />
                  <span>
                    {portalInfo?.email
                      ? isRTL
                        ? 'إعادة تفعيل البوابة'
                        : 'Re-enable Portal'
                      : isRTL
                        ? 'تفعيل حساب البوابة وتوليد الباسوورد'
                        : 'Enable Portal & Generate Password'}
                  </span>
                </Button>
              )}

              {/* Reset Password */}
              {portalInfo?.enabled && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleResetPassword()}
                  disabled={busy}
                  className="rounded-xl font-semibold text-xs h-9 gap-1.5"
                >
                  <RotateCcw size={14} />
                  <span>{isRTL ? 'تصفير كلمة المرور' : 'Reset Password'}</span>
                </Button>
              )}

              {/* Module Permissions */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const initial: Record<string, boolean> = {};
                  for (const mod of PORTAL_MODULES) {
                    initial[mod.id] = mod.isCore
                      ? true
                      : (portalInfo?.permissions?.[mod.id] ?? mod.defaultEnabled);
                  }
                  setLocalPerms(initial);
                  setPermissionsModalOpen(true);
                }}
                disabled={busy}
                className="rounded-xl border-indigo-200 dark:border-indigo-900/60 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 font-semibold text-xs h-9 gap-1.5"
              >
                <Layers size={14} />
                <span>{isRTL ? 'صلاحيات الموديولات' : 'Module Permissions'}</span>
              </Button>

              {/* Disable Portal Access */}
              {portalInfo?.enabled && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDisableModalOpen(true)}
                  disabled={busy}
                  className="rounded-xl border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold text-xs h-9 gap-1.5"
                >
                  <ShieldOff size={14} />
                  <span>{isRTL ? 'تعطيل وصول البوابة' : 'Disable Portal'}</span>
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Disable Confirmation Modal */}
      {disableModalOpen && (
        <ConfirmationModal
          isOpen={disableModalOpen}
          title={isRTL ? 'تأكيد تعطيل بوابة الشركة' : 'Confirm Disable Portal Access'}
          message={
            isRTL
              ? `سيتم إغلاق وصول الشركة "${customerName}" إلى بوابة العملاء فوراً وتسجيل خروج أي جلسات نشطة. لن يتمكن مسؤولو الشركة من الدخول حتى تعيد تفعيل الحساب.`
              : `This will immediately revoke portal access for "${customerName}" and terminate active sessions.`
          }
          confirmText={isRTL ? 'تعطيل الحساب فوراً' : 'Disable Access'}
          cancelText={isRTL ? 'إلغاء' : 'Cancel'}
          variant="danger"
          isLoading={busy}
          onClose={() => setDisableModalOpen(false)}
          onConfirm={() => void handleDisable()}
        />
      )}

      {/* Credentials Modal */}
      {credentialsModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl animate-scale-in space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600">
                  <ShieldCheck size={20} />
                </div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  {credentialsModal.title}
                </h3>
              </div>
              <button
                onClick={() => setCredentialsModal(null)}
                className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              {isRTL
                ? 'تم إنشاء بيانات الدخول الآمنة بنجاح. يُرجى مشاركة هذه البيانات مع مسؤول الشركة:'
                : 'Credentials generated successfully. Share these with the corporate client:'}
            </p>

            <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">
                  {isRTL ? 'رابط الدخول' : 'Portal URL'}
                </span>
                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                  {window.location.origin}/portal/login
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">
                  {isRTL ? 'البريد الإلكتروني' : 'Login Email'}
                </span>
                <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                  {credentialsModal.email}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">
                  {isRTL ? 'كلمة المرور المؤقتة' : 'Temporary Password'}
                </span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm tracking-wider">
                  {credentialsModal.password}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Button
                variant="outline"
                onClick={copyCredentials}
                className="flex-1 rounded-2xl font-bold text-xs h-10 gap-1.5"
              >
                {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                <span>
                  {copied
                    ? isRTL
                      ? 'تم النسخ للحافظة!'
                      : 'Copied!'
                    : isRTL
                      ? 'نسخ البيانات بالكامل'
                      : 'Copy All Info'}
                </span>
              </Button>
              <Button
                onClick={() => setCredentialsModal(null)}
                className="rounded-2xl font-bold text-xs h-10 px-6 bg-blue-600 hover:bg-blue-700 text-white"
              >
                {isRTL ? 'تم' : 'Done'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Module Permissions Modal */}
      {permissionsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-xl w-full shadow-2xl animate-scale-in flex flex-col max-h-[85vh] overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/40">
                  <Layers size={22} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                    {isRTL
                      ? 'صلاحيات موديولات بوابة الشركة'
                      : 'Corporate Portal Module Permissions'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{customerName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPermissionsModalOpen(false)}
                className="h-8 w-8 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Explanatory banner */}
            <div className="px-5 sm:px-6 pt-4 shrink-0">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-400">
                {isRTL
                  ? 'حدد الموديولات المتاحة لعميل الشركات. الموديولات المعطلة يتم إخفاؤها من القائمة وصلاحيات العرض.'
                  : 'Manage which modules are accessible to this corporate client. Disabled modules are hidden from portal view.'}
              </div>
            </div>

            {/* Modules List */}
            <div className="p-5 sm:p-6 space-y-3 overflow-y-auto flex-1">
              {PORTAL_MODULES.map((mod) => {
                const isCore = mod.isCore;
                const isEnabled = isCore
                  ? true
                  : (localPerms[mod.id] ?? portalInfo?.permissions?.[mod.id] ?? mod.defaultEnabled);
                const IconComp = MODULE_ICONS[mod.id] || Layers;

                return (
                  <div
                    key={mod.id}
                    className={cn(
                      'flex items-center justify-between p-3.5 sm:p-4 rounded-2xl border transition-all duration-150 gap-3 sm:gap-4',
                      isEnabled
                        ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800'
                        : 'bg-slate-100/40 dark:bg-slate-900/40 border-dashed border-slate-200 dark:border-slate-800/80 opacity-75',
                    )}
                  >
                    <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                      <div
                        className={cn(
                          'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors',
                          isEnabled
                            ? 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/50 dark:text-blue-400 dark:border-blue-900/50'
                            : 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800 dark:text-slate-500 dark:border-slate-700',
                        )}
                      >
                        <IconComp size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                            {isRTL ? mod.nameAr : mod.nameEn}
                          </span>
                          {isCore && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                              {isRTL ? 'أساسي' : 'Core'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          {isRTL ? mod.descriptionAr : mod.descriptionEn}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isCore ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-400 bg-slate-100 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700 select-none">
                          <Lock size={12} />
                          <span>{isRTL ? 'دائم' : 'Always Active'}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setLocalPerms((prev) => ({
                              ...prev,
                              [mod.id]: !isEnabled,
                            }))
                          }
                          className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 shadow-2xs select-none',
                            isEnabled
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800 hover:bg-rose-100',
                          )}
                        >
                          {isEnabled ? (
                            <Check size={12} strokeWidth={3} />
                          ) : (
                            <X size={12} strokeWidth={2.5} />
                          )}
                          <span>
                            {isEnabled ? (isRTL ? 'مفعّل' : 'Enabled') : isRTL ? 'معطّل' : 'Hidden'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleResetPermissions()}
                disabled={savingPerms}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded-xl h-9"
              >
                <RotateCcw size={13} className="me-1.5" />
                <span>{isRTL ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPermissionsModalOpen(false)}
                  disabled={savingPerms}
                  className="rounded-xl text-xs h-9"
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button
                  size="sm"
                  onClick={() => void handleSavePermissions()}
                  disabled={savingPerms}
                  className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs h-9 px-4"
                >
                  {savingPerms ? (
                    <Loader2 size={13} className="animate-spin me-1.5" />
                  ) : (
                    <Check size={13} strokeWidth={3} className="me-1.5" />
                  )}
                  <span>{isRTL ? 'حفظ الصلاحيات' : 'Save Permissions'}</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
