import React, { useState } from 'react';
import { ShieldCheck, Lock, Building2, Check, AlertCircle } from 'lucide-react';
import { usePortal } from './usePortal';
import { useLocale } from '../../localization/useLocale';
import { Card, CardContent } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useToastContext } from '../../hooks/useToastContext';

export function PortalAccountPage() {
  const { overview, portalFetch, isPreview, refreshOverview } = usePortal();
  const { isRTL } = useLocale();
  const toast = useToastContext();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [success, setSuccess] = useState(false);

  const company = overview?.company;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setSuccess(false);

    if (isPreview) {
      setPasswordError(
        isRTL
          ? 'تنبيه: أنت في وضع المعاينة للأدمن، لا يمكن تغيير كلمة المرور هنا.'
          : 'Preview mode is read-only. Password cannot be changed.',
      );
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError(
        isRTL
          ? 'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.'
          : 'New password must be at least 8 characters long.',
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError(isRTL ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }

    setSaving(true);
    try {
      await portalFetch('/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success(isRTL ? 'تم تحديث كلمة المرور بنجاح!' : 'Password updated successfully!');
      await refreshOverview();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update password';
      setPasswordError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          {isRTL ? 'أمان الحساب ومعلومات الشركة' : 'Account Security & Profile'}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {isRTL
            ? 'تحديث كلمة المرور لحساب شركتك ومراجعة تفاصيل الحساب المسجلة.'
            : 'Manage your portal password and review organization profile settings.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Change Password Form */}
        <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs">
          <CardContent className="p-6 sm:p-7">
            <div className="flex items-center gap-2.5 mb-6">
              <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                <Lock size={18} />
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isRTL ? 'تغيير كلمة المرور' : 'Change Password'}
              </h2>
            </div>

            {success && (
              <div className="mb-5 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                <Check size={16} />
                <span>
                  {isRTL
                    ? 'تم تغيير كلمة المرور بنجاح. حسابك محمي بالكامل.'
                    : 'Your password was changed successfully.'}
                </span>
              </div>
            )}

            {passwordError && (
              <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                <AlertCircle size={16} />
                <span>{passwordError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
                  {isRTL ? 'كلمة المرور الحالية (أو المؤقتة)' : 'Current (or Temporary) Password'}
                </label>
                <Input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  disabled={saving || isPreview}
                  className="rounded-2xl bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 h-11 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
                  {isRTL ? 'كلمة المرور الجديدة' : 'New Password'}
                </label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  disabled={saving || isPreview}
                  className="rounded-2xl bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 h-11 text-sm"
                  minLength={8}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
                  {isRTL ? 'تأكيد كلمة المرور الجديدة' : 'Confirm New Password'}
                </label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={saving || isPreview}
                  className="rounded-2xl bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 h-11 text-sm"
                  minLength={8}
                />
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={saving || isPreview}
                  className="w-full rounded-2xl h-11 bg-blue-600 hover:bg-blue-700 font-bold text-sm shadow-sm"
                >
                  {saving
                    ? isRTL
                      ? 'جاري الحفظ…'
                      : 'Saving…'
                    : isRTL
                      ? 'تحديث كلمة المرور'
                      : 'Update Password'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Company Overview Sidebar */}
        <div className="space-y-6">
          <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs">
            <CardContent className="p-6 sm:p-7">
              <div className="flex items-center gap-2.5 mb-5">
                <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  <Building2 size={18} />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {isRTL ? 'ملف الشركة' : 'Company Overview'}
                </h2>
              </div>

              <div className="space-y-4 text-xs">
                <div>
                  <span className="text-slate-400 block mb-0.5">
                    {isRTL ? 'اسم الحساب' : 'Account Name'}
                  </span>
                  <span className="font-bold text-sm text-slate-800 dark:text-slate-200">
                    {company?.company || company?.fullName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">
                    {isRTL ? 'نوع الحساب' : 'Account Type'}
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Corporate Account
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">
                    {isRTL ? 'البريد الإلكتروني الأساسي' : 'Primary Email'}
                  </span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {company?.email || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block mb-0.5">
                    {isRTL ? 'رقم الهاتف' : 'Phone'}
                  </span>
                  <span className="font-medium text-slate-700 dark:text-slate-300" dir="ltr">
                    {company?.phone || '—'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border border-blue-200/60 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-950/20 shadow-xs">
            <CardContent className="p-6">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-blue-600 text-white shrink-0">
                  <ShieldCheck size={18} />
                </div>
                <div className="text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
                  <h3 className="font-bold mb-1">
                    {isRTL ? 'أعلى معايير الحماية والتشفير' : 'Enterprise Level Security'}
                  </h3>
                  <p>
                    {isRTL
                      ? 'جميع البيانات والفواتير وعروض الأسعار مشفرة بنظام عزل البيانات الصارم الخاص بـ Travneeds لضمان سرية حساب شركتك بالكامل.'
                      : 'All communications, itemized invoices, and travel proposals are isolated and encrypted via Travneeds security architecture.'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
