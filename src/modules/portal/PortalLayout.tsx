import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Receipt,
  Briefcase,
  FolderOpen,
  UserCheck,
  LogOut,
  Globe,
  Building2,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import { usePortal } from './usePortal';
import { PortalProvider } from './PortalProvider';
import { useLocale } from '../../localization/useLocale';
import { cn } from '../../utils/cn';

const PORTAL_ROUTE_MODULE_MAP = [
  { id: 'quotations', to: '/portal/quotations' },
  { id: 'invoices', to: '/portal/invoices' },
  { id: 'bookings', to: '/portal/bookings' },
  { id: 'documents', to: '/portal/documents' },
  { id: 'account', to: '/portal/account' },
];

function PortalLayoutContent() {
  const { overview, session, loading, error, isPreview, previewCustomerId, logout } = usePortal();
  const { locale, switchLocale, isRTL } = useLocale();
  const location = useLocation();
  const navigate = useNavigate();

  const toggleLocale = () => {
    switchLocale(locale === 'en' ? 'ar' : 'en');
  };

  const navItems = [
    {
      id: 'overview',
      to: '/portal',
      end: true,
      labelEn: 'Overview',
      labelAr: 'نظرة عامة',
      icon: LayoutDashboard,
    },
    {
      id: 'quotations',
      to: '/portal/quotations',
      labelEn: 'Quotations',
      labelAr: 'عروض الأسعار',
      icon: FileText,
      badge: overview?.counts.quotations,
    },
    {
      id: 'invoices',
      to: '/portal/invoices',
      labelEn: 'Invoices',
      labelAr: 'الفواتير',
      icon: Receipt,
      badge: overview?.counts.invoices,
    },
    {
      id: 'bookings',
      to: '/portal/bookings',
      labelEn: 'Bookings',
      labelAr: 'الحجوزات',
      icon: Briefcase,
      badge: overview?.counts.bookings,
    },
    {
      id: 'documents',
      to: '/portal/documents',
      labelEn: 'Documents',
      labelAr: 'المستندات',
      icon: FolderOpen,
      badge: overview?.counts.documents,
    },
    {
      id: 'account',
      to: '/portal/account',
      labelEn: 'Account Security',
      labelAr: 'أمان الحساب',
      icon: UserCheck,
    },
  ];

  const enabledSet = new Set(session?.enabledModules || ['overview', 'account']);
  const visibleNavItems = navItems.filter((item) =>
    item.id === 'overview' || item.id === 'account' ? true : enabledSet.has(item.id),
  );

  // Guard against navigating directly to disabled modules
  useEffect(() => {
    if (!loading && session?.enabledModules) {
      const path = location.pathname;
      const matched = PORTAL_ROUTE_MODULE_MAP.find((item) => path.startsWith(item.to));
      const allowed = new Set(session.enabledModules);
      if (matched && !allowed.has(matched.id)) {
        navigate('/portal', { replace: true });
      }
    }
  }, [location.pathname, loading, session?.enabledModules, navigate]);

  if (loading && !overview) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-3xl bg-blue-600/10 flex items-center justify-center text-blue-600 mb-4 animate-pulse">
          <Building2 size={32} />
        </div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
          {isRTL ? 'جاري تجهيز بوابة الشركات…' : 'Preparing Corporate Portal…'}
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          {isRTL ? 'يرجى الانتظار ثوانٍ معدودة' : 'Please wait a moment'}
        </p>
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-3xl bg-rose-500/10 flex items-center justify-center text-rose-500 mb-4">
          <ShieldAlert size={32} />
        </div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
          {isRTL ? 'تعذر فتح بوابة الشركات' : 'Unable to access Corporate Portal'}
        </h2>
        <p className="text-sm text-slate-500 mt-1 max-w-md">{error}</p>
        <button
          onClick={() => navigate(isPreview ? `/customers/${previewCustomerId}` : '/portal/login')}
          className="mt-6 px-6 py-2.5 bg-blue-600 text-white rounded-2xl font-semibold shadow-sm hover:bg-blue-700 transition-all text-sm"
        >
          {isPreview
            ? isRTL
              ? 'العودة لملف العميل في الـ CRM'
              : 'Return to Customer in CRM'
            : isRTL
              ? 'تسجيل الدخول'
              : 'Go to Login'}
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/80 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col selection:bg-blue-500 selection:text-white">
      {/* Impersonation / Preview Mode Banner */}
      {isPreview && (
        <div className="bg-amber-500 text-slate-950 px-4 py-2 text-xs md:text-sm font-semibold flex items-center justify-between shadow-sm sticky top-0 z-50">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-slate-950 animate-ping" />
            <span>
              {isRTL
                ? `وضع المعاينة للأدمن: أنت تشاهد البوابة كـ "${overview?.company?.company || overview?.company?.fullName}"`
                : `Admin Preview Mode: Viewing portal as "${overview?.company?.company || overview?.company?.fullName}"`}
            </span>
          </div>
          <button
            onClick={() => window.close()}
            className="inline-flex items-center gap-1.5 bg-slate-950/15 hover:bg-slate-950/25 px-3 py-1 rounded-lg transition-colors font-bold text-xs"
          >
            <span>{isRTL ? 'إغلاق المعاينة' : 'Close Preview'}</span>
            <ExternalLink size={14} />
          </button>
        </div>
      )}

      {/* Main Portal Header */}
      <header className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-blue-700 to-blue-500 text-white flex items-center justify-center font-bold text-xl shadow-md shadow-blue-500/20 shrink-0">
              T
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">
                  Travneeds
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-200/60 dark:border-blue-900">
                  {isRTL ? 'بوابة الشركات' : 'Corporate Portal'}
                </span>
              </div>
              <div className="text-xs text-slate-500 truncate font-medium">
                {overview?.company?.company || overview?.company?.fullName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={toggleLocale}
              className="h-10 px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold text-xs flex items-center gap-1.5 transition-all shadow-2xs"
              title={isRTL ? 'تغيير اللغة' : 'Change Language'}
            >
              <Globe size={15} />
              <span>{locale === 'en' ? 'العربية' : 'English'}</span>
            </button>

            {!isPreview && (
              <button
                onClick={() => void logout()}
                className="h-10 px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 text-slate-600 dark:text-slate-300 font-semibold text-xs flex items-center gap-1.5 transition-all shadow-2xs"
                title={isRTL ? 'تسجيل الخروج' : 'Sign Out'}
              >
                <LogOut size={15} />
                <span className="hidden sm:inline">{isRTL ? 'خروج' : 'Sign Out'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs Bar */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-1 sm:space-x-2 overflow-x-auto pb-px scrollbar-none rtl:space-x-reverse border-t border-slate-100 dark:border-slate-800/80 pt-2">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.end
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);
              const previewQuery = previewCustomerId
                ? `?previewCustomerId=${previewCustomerId}`
                : '';
              return (
                <NavLink
                  key={item.to}
                  to={`${item.to}${previewQuery}`}
                  end={item.end}
                  className={({ isActive: matchActive }) =>
                    cn(
                      'flex items-center gap-2 py-3 px-3.5 sm:px-4 text-xs sm:text-sm font-semibold rounded-2xl transition-all whitespace-nowrap mb-2',
                      matchActive || isActive
                        ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/25'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60',
                    )
                  }
                >
                  <Icon size={16} />
                  <span>{isRTL ? item.labelAr : item.labelEn}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={cn(
                        'text-[10px] font-bold px-1.5 py-0.5 rounded-full',
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Must change password warning for non-preview mode */}
      {!isPreview && overview?.mustChangePassword && location.pathname !== '/portal/account' && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900 px-4 py-2.5 text-center text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2">
          <span>
            {isRTL
              ? 'مرحباً بك! هذه أول مرة تسجل فيها الدخول. يُرجى تغيير كلمة المرور المؤقتة لتأمين حسابك.'
              : 'Welcome! This is your first sign-in. Please update your temporary password to secure your account.'}
          </span>
          <button
            onClick={() => navigate('/portal/account')}
            className="underline hover:text-amber-700 font-bold"
          >
            {isRTL ? 'تغيير كلمة المرور الآن' : 'Change password now'}
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 py-6 text-center text-xs text-slate-400">
        <p>© {new Date().getFullYear()} Travneeds CRM. All rights reserved.</p>
      </footer>
    </div>
  );
}

export function PortalLayout() {
  return (
    <PortalProvider>
      <PortalLayoutContent />
    </PortalProvider>
  );
}
