import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Check, Search, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { COUNTRIES, findCountryByNameOrCode } from './countries';
import { CountryFlag } from './NationalityLabel';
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
  disabled = false,
  required = false,
  error,
  placeholder,
  className,
  wrapperClassName,
}) => {
  const { direction, isRTL } = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const sortedCountries = useMemo(() => {
    return [...COUNTRIES].sort((a, b) => {
      const nameA = isRTL ? a.nameAr : a.nameEn;
      const nameB = isRTL ? b.nameAr : b.nameEn;
      return nameA.localeCompare(nameB, isRTL ? 'ar' : 'en');
    });
  }, [isRTL]);

  const filteredCountries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedCountries;
    return sortedCountries.filter(
      (c) =>
        c.nameEn.toLowerCase().includes(q) ||
        c.nameAr.includes(searchQuery.trim()) ||
        c.code.toLowerCase().includes(q),
    );
  }, [sortedCountries, searchQuery]);

  const selectedCountry = useMemo(() => findCountryByNameOrCode(value), [value]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
      if (triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        setOpenUpwards(spaceBelow < 290 && rect.top > 290);
      }
    } else {
      setSearchQuery('');
      setHighlightedIndex(-1);
    }
  }, [isOpen]);

  const defaultPlaceholder =
    placeholder || (isRTL ? '— اختر الدولة / الجنسية —' : '— Select country / nationality —');

  const displayText = selectedCountry
    ? isRTL
      ? `${selectedCountry.nameAr} (${selectedCountry.nameEn})`
      : `${selectedCountry.nameEn} (${selectedCountry.nameAr})`
    : value || defaultPlaceholder;

  const handleSelect = (countryNameEn: string) => {
    onChange(countryNameEn);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (disabled) return;
    if (!isOpen) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault();
        setIsOpen(true);
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev < filteredCountries.length - 1 ? prev + 1 : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : filteredCountries.length - 1));
    } else if (event.key === 'Enter' && highlightedIndex >= 0) {
      event.preventDefault();
      const picked = filteredCountries[highlightedIndex];
      if (picked) handleSelect(picked.nameEn);
    }
  };

  return (
    <div ref={containerRef} className={cn('ui-field space-y-1 relative', wrapperClassName)}>
      {label && (
        <label
          htmlFor={id}
          className="ui-field-label block text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          {label}
          {required && <span className="text-red-500 ms-1">*</span>}
        </label>
      )}
      {name && <input type="hidden" name={name} value={value} />}

      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={cn(
          'ui-field-control flex w-full items-center justify-between gap-2 rounded-2xl border border-gray-200/80 bg-slate-50 px-4 py-3 text-start text-sm transition-all duration-200 hover:border-blue-400/80 hover:bg-white focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700/80 dark:bg-gray-800 dark:text-white dark:hover:border-blue-500/60 dark:hover:bg-gray-800/90',
          error && 'border-red-500',
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5 truncate">
          {selectedCountry && <CountryFlag code={selectedCountry.code} />}
          <span
            className={cn(
              'truncate',
              !value ? 'text-gray-400 dark:text-gray-500' : 'text-gray-900 dark:text-white',
            )}
          >
            {displayText}
          </span>
        </span>
        <ChevronDown
          size={16}
          className={cn(
            'shrink-0 text-gray-400 transition-transform duration-200',
            isOpen && 'rotate-180',
          )}
        />
      </button>

      {isOpen && (
        <div
          dir={direction}
          className={cn(
            'absolute z-50 w-full min-w-[240px] rounded-2xl border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900',
            openUpwards ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
          )}
        >
          <div className="border-b border-gray-100 p-2 dark:border-gray-800">
            <div className="relative flex items-center">
              <Search size={14} className="pointer-events-none absolute start-3 text-gray-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder={isRTL ? 'ابحث عن الدولة...' : 'Search country...'}
                className="w-full rounded-xl border border-gray-200 bg-slate-50 py-2 ps-8 pe-8 text-xs text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute end-2.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  aria-label={isRTL ? 'مسح البحث' : 'Clear search'}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <div role="listbox" className="max-h-60 overflow-y-auto p-1.5">
            {!required && (
              <button
                type="button"
                role="option"
                aria-selected={value === ''}
                onClick={() => handleSelect('')}
                className={cn(
                  'flex w-full items-center justify-between rounded-xl px-3 py-2 text-start text-xs text-gray-500 hover:bg-slate-100 dark:text-gray-400 dark:hover:bg-gray-800',
                  value === '' &&
                    'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
                )}
              >
                <span>{defaultPlaceholder}</span>
                {value === '' && <Check size={14} />}
              </button>
            )}
            {filteredCountries.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-gray-400">
                {isRTL ? 'لا توجد نتائج مطابقة' : 'No matching countries'}
              </div>
            ) : (
              filteredCountries.map((country, idx) => {
                const isSelected = selectedCountry?.code === country.code;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <button
                    key={country.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(country.nameEn)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-xs transition-colors',
                      isSelected
                        ? 'bg-blue-50 font-semibold text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
                        : isHighlighted
                          ? 'bg-slate-100 text-gray-900 dark:bg-gray-800 dark:text-white'
                          : 'text-gray-700 hover:bg-slate-100 dark:text-gray-200 dark:hover:bg-gray-800',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <CountryFlag code={country.code} />
                      <span className="truncate">
                        {isRTL
                          ? `${country.nameAr} (${country.nameEn})`
                          : `${country.nameEn} (${country.nameAr})`}
                      </span>
                    </span>
                    {isSelected && <Check size={14} className="shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {error && <p className="ui-field-error text-xs text-red-500">{error}</p>}
    </div>
  );
};
