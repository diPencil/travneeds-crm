import React, {
  useState,
  useRef,
  useEffect,
  useMemo,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { ChevronDown, Check, Search, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useLocale } from '../../localization/useLocale';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label?: string;
  error?: string;
  placeholder?: string;
  children: React.ReactNode;
  searchable?: boolean;
  wrapperClassName?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      error,
      className,
      wrapperClassName,
      children,
      searchable,
      disabled,
      value,
      defaultValue,
      onChange,
      id,
      name,
      required,
      placeholder,
      ...props
    },
    forwardedRef,
  ) => {
    const { direction, isRTL } = useLocale();
    const [isOpen, setIsOpen] = useState(false);
    const [openUpwards, setOpenUpwards] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(-1);

    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const listboxRef = useRef<HTMLDivElement>(null);
    const internalSelectRef = useRef<HTMLSelectElement>(null);

    useImperativeHandle(forwardedRef, () => internalSelectRef.current as HTMLSelectElement);

    // Extract options from children (supports option, optgroup, fragments, nested)
    const options = useMemo(() => {
      const items: SelectOption[] = [];

      const extract = (nodes: React.ReactNode) => {
        React.Children.forEach(nodes, (child) => {
          if (!React.isValidElement(child)) return;

          if (child.type === 'option') {
            const optionProps = child.props as React.OptionHTMLAttributes<HTMLOptionElement>;
            let text = '';
            if (
              typeof optionProps.children === 'string' ||
              typeof optionProps.children === 'number'
            ) {
              text = String(optionProps.children);
            } else if (Array.isArray(optionProps.children)) {
              text = optionProps.children
                .map((c: unknown) =>
                  typeof c === 'string' || typeof c === 'number' ? String(c) : '',
                )
                .join('');
            } else if (optionProps.label) {
              text = String(optionProps.label);
            }
            const val = optionProps.value !== undefined ? String(optionProps.value) : text;
            items.push({
              value: val,
              label: text || val,
              disabled: Boolean(optionProps.disabled),
            });
          } else if (
            child.props &&
            typeof child.props === 'object' &&
            'children' in child.props &&
            child.props.children
          ) {
            extract(child.props.children as React.ReactNode);
          }
        });
      };

      extract(children);
      return items;
    }, [children]);

    // Handle controlled vs uncontrolled value
    const [internalValue, setInternalValue] = useState<string>(() => {
      if (defaultValue !== undefined) return String(defaultValue);
      return '';
    });

    const isControlled = value !== undefined;
    const currentValue = isControlled ? String(value) : internalValue;

    // Find active selected option
    const selectedOption = useMemo(() => {
      return options.find((opt) => opt.value === currentValue);
    }, [options, currentValue]);

    const displayLabel = selectedOption
      ? selectedOption.label
      : placeholder || (options.length > 0 && currentValue === '' ? options[0].label : '—');

    // Filter options if searchable (only auto-enable for long lists with > 10 options)
    const isSearchActive = searchable ?? options.length > 10;
    const filteredOptions = useMemo(() => {
      if (!isSearchActive || !searchQuery.trim()) return options;
      const q = searchQuery.trim().toLowerCase();
      return options.filter(
        (opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q),
      );
    }, [options, searchQuery, isSearchActive]);

    const [dynamicMaxHeight, setDynamicMaxHeight] = useState<number>(240);

    // Intelligent positioning: always prefers opening downwards
    // Never flips upwards unless space below is virtually zero (< 60px) and space above is abundant (> 260px)
    useEffect(() => {
      if (!isOpen) {
        setSearchQuery('');
        setHighlightedIndex(-1);
        return;
      }

      if (triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom - 16;
        const spaceAbove = rect.top - 16;

        const shouldFlip = spaceBelow < 60 && spaceAbove > 260;
        setOpenUpwards(shouldFlip);

        const available = shouldFlip ? spaceAbove : spaceBelow;
        setDynamicMaxHeight(Math.max(140, Math.min(260, available)));

        // If opening downwards and space below is tight in the viewport (< 180px),
        // smoothly scroll slightly so the options are visible with zero overlap above
        if (!shouldFlip && spaceBelow < 180 && typeof window !== 'undefined') {
          window.scrollBy({ top: Math.min(160, 200 - spaceBelow), behavior: 'smooth' });
        }
      }
    }, [isOpen]);

    // Click outside to close
    useEffect(() => {
      if (!isOpen) return;

      const handleClickOutside = (event: MouseEvent | TouchEvent) => {
        if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
          setIsOpen(false);
        }
      };

      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);

      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('touchstart', handleClickOutside);
      };
    }, [isOpen]);

    // Auto-scroll highlighted option into view
    useEffect(() => {
      if (highlightedIndex >= 0 && listboxRef.current) {
        const items = listboxRef.current.querySelectorAll<HTMLElement>('[role="option"]');
        const target = items[highlightedIndex];
        if (target) {
          target.scrollIntoView({ block: 'nearest' });
        }
      }
    }, [highlightedIndex]);

    const handleSelect = (val: string) => {
      if (!isControlled) {
        setInternalValue(val);
      }

      if (internalSelectRef.current) {
        internalSelectRef.current.value = val;
      }
      if (!isControlled) {
        setInternalValue(val);
      }

      if (onChange) {
        const syntheticEvent = {
          target: { value: val, name: name || id || '' },
          currentTarget: { value: val, name: name || id || '' },
          persist: () => {},
          preventDefault: () => {},
          stopPropagation: () => {},
        } as unknown as React.ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }

      setIsOpen(false);
      setSearchQuery('');
      triggerRef.current?.focus();
    };

    const handleKeyDown = (event: React.KeyboardEvent) => {
      if (disabled) return;

      if (!isOpen) {
        if (
          event.key === 'ArrowDown' ||
          event.key === 'ArrowUp' ||
          event.key === 'Enter' ||
          event.key === ' '
        ) {
          event.preventDefault();
          setIsOpen(true);
        }
        return;
      }

      switch (event.key) {
        case 'ArrowDown': {
          event.preventDefault();
          setHighlightedIndex((prev) => {
            const next = prev + 1;
            return next >= filteredOptions.length ? 0 : next;
          });
          break;
        }
        case 'ArrowUp': {
          event.preventDefault();
          setHighlightedIndex((prev) => {
            const next = prev - 1;
            return next < 0 ? filteredOptions.length - 1 : next;
          });
          break;
        }
        case 'Enter': {
          event.preventDefault();
          if (highlightedIndex >= 0 && highlightedIndex < filteredOptions.length) {
            const opt = filteredOptions[highlightedIndex];
            if (!opt.disabled) handleSelect(opt.value);
          }
          break;
        }
        case 'Escape': {
          event.preventDefault();
          setIsOpen(false);
          triggerRef.current?.focus();
          break;
        }
        case 'Tab': {
          setIsOpen(false);
          break;
        }
      }
    };

    return (
      <div
        ref={containerRef}
        className={cn(
          'ui-field space-y-1 relative',
          isOpen ? 'z-50' : 'z-10',
          isRTL && 'rtl-safe-field',
          wrapperClassName,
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

        {/* Hidden native select for form serialization, accessibility and tests */}
        <select
          ref={internalSelectRef}
          id={id}
          name={name}
          value={currentValue}
          required={required}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only pointer-events-none absolute h-0 w-0 opacity-0"
          onChange={(e) => {
            if (!isControlled) setInternalValue(e.target.value);
            if (onChange) onChange(e);
          }}
          {...props}
        >
          {children}
        </select>

        {/* Custom Dropdown Trigger */}
        <div className="relative">
          <button
            type="button"
            ref={triggerRef}
            id={id ? `${id}-trigger` : undefined}
            disabled={disabled}
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            dir={direction}
            onClick={() => {
              if (!disabled) setIsOpen((prev) => !prev);
            }}
            onKeyDown={handleKeyDown}
            className={cn(
              'ui-field-control relative flex w-full items-center justify-between gap-3 rounded-2xl h-12 px-4 py-2 text-sm font-medium shadow-sm transition-all duration-200 cursor-pointer select-none',
              'bg-slate-50 dark:bg-gray-800 text-gray-900 dark:text-white',
              'border border-gray-200/80 dark:border-gray-700/80',
              'hover:border-blue-400/80 dark:hover:border-blue-500/60 hover:bg-white dark:hover:bg-gray-800/90',
              'focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500',
              isOpen &&
                'ring-2 ring-blue-500/25 border-blue-500 dark:border-blue-400 bg-white dark:bg-gray-800 shadow-md',
              disabled &&
                'opacity-50 cursor-not-allowed hover:border-gray-200/80 hover:bg-slate-50 dark:hover:bg-gray-800',
              error && 'border-red-500 focus:ring-red-500/20 focus:border-red-500',
              isRTL ? 'text-right flex-row-reverse' : 'text-left',
              className,
            )}
          >
            <span
              className={cn(
                'truncate flex-1',
                !currentValue && options.some((o) => o.value === '')
                  ? 'text-gray-900 dark:text-white'
                  : '',
                !selectedOption && 'text-gray-400 dark:text-gray-500',
              )}
            >
              {displayLabel}
            </span>
            <ChevronDown
              className={cn(
                'h-4 w-4 shrink-0 text-gray-400 dark:text-gray-500 transition-transform duration-200',
                isOpen && 'rotate-180 text-blue-500 dark:text-blue-400',
              )}
            />
          </button>

          {/* Dropdown Menu Popup */}
          {isOpen && (
            <div
              dir={direction}
              style={{ zIndex: 100 }}
              className={cn(
                'absolute left-0 right-0 min-w-full',
                openUpwards ? 'bottom-full mb-1.5 origin-bottom' : 'top-full mt-1.5 origin-top',
                'rounded-2xl border border-gray-100 dark:border-gray-800',
                'bg-white dark:bg-gray-900 shadow-[0_12px_36px_-6px_rgba(0,0,0,0.14),0_4px_12px_-2px_rgba(0,0,0,0.06)] dark:shadow-[0_16px_40px_-6px_rgba(0,0,0,0.7)]',
                'overflow-hidden transition-all duration-150',
              )}
            >
              {/* Search Filter Header (auto enabled when options > 6 or explicitly set) */}
              {isSearchActive && (
                <div className="p-2 border-b border-gray-100 dark:border-gray-800 bg-slate-50/70 dark:bg-gray-800/40">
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
                      placeholder={isRTL ? 'بحث في الخيارات…' : 'Search options…'}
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
              )}

              {/* Options Scrollable List with custom royal blue scrollbar */}
              <div
                ref={listboxRef}
                role="listbox"
                aria-label={label || (props['aria-label'] as string)}
                style={{ maxHeight: `${dynamicMaxHeight}px` }}
                className="overflow-y-auto custom-dropdown-scrollbar p-1.5 space-y-0.5"
              >
                {filteredOptions.length === 0 ? (
                  <div className="py-5 text-center text-xs text-gray-400 dark:text-gray-500 font-medium">
                    {isRTL ? 'لا توجد نتائج مطابقة' : 'No matching results'}
                  </div>
                ) : (
                  filteredOptions.map((opt, index) => {
                    const isSelected = opt.value === currentValue;
                    const isHighlighted = index === highlightedIndex;

                    return (
                      <div
                        key={`${opt.value}-${index}`}
                        role="option"
                        aria-selected={isSelected}
                        aria-disabled={opt.disabled}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!opt.disabled) handleSelect(opt.value);
                        }}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        className={cn(
                          'group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition-all duration-150 select-none cursor-pointer',
                          isRTL ? 'text-right flex-row-reverse' : 'text-left',
                          isSelected
                            ? 'bg-blue-50/90 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 font-semibold shadow-xs'
                            : 'text-gray-700 dark:text-gray-200 hover:bg-blue-50/60 dark:hover:bg-blue-950/30 hover:text-blue-600 dark:hover:text-blue-400 font-medium',
                          isHighlighted &&
                            !isSelected &&
                            'bg-slate-100 dark:bg-gray-800/80 text-blue-600 dark:text-blue-400',
                          opt.disabled &&
                            'opacity-40 cursor-not-allowed hover:bg-transparent hover:text-gray-400',
                        )}
                      >
                        <span className="truncate flex-1">{opt.label}</span>
                        {isSelected && (
                          <Check
                            className={cn(
                              'h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400',
                              isRTL ? 'mr-2' : 'ml-2',
                            )}
                          />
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

Select.displayName = 'Select';
