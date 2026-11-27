import React, { useMemo } from 'react';
import { Select } from './Select';
import { COUNTRIES } from './countries';
import { useLocale } from '../../localization/useLocale';

export interface CountrySelectProps {
  id?: string;
  name?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  placeholder?: string;
  className?: string;
  wrapperClassName?: string;
}

export const CountrySelect: React.FC<CountrySelectProps> = ({
  id,
  name,
  label,
  value,
  onChange,
  disabled,
  required,
  error,
  placeholder,
  className,
  wrapperClassName,
}) => {
  const { isRTL } = useLocale();

  const sortedCountries = useMemo(() => {
    return [...COUNTRIES].sort((a, b) => {
      const nameA = isRTL ? a.nameAr : a.nameEn;
      const nameB = isRTL ? b.nameAr : b.nameEn;
      return nameA.localeCompare(nameB, isRTL ? 'ar' : 'en');
    });
  }, [isRTL]);

  const defaultPlaceholder = isRTL
    ? '— اختر الدولة / الجنسية —'
    : '— Select country / nationality —';

  return (
    <Select
      id={id}
      name={name}
      label={label}
      value={value}
      disabled={disabled}
      required={required}
      error={error}
      placeholder={
        placeholder || (isRTL ? 'اختر الدولة / الجنسية...' : 'Select country / nationality...')
      }
      searchable
      className={className}
      wrapperClassName={wrapperClassName}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">{placeholder || defaultPlaceholder}</option>
      {value &&
        !COUNTRIES.some(
          (c) =>
            c.nameEn.toLowerCase() === value.toLowerCase() ||
            c.nameAr === value ||
            c.code.toLowerCase() === value.toLowerCase(),
        ) && <option value={value}>{value}</option>}
      {sortedCountries.map((country) => (
        <option key={country.code} value={country.nameEn}>
          {isRTL
            ? `${country.nameAr} (${country.nameEn})`
            : `${country.nameEn} (${country.nameAr})`}
        </option>
      ))}
    </Select>
  );
};
