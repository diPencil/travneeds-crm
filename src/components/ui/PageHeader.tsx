import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { cn } from '../../utils/cn';
import { useLocale } from '../../localization/useLocale';

export interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
  back?: boolean | string | (() => void);
  backLabel?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  actions,
  className,
  back,
  backLabel,
}) => {
  const { direction, isRTL } = useLocale();
  const navigate = useNavigate();
  const location = useLocation();

  const handleBack = () => {
    if (typeof back === 'function') {
      back();
    } else if (typeof back === 'string') {
      navigate(back);
    } else {
      const current = location.pathname.split('?')[0].replace(/\/+$/, '');
      if (current.startsWith('/quotations')) {
        navigate('/quotations');
      } else if (current.startsWith('/leads')) {
        navigate('/leads');
      } else if (current.startsWith('/customers')) {
        navigate('/customers');
      } else if (current.startsWith('/suppliers')) {
        navigate('/suppliers');
      } else if (current.startsWith('/bookings')) {
        navigate('/bookings');
      } else if (
        current.startsWith('/users') ||
        current.startsWith('/roles') ||
        current.startsWith('/invitations')
      ) {
        navigate('/users');
      } else {
        navigate(-1);
      }
    }
  };

  const resolveBackLabel = (): string => {
    if (backLabel) return backLabel;

    const targetPath =
      typeof back === 'string'
        ? back.split('?')[0].replace(/\/+$/, '')
        : location.pathname.split('?')[0].replace(/\/+$/, '');

    const routesMap: Record<string, { en: string; ar: string }> = {
      '/quotations': { en: 'All Quotations', ar: 'كل الكوتيشنات' },
      '/leads': { en: 'All Leads', ar: 'كل الليدز' },
      '/customers': { en: 'All Customers', ar: 'كل العملاء' },
      '/suppliers': { en: 'All Suppliers', ar: 'كل الموردين' },
      '/bookings': { en: 'All Bookings', ar: 'كل الحجوزات' },
      '/users': { en: 'All Users', ar: 'كل المستخدمين' },
      '/roles': { en: 'All Users', ar: 'كل المستخدمين' },
      '/invitations': { en: 'All Users', ar: 'كل المستخدمين' },
    };

    if (routesMap[targetPath]) {
      return isRTL ? routesMap[targetPath].ar : routesMap[targetPath].en;
    }

    for (const [key, val] of Object.entries(routesMap)) {
      if (targetPath.startsWith(key)) {
        return isRTL ? val.ar : val.en;
      }
    }

    return isRTL ? 'رجوع' : 'Back';
  };

  const resolvedBackText = resolveBackLabel();

  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-blue-600 text-white p-6 sm:p-8 rounded-3xl shadow-lg shadow-blue-500/20 mb-8',
        className,
      )}
    >
      <div
        className={cn(
          'flex items-center gap-3.5',
          direction === 'rtl' ? 'text-right' : 'text-left',
        )}
      >
        {Boolean(back) && (
          <button
            type="button"
            onClick={handleBack}
            aria-label={resolvedBackText}
            title={resolvedBackText}
            className="group inline-flex items-center justify-center gap-2 px-3.5 py-2.5 sm:px-4 sm:py-2.5 rounded-2xl bg-white/15 hover:bg-white active:scale-95 text-white hover:text-blue-600 border border-white/20 hover:border-white font-bold text-sm transition-all duration-300 shadow-xs hover:shadow-[0_0_24px_rgba(255,255,255,0.75)] hover:-translate-y-0.5 shrink-0 cursor-pointer select-none"
          >
            <ArrowLeft
              className={cn(
                'h-5 w-5 transition-transform duration-300 group-hover:-translate-x-1',
                isRTL && 'rotate-180 group-hover:translate-x-1',
              )}
            />
            <span className="font-bold whitespace-nowrap">{resolvedBackText}</span>
          </button>
        )}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{title}</h1>
          {description && <p className="mt-1 text-sm text-blue-100 opacity-90">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2 sm:gap-3 banner-actions">{actions}</div>}
    </div>
  );
};
