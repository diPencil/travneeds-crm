import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Lock, Mail, ArrowRight, ShieldCheck, Globe } from 'lucide-react';
import { useLocale } from '../../localization/useLocale';
import { Card, CardContent } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { apiRequest } from '../../lib/http/api';

export function PortalLoginPage() {
  const navigate = useNavigate();
  const { isRTL, locale, switchLocale } = useLocale();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const toggleLocale = () => {
    switchLocale(locale === 'en' ? 'ar' : 'en');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await apiRequest('/portal/login', {
        method: 'POST',
        body: { email, password },
      });
      navigate('/portal', { replace: true });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : isRTL
            ? 'بيانات الدخول غير صحيحة أو الحساب غير مفعل.'
            : 'Invalid credentials or portal access disabled.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white flex flex-col justify-between selection:bg-blue-500 selection:text-white p-4 sm:p-6"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Top Header */}
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between py-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-lg shadow-blue-500/30">
            T
          </div>
          <div>
            <div className="font-extrabold text-lg tracking-tight">Travneeds</div>
            <div className="text-[10px] text-blue-300 font-semibold uppercase tracking-wider">
              {isRTL ? 'بوابة الشركات' : 'Corporate Portal'}
            </div>
          </div>
        </div>

        <button
          onClick={toggleLocale}
          className="h-9 px-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white font-semibold text-xs flex items-center gap-1.5 transition-all"
        >
          <Globe size={14} />
          <span>{locale === 'en' ? 'العربية' : 'English'}</span>
        </button>
      </header>

      {/* Main Login Card */}
      <main className="max-w-md w-full mx-auto my-auto py-8">
        <Card className="rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl shadow-2xl text-white overflow-hidden p-2">
          <CardContent className="p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-blue-600/20 border border-blue-400/30 text-blue-400 flex items-center justify-center mx-auto mb-3 shadow-inner">
                <Building2 size={26} />
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {isRTL ? 'تسجيل دخول الشركات' : 'Corporate Sign In'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300/80 leading-relaxed max-w-sm mx-auto">
                {isRTL
                  ? 'مساحة العمل الخاصة بشركتك لمتابعة عروض الأسعار، الحجوزات، والفواتير بكل سهولة.'
                  : 'Access your dedicated workspace to track travel proposals, bookings, and invoices.'}
              </p>
            </div>

            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold text-center animate-shake">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  {isRTL ? 'بريد الشركة المسجل' : 'Corporate Email Address'}
                </label>
                <div className="relative">
                  <Mail className="absolute top-1/2 -translate-y-1/2 start-3.5 text-slate-400 h-4 w-4" />
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="corp@yourcompany.com"
                    className="rounded-2xl bg-white/10 border-white/15 text-white placeholder:text-slate-500 ps-10 h-12 text-sm focus:border-blue-400"
                    dir="ltr"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  {isRTL ? 'كلمة المرور' : 'Password'}
                </label>
                <div className="relative">
                  <Lock className="absolute top-1/2 -translate-y-1/2 start-3.5 text-slate-400 h-4 w-4" />
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••••••"
                    className="rounded-2xl bg-white/10 border-white/15 text-white placeholder:text-slate-500 ps-10 h-12 text-sm focus:border-blue-400"
                    dir="ltr"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl h-12 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-sm shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2 mt-2"
              >
                <span>
                  {loading
                    ? isRTL
                      ? 'جاري التحقق…'
                      : 'Signing In…'
                    : isRTL
                      ? 'دخول إلى البوابة'
                      : 'Sign In to Portal'}
                </span>
                <ArrowRight size={16} className="rtl:rotate-180" />
              </Button>
            </form>

            <div className="pt-2 text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-400" />
              <span>{isRTL ? 'اتصال محمي ومشفر 256-bit' : 'Encrypted & Protected Session'}</span>
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Footer */}
      <footer className="max-w-6xl w-full mx-auto text-center py-4 text-xs text-slate-400">
        <p>© {new Date().getFullYear()} Travneeds CRM. All rights reserved.</p>
      </footer>
    </div>
  );
}
