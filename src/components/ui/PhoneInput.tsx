import React, {
  useState,
  useRef,
  useEffect,
  useMemo,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { Phone, ChevronDown, Check, Search, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useLocale } from '../../localization/useLocale';
import { COUNTRIES, type Country, parsePhoneNumber } from './countries';

export interface PhoneInputProps {
  id?: string;
  name?: string;
  label?: string;
  error?: string;
  value?: string | number | readonly string[];
  defaultValue?: string | number | readonly string[];
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  className?: string;
  defaultCountryCode?: string;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onCountryChange?: (country: Country) => void;
  onBlur?: (event: React.FocusEvent<HTMLInputElement>) => void;
  onFocus?: (event: React.FocusEvent<HTMLInputElement>) => void;
  maxLength?: number;
}

export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(
  (
    {
      id,
      name,
      label,
      error,
      value,
      defaultValue,
      disabled = false,
      required = false,
      placeholder,
      className,
      defaultCountryCode = 'EG',
      onChange,
      onCountryChange,
      onBlur,
      onFocus,
      maxLength = 30,
    },
    forwardedRef,
  ) => {
    const { direction, isRTL } = useLocale();
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [openUpwards, setOpenUpwards] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(-1);

    const containerRef = useRef<HTMLDivElement>(null);
    const triggerButtonRef = useRef<HTMLButtonElement>(null);
    const listboxRef = useRef<HTMLDivElement>(null);
    const numberInputRef = useRef<HTMLInputElement>(null);

    useImperativeHandle(forwardedRef, () => numberInputRef.current as HTMLInputElement);

    // Initial parsing
    const initialRaw =
      value !== undefined ? String(value) : defaultValue !== undefined ? String(defaultValue) : '';
    const initialParsed = useMemo(
      () => parsePhoneNumber(initialRaw, defaultCountryCode),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [],
    );

    const [selectedCountry, setSelectedCountry] = useState<Country>(initialParsed.country);
    const [localNumber, setLocalNumber] = useState<string>(initialParsed.number);

    // Sync with external controlled value
    useEffect(() => {
      if (value !== undefined) {
        const parsed = parsePhoneNumber(String(value), selectedCountry.code);
        setSelectedCountry(parsed.country);
        setLocalNumber(parsed.number);
      }
    }, [value, selectedCountry.code]);

    // Format full phone number to emit
    const formatFullPhone = (country: Country, num: string) => {
      const cleanNum = num.trim();
      if (!cleanNum) return '';
      // If user typed 0 at start, e.g. 01012345678, keep or strip leading 0
      return `${country.dialCode} ${cleanNum}`;
    };

    // Filter countries based on search query
    const filteredCountries = useMemo(() => {
      if (!searchQuery.trim()) return COUNTRIES;
      const q = searchQuery.trim().toLowerCase();
      return COUNTRIES.filter(
        (c) =>
          c.nameEn.toLowerCase().includes(q) ||
          c.nameAr.toLowerCase().includes(q) ||
          c.dialCode.includes(q) ||
          c.code.toLowerCase().includes(q),
      );
    }, [searchQuery]);

    const [dynamicMaxHeight, setDynamicMaxHeight] = useState<number>(260);

    // Intelligent positioning: always prefers opening downwards
    // Never flips upwards unless space below is virtually zero (< 60px) and space above is abundant (> 260px)
    useEffect(() => {
      if (!isDropdownOpen) {
        setSearchQuery('');
        setHighlightedIndex(-1);
        return;
      }

      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom - 16;
        const spaceAbove = rect.top - 16;
        const shouldFlip = spaceBelow < 60 && spaceAbove > 260;
        setOpenUpwards(shouldFlip);
        const available = shouldFlip ? spaceAbove : spaceBelow;
        setDynamicMaxHeight(Math.max(160, Math.min(280, available)));

        // If opening downwards and space below is tight (< 180px),
        // smoothly scroll slightly to comfortably reveal country list
        if (!shouldFlip && spaceBelow < 180 && typeof window !== 'undefined') {
          window.scrollBy({ top: Math.min(160, 200 - spaceBelow), behavior: 'smooth' });
        }
      }
    }, [isDropdownOpen]);

    // Click outside listener
    useEffect(() => {
      if (!isDropdownOpen) return;

      const handleClickOutside = (event: MouseEvent | TouchEvent) => {
        if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
          setIsDropdownOpen(false);
        }
      };

      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('touchstart', handleClickOutside);
      };
    }, [isDropdownOpen]);

    // Auto-scroll highlighted country into view
    useEffect(() => {
      if (highlightedIndex >= 0 && listboxRef.current) {
        const items = listboxRef.current.querySelectorAll<HTMLElement>('[role="option"]');
        const target = items[highlightedIndex];
        if (target) {
          target.scrollIntoView({ block: 'nearest' });
        }
      }
    }, [highlightedIndex]);

    const emitChange = (country: Country, num: string) => {
      const fullValue = formatFullPhone(country, num);
      if (onChange) {
        const syntheticEvent = {
          target: { value: fullValue, name: name || id || '' },
          currentTarget: { value: fullValue, name: name || id || '' },
          persist: () => {},
          preventDefault: () => {},
          stopPropagation: () => {},
        } as unknown as React.ChangeEvent<HTMLInputElement>;
        onChange(syntheticEvent);
      }
    };

    const handleSelectCountry = (country: Country) => {
      setSelectedCountry(country);
      setIsDropdownOpen(false);
      setSearchQuery('');
      emitChange(country, localNumber);
      if (onCountryChange) {
        onCountryChange(country);
      }
      numberInputRef.current?.focus();
    };

    const handleNumberChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const val = event.target.value;
      let activeCountry = selectedCountry;
      if (val.trim().startsWith('+')) {
        const parsed = parsePhoneNumber(val, selectedCountry.code);
        if (parsed.country.code !== selectedCountry.code) {
          activeCountry = parsed.country;
          setSelectedCountry(parsed.country);
          if (onCountryChange) {
            onCountryChange(parsed.country);
          }
        }
      }
      setLocalNumber(val);
      emitChange(activeCountry, val);
    };

    const handleKeyDown = (event: React.KeyboardEvent) => {
      if (disabled) return;

      if (!isDropdownOpen) {
        if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setIsDropdownOpen(true);
        }
        return;
      }

      switch (event.key) {
        case 'ArrowDown': {
          event.preventDefault();
          setHighlightedIndex((prev) => (prev + 1 >= filteredCountries.length ? 0 : prev + 1));
          break;
        }
        case 'ArrowUp': {
          event.preventDefault();
          setHighlightedIndex((prev) => (prev - 1 < 0 ? filteredCountries.length - 1 : prev - 1));
          break;
        }
        case 'Enter': {
          event.preventDefault();
          if (highlightedIndex >= 0 && highlightedIndex < filteredCountries.length) {
            handleSelectCountry(filteredCountries[highlightedIndex]);
          }
          break;
        }
        case 'Escape': {
          event.preventDefault();
          setIsDropdownOpen(false);
          triggerButtonRef.current?.focus();
          break;
        }
        case 'Tab': {
          setIsDropdownOpen(false);
          break;
        }
      }
    };

    return (
      <div
        ref={containerRef}
        className={cn(
          'ui-field space-y-1 relative',
          isDropdownOpen ? 'z-50' : 'z-10',
          isRTL && 'rtl-safe-field',
          className,
        )}
      >
        {label && (
          <label
            htmlFor={id}
            className={cn(
              'ui-field-label block text-sm font-medium text-gray-700 dark:text-gray-300',
              isRTL && 'text-right',
            )}
          >
            {label}
          </label>
        )}

        {/* Unified Input Card */}
        <div
          dir={direction}
          className={cn(
            'ui-field-control relative flex items-center w-full rounded-2xl h-12 px-3 py-1.5 shadow-sm transition-all duration-200',
            'bg-slate-50 dark:bg-gray-800 border border-gray-200/80 dark:border-gray-700/80',
            'hover:border-blue-400/80 dark:hover:border-blue-500/60 hover:bg-white dark:hover:bg-gray-800/90',
            'focus-within:ring-2 focus-within:ring-blue-500/25 focus-within:border-blue-500 focus-within:bg-white dark:focus-within:bg-gray-800',
            isDropdownOpen && 'ring-2 ring-blue-500/25 border-blue-500 bg-white dark:bg-gray-800',
            disabled && 'opacity-50 cursor-not-allowed hover:border-gray-200/80 hover:bg-slate-50',
            error && 'border-red-500 focus-within:ring-red-500/20 focus-within:border-red-500',
          )}
        >
          {/* Country Selector Trigger */}
          <button
            type="button"
            ref={triggerButtonRef}
            disabled={disabled}
            aria-haspopup="listbox"
            aria-expanded={isDropdownOpen}
            onClick={() => {
              if (!disabled) setIsDropdownOpen((prev) => !prev);
            }}
            onKeyDown={handleKeyDown}
            className={cn(
              'flex items-center gap-2 py-1 px-1.5 rounded-xl transition-all duration-150 cursor-pointer select-none shrink-0',
              'hover:bg-gray-100/80 dark:hover:bg-gray-700/60',
              disabled && 'cursor-not-allowed hover:bg-transparent',
            )}
            title={isRTL ? selectedCountry.nameAr : selectedCountry.nameEn}
          >
            <Phone className="h-4 w-4 text-gray-400 shrink-0" />

            {/* Circular Flag */}
            <div className="w-5 h-5 rounded-full overflow-hidden shrink-0 shadow-xs border border-gray-100 dark:border-gray-700 bg-gray-100 flex items-center justify-center">
              <img
                src={`https://flagcdn.com/w40/${selectedCountry.code.toLowerCase()}.png`}
                alt={selectedCountry.nameEn}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>

            {/* Dial Code Badge */}
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-2 py-0.5 rounded-lg font-mono">
              {selectedCountry.dialCode}
            </span>

            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 text-gray-400 dark:text-gray-500 transition-transform duration-200',
                isDropdownOpen && 'rotate-180 text-blue-500',
              )}
            />
          </button>

          {/* Divider */}
          <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 mx-2 shrink-0" />

          {/* Phone Number Text Input */}
          <input
            ref={numberInputRef}
            id={id}
            name={name}
            type="tel"
            disabled={disabled}
            required={required}
            maxLength={maxLength}
            value={localNumber}
            onChange={handleNumberChange}
            onBlur={onBlur}
            onFocus={onFocus}
            placeholder={placeholder || (isRTL ? 'رقم الهاتف...' : 'Phone number...')}
            dir="ltr"
            className={cn(
              'w-full h-full bg-transparent border-0 px-1 py-1 text-sm font-medium text-gray-900 dark:text-white',
              'placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none tracking-wide',
              isRTL ? 'text-right' : 'text-left',
            )}
          />

          {/* Clear Number Button if text present */}
          {localNumber && !disabled && (
            <button
              type="button"
              onClick={() => {
                setLocalNumber('');
                emitChange(selectedCountry, '');
                numberInputRef.current?.focus();
              }}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1 shrink-0 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          {/* Dropdown Menu Popup for Countries */}
          {isDropdownOpen && (
            <div
              dir={direction}
              style={{ zIndex: 100 }}
              className={cn(
                'absolute w-[320px] sm:w-[360px] max-w-[calc(100vw-2rem)]',
                isRTL ? 'right-0' : 'left-0',
                openUpwards ? 'bottom-full mb-2 origin-bottom' : 'top-full mt-2 origin-top',
                'rounded-2xl border border-gray-100 dark:border-gray-800',
                'bg-white dark:bg-gray-900 shadow-[0_12px_36px_-6px_rgba(0,0,0,0.15)] dark:shadow-[0_20px_50px_-10px_rgba(0,0,0,0.7)]',
                'overflow-hidden transition-all duration-150 animate-in fade-in-0 zoom-in-95',
              )}
            >
              {/* Search Header */}
              <div className="p-2.5 border-b border-gray-100 dark:border-gray-800 bg-slate-50/70 dark:bg-gray-800/40">
                <div className="relative">
                  <Search
                    className={cn(
                      'absolute top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400',
                      isRTL ? 'right-3' : 'left-3',
                    )}
                  />
                  <input
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isRTL ? 'ابحث بالدولة أو رمز الاتصال…' : 'Search country or dial code…'
                    }
                    className={cn(
                      'w-full h-9 text-xs rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700',
                      'text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500',
                      'transition-all duration-150',
                      isRTL ? 'pr-9 pl-8 text-right' : 'pl-9 pr-8 text-left',
                    )}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={handleKeyDown}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSearchQuery('');
                      }}
                      className={cn(
                        'absolute top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1',
                        isRTL ? 'left-2' : 'right-2',
                      )}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Countries Scrollable List */}
              <div
                ref={listboxRef}
                role="listbox"
                aria-label={label || 'Countries'}
                style={{ maxHeight: `${dynamicMaxHeight}px` }}
                className="overflow-y-auto custom-dropdown-scrollbar p-1.5 space-y-0.5"
              >
                {filteredCountries.length === 0 ? (
                  <div className="py-6 text-center text-xs text-gray-400 dark:text-gray-500 font-medium">
                    {isRTL ? 'لا توجد دولة مطابقة للبحث' : 'No matching countries'}
                  </div>
                ) : (
                  filteredCountries.map((country, index) => {
                    const isSelected = country.code === selectedCountry.code;
                    const isHighlighted = index === highlightedIndex;

                    return (
                      <div
                        key={country.code}
                        role="option"
                        aria-selected={isSelected}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectCountry(country);
                        }}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        className={cn(
                          'group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all duration-150 select-none cursor-pointer',
                          isSelected
                            ? 'bg-blue-50/90 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-semibold shadow-xs'
                            : 'text-gray-700 dark:text-gray-200 hover:bg-blue-50/60 dark:hover:bg-blue-950/30 hover:text-blue-600 dark:hover:text-blue-400 font-medium',
                          isHighlighted &&
                            !isSelected &&
                            'bg-slate-100 dark:bg-gray-800/80 text-blue-600',
                          isRTL ? 'flex-row-reverse text-right' : 'text-left',
                        )}
                      >
                        {/* Circular Flag */}
                        <div className="w-5 h-5 rounded-full overflow-hidden shrink-0 shadow-xs border border-gray-100 dark:border-gray-700 bg-gray-100 flex items-center justify-center">
                          <img
                            src={`https://flagcdn.com/w40/${country.code.toLowerCase()}.png`}
                            alt={country.nameEn}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        </div>

                        {/* Country Name */}
                        <span className="truncate flex-1 font-medium">
                          {isRTL ? country.nameAr : country.nameEn}
                        </span>

                        {/* Dial Code on the right */}
                        <span className="text-xs font-mono font-semibold text-gray-500 dark:text-gray-400 shrink-0">
                          {country.dialCode}
                        </span>

                        {/* Checkmark for active country */}
                        {isSelected && (
                          <Check className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {error && (
          <p
            className={cn(
              'ui-field-message text-sm text-red-600 dark:text-red-400',
              isRTL && 'text-right',
            )}
          >
            {error}
          </p>
        )}
      </div>
    );
  },
);

PhoneInput.displayName = 'PhoneInput';
