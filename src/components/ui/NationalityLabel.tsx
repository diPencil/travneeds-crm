import React from 'react';
import { cn } from '../../utils/cn';
import { useLocale } from '../../localization/useLocale';
import { findCountryByNameOrCode, formatCountryName } from './countries';

export function CountryFlag({ code, className }: { code: string; className?: string }) {
  return (
    <img
      src={`https://flagcdn.com/w40/${code.toLowerCase()}.png`}
      alt=""
      aria-hidden="true"
      loading="lazy"
      className={cn(
        'h-3.5 w-5 shrink-0 rounded-[3px] border border-gray-200/70 object-cover shadow-xs dark:border-gray-700/70',
        className,
      )}
    />
  );
}

export const NationalityLabel: React.FC<{
  value?: string | null;
  className?: string;
}> = ({ value, className }) => {
  const { isRTL } = useLocale();
  const clean = value?.trim();
  if (!clean) return <span>—</span>;

  const country = findCountryByNameOrCode(clean);
  const label = formatCountryName(clean, isRTL);

  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      {country && <CountryFlag code={country.code} />}
      <span>{label}</span>
    </span>
  );
};
