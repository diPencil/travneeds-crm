import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar as CalendarIcon,
  Clock,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  Check,
} from 'lucide-react';
import { cn } from '../../utils/cn';
import { useLocale } from '../../localization/useLocale';

export interface DateTimePickerProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'size'
> {
  label?: string;
  error?: string;
  type?: string;
}

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_NAMES_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const DAY_NAMES_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const DAY_NAMES_AR = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

const pad2 = (n: number) => String(n).padStart(2, '0');

interface ParsedDateTime {
  year: number;
  month: number; // 0-11
  day: number; // 1-31
  hour24: number; // 0-23
  minute: number; // 0-59
}

function parseValueString(val: string): ParsedDateTime | null {
  if (!val || typeof val !== 'string') return null;
  const match = val.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!match) return null;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const day = parseInt(match[3], 10);
  const hour24 = match[4] !== undefined ? parseInt(match[4], 10) : 12;
  const minute = match[5] !== undefined ? parseInt(match[5], 10) : 0;
  if (isNaN(year) || isNaN(month) || isNaN(day)) return null;
  return { year, month, day, hour24, minute };
}

function formatValueString(parsed: ParsedDateTime, isDateTime: boolean): string {
  const { year, month, day, hour24, minute } = parsed;
  const datePart = `${year}-${pad2(month + 1)}-${pad2(day)}`;
  if (!isDateTime) return datePart;
  return `${datePart}T${pad2(hour24)}:${pad2(minute)}`;
}

export const DateTimePicker = forwardRef<HTMLInputElement, DateTimePickerProps>(
  (
    {
      id,
      name,
      label,
      error,
      className,
      type = 'datetime-local',
      value,
      defaultValue,
      onChange,
      onBlur,
      onFocus,
      disabled,
      required,
      placeholder,
      ...props
    },
    forwardedRef,
  ) => {
    const { isRTL, direction } = useLocale();
    const isDateTime = type === 'datetime-local';
    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const internalInputRef = useRef<HTMLInputElement>(null);

    useImperativeHandle(forwardedRef, () => internalInputRef.current as HTMLInputElement);

    const [isOpen, setIsOpen] = useState(false);
    const isControlled = value !== undefined;
    const [internalValue, setInternalValue] = useState<string>(() => {
      if (defaultValue !== undefined) return String(defaultValue);
      return '';
    });

    const rawValue = isControlled ? String(value || '') : internalValue;
    const parsedValue = useMemo(() => parseValueString(rawValue), [rawValue]);

    // Calendar view state (which month/year is currently being viewed)
    const now = useMemo(() => new Date(), []);
    const [viewYear, setViewYear] = useState<number>(() => parsedValue?.year ?? now.getFullYear());
    const [viewMonth, setViewMonth] = useState<number>(() => parsedValue?.month ?? now.getMonth());

    // Year dropdown state
    const [isYearDropdownOpen, setIsYearDropdownOpen] = useState(false);
    const yearDropdownRef = useRef<HTMLDivElement>(null);
    const selectedYearButtonRef = useRef<HTMLButtonElement>(null);

    const yearsList = useMemo(() => {
      const currentYear = new Date().getFullYear();
      const start = Math.min(1940, currentYear - 80);
      const end = Math.max(2050, currentYear + 30);
      const list: number[] = [];
      for (let y = start; y <= end; y++) {
        list.push(y);
      }
      return list;
    }, []);

    // Auto-scroll selected year into view when dropdown opens
    useEffect(() => {
      if (isYearDropdownOpen && selectedYearButtonRef.current) {
        selectedYearButtonRef.current.scrollIntoView({
          block: 'center',
          behavior: 'auto',
        });
      }
    }, [isYearDropdownOpen]);

    // Close year dropdown on outside click
    useEffect(() => {
      if (!isYearDropdownOpen) return;
      const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
        if (yearDropdownRef.current && !yearDropdownRef.current.contains(event.target as Node)) {
          setIsYearDropdownOpen(false);
        }
      };
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('touchstart', handleOutsideClick);
      return () => {
        document.removeEventListener('mousedown', handleOutsideClick);
        document.removeEventListener('touchstart', handleOutsideClick);
      };
    }, [isYearDropdownOpen]);

    const popoverRef = useRef<HTMLDivElement>(null);
    const [coords, setCoords] = useState<{
      top: number;
      left: number;
      width: number;
      openUpward: boolean;
    }>({
      top: 0,
      left: 0,
      width: 340,
      openUpward: false,
    });

    const updatePosition = useCallback(() => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();

      // If trigger is detached or scrolled out of view, close
      if (rect.width === 0 && rect.height === 0) return;
      if (rect.bottom < -40 || rect.top > window.innerHeight + 40) {
        setIsOpen(false);
        return;
      }

      const popoverEl = popoverRef.current;
      const isWideScreen = window.innerWidth >= 640;
      const targetWidth = isDateTime && isWideScreen ? 540 : 340;
      const popoverWidth = Math.min(targetWidth, window.innerWidth - 16);
      const popoverHeight = popoverEl?.offsetHeight || (isDateTime ? 400 : 360);

      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUp = spaceBelow < popoverHeight + 12 && spaceAbove > spaceBelow;

      let top = openUp ? rect.top - popoverHeight - 6 : rect.bottom + 6;
      top = Math.max(8, Math.min(window.innerHeight - popoverHeight - 8, top));

      let left = isRTL ? rect.right - popoverWidth : rect.left;
      left = Math.max(8, Math.min(window.innerWidth - popoverWidth - 8, left));

      setCoords({
        top,
        left,
        width: popoverWidth,
        openUpward: openUp,
      });
    }, [isDateTime, isRTL]);

    useLayoutEffect(() => {
      if (!isOpen) {
        setIsYearDropdownOpen(false);
        return;
      }

      updatePosition();

      window.addEventListener('scroll', updatePosition, true);
      window.addEventListener('resize', updatePosition);

      let ro: ResizeObserver | null = null;
      if (popoverRef.current) {
        ro = new ResizeObserver(() => {
          updatePosition();
        });
        ro.observe(popoverRef.current);
      }

      return () => {
        window.removeEventListener('scroll', updatePosition, true);
        window.removeEventListener('resize', updatePosition);
        ro?.disconnect();
      };
    }, [isOpen, updatePosition]);

    // Draft hour & minute for time picker
    const [draftHour12, setDraftHour12] = useState<number>(() => {
      const h24 = parsedValue?.hour24 ?? 9;
      const h12 = h24 % 12;
      return h12 === 0 ? 12 : h12;
    });
    const [draftMinute, setDraftMinute] = useState<number>(() => {
      return parsedValue?.minute ?? 0;
    });
    const [draftAmPm, setDraftAmPm] = useState<'AM' | 'PM'>(() => {
      return (parsedValue?.hour24 ?? 9) >= 12 ? 'PM' : 'AM';
    });

    // Sync draft states when value changes externally
    useEffect(() => {
      if (parsedValue) {
        setViewYear(parsedValue.year);
        setViewMonth(parsedValue.month);
        const h12 = parsedValue.hour24 % 12;
        setDraftHour12(h12 === 0 ? 12 : h12);
        setDraftMinute(parsedValue.minute);
        setDraftAmPm(parsedValue.hour24 >= 12 ? 'PM' : 'AM');
      }
    }, [parsedValue]);

    // Outside click & pointer detection with portal
    useEffect(() => {
      if (!isOpen) return;

      const handlePointerDown = (event: MouseEvent | TouchEvent) => {
        const target = event.target as Node;
        if (containerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
          return;
        }
        setIsOpen(false);
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          setIsOpen(false);
          triggerRef.current?.focus();
        }
      };

      document.addEventListener('mousedown', handlePointerDown);
      document.addEventListener('touchstart', handlePointerDown);
      document.addEventListener('keydown', handleKeyDown);

      return () => {
        document.removeEventListener('mousedown', handlePointerDown);
        document.removeEventListener('touchstart', handlePointerDown);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }, [isOpen]);

    // Emit change helper
    const emitChange = (newVal: string) => {
      if (!isControlled) {
        setInternalValue(newVal);
      }
      if (internalInputRef.current) {
        internalInputRef.current.value = newVal;
        const nativeEvent = new Event('change', { bubbles: true });
        internalInputRef.current.dispatchEvent(nativeEvent);
      }
      if (onChange) {
        const syntheticEvent = {
          target: { value: newVal, name: name || id || '' },
          currentTarget: { value: newVal, name: name || id || '' },
          persist: () => {},
          preventDefault: () => {},
          stopPropagation: () => {},
        } as unknown as React.ChangeEvent<HTMLInputElement>;
        onChange(syntheticEvent);
      }
    };

    // Calculate calendar days
    const calendarDays = useMemo(() => {
      const days: {
        date: Date;
        dayNum: number;
        isCurrentMonth: boolean;
        isToday: boolean;
        isSelected: boolean;
        parsedDate: { year: number; month: number; day: number };
      }[] = [];

      const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

      // Pad previous month days
      for (let i = firstDayOfMonth - 1; i >= 0; i--) {
        const dayNum = daysInPrevMonth - i;
        const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
        const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
        const date = new Date(prevYear, prevMonth, dayNum);
        days.push({
          date,
          dayNum,
          isCurrentMonth: false,
          isToday: false,
          isSelected:
            parsedValue !== null &&
            parsedValue.year === prevYear &&
            parsedValue.month === prevMonth &&
            parsedValue.day === dayNum,
          parsedDate: { year: prevYear, month: prevMonth, day: dayNum },
        });
      }

      // Current month days
      const todayYear = now.getFullYear();
      const todayMonth = now.getMonth();
      const todayDay = now.getDate();

      for (let i = 1; i <= daysInMonth; i++) {
        const date = new Date(viewYear, viewMonth, i);
        const isToday = todayYear === viewYear && todayMonth === viewMonth && todayDay === i;
        const isSelected =
          parsedValue !== null &&
          parsedValue.year === viewYear &&
          parsedValue.month === viewMonth &&
          parsedValue.day === i;

        days.push({
          date,
          dayNum: i,
          isCurrentMonth: true,
          isToday,
          isSelected,
          parsedDate: { year: viewYear, month: viewMonth, day: i },
        });
      }

      // Pad next month days to 42 cells total (6 full weeks)
      const remaining = 42 - days.length;
      for (let i = 1; i <= remaining; i++) {
        const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
        const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
        const date = new Date(nextYear, nextMonth, i);
        days.push({
          date,
          dayNum: i,
          isCurrentMonth: false,
          isToday: false,
          isSelected:
            parsedValue !== null &&
            parsedValue.year === nextYear &&
            parsedValue.month === nextMonth &&
            parsedValue.day === i,
          parsedDate: { year: nextYear, month: nextMonth, day: i },
        });
      }

      return days;
    }, [viewYear, viewMonth, parsedValue, now]);

    // Handle day selection
    const handleSelectDay = (dayItem: (typeof calendarDays)[0]) => {
      const { year, month, day } = dayItem.parsedDate;
      let hour24 = 12;
      let minute = 0;

      if (isDateTime) {
        let h = draftHour12 % 12;
        if (draftAmPm === 'PM') h += 12;
        hour24 = h;
        minute = draftMinute;
      }

      const formatted = formatValueString({ year, month, day, hour24, minute }, isDateTime);
      emitChange(formatted);
      if (!isDateTime) {
        setIsOpen(false);
      }
    };

    // Handle time change
    const updateTime = (h12: number, min: number, ampm: 'AM' | 'PM') => {
      setDraftHour12(h12);
      setDraftMinute(min);
      setDraftAmPm(ampm);

      if (parsedValue) {
        let hour24 = h12 % 12;
        if (ampm === 'PM') hour24 += 12;
        const formatted = formatValueString(
          {
            year: parsedValue.year,
            month: parsedValue.month,
            day: parsedValue.day,
            hour24,
            minute: min,
          },
          isDateTime,
        );
        emitChange(formatted);
      }
    };

    // Set to now/today
    const handleSetNow = () => {
      const current = new Date();
      const year = current.getFullYear();
      const month = current.getMonth();
      const day = current.getDate();
      const hour24 = current.getHours();
      const minute = current.getMinutes();

      setViewYear(year);
      setViewMonth(month);
      const h12 = hour24 % 12;
      setDraftHour12(h12 === 0 ? 12 : h12);
      setDraftMinute(minute);
      setDraftAmPm(hour24 >= 12 ? 'PM' : 'AM');

      const formatted = formatValueString({ year, month, day, hour24, minute }, isDateTime);
      emitChange(formatted);
      if (!isDateTime) setIsOpen(false);
    };

    // Clear value
    const handleClear = (e?: React.MouseEvent) => {
      e?.stopPropagation();
      emitChange('');
    };

    // Handle year selection from dropdown
    const handleSelectYear = (year: number) => {
      setViewYear(year);
      setIsYearDropdownOpen(false);
      if (parsedValue) {
        const maxDays = new Date(year, parsedValue.month + 1, 0).getDate();
        const safeDay = Math.min(parsedValue.day, maxDays);
        const formatted = formatValueString(
          {
            year,
            month: parsedValue.month,
            day: safeDay,
            hour24: parsedValue.hour24,
            minute: parsedValue.minute,
          },
          isDateTime,
        );
        emitChange(formatted);
      }
    };

    // Month navigation
    const prevMonth = (e: React.MouseEvent) => {
      e.stopPropagation();
      setIsYearDropdownOpen(false);
      if (viewMonth === 0) {
        setViewMonth(11);
        setViewYear((y) => y - 1);
      } else {
        setViewMonth((m) => m - 1);
      }
    };

    const nextMonth = (e: React.MouseEvent) => {
      e.stopPropagation();
      setIsYearDropdownOpen(false);
      if (viewMonth === 11) {
        setViewMonth(0);
        setViewYear((y) => y + 1);
      } else {
        setViewMonth((m) => m + 1);
      }
    };

    // Formatted label for display
    const displayLabel = useMemo(() => {
      if (!parsedValue) return '';
      const monthName = isRTL
        ? MONTH_NAMES_AR[parsedValue.month]
        : MONTH_NAMES_EN[parsedValue.month];
      const dateStr = `${parsedValue.day} ${monthName} ${parsedValue.year}`;
      if (!isDateTime) return dateStr;

      let h12 = parsedValue.hour24 % 12;
      if (h12 === 0) h12 = 12;
      const ampm = parsedValue.hour24 >= 12 ? (isRTL ? 'م' : 'PM') : isRTL ? 'ص' : 'AM';
      return `${dateStr} • ${pad2(h12)}:${pad2(parsedValue.minute)} ${ampm}`;
    }, [parsedValue, isDateTime, isRTL]);

    const monthLabel = isRTL ? MONTH_NAMES_AR[viewMonth] : MONTH_NAMES_EN[viewMonth];
    const dayNames = isRTL ? DAY_NAMES_AR : DAY_NAMES_EN;

    // Available minutes for fast picking: 00 to 55 by 5s
    const minuteOptions = useMemo(() => {
      const arr: number[] = [];
      for (let i = 0; i < 60; i += 5) arr.push(i);
      return arr;
    }, []);

    // Available hours: 1 to 12
    const hourOptions = useMemo(() => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], []);

    return (
      <div
        ref={containerRef}
        className={cn(
          'ui-field space-y-1 relative',
          isOpen ? 'z-50' : 'z-10',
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

        {/* Hidden Native Input */}
        <input
          ref={internalInputRef}
          id={id}
          name={name}
          type={type}
          value={rawValue}
          required={required}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only pointer-events-none absolute h-0 w-0 opacity-0"
          onChange={(e) => {
            if (!isControlled) setInternalValue(e.target.value);
            if (onChange) onChange(e);
          }}
          onBlur={onBlur}
          onFocus={onFocus}
          {...props}
        />

        {/* Custom Input Trigger */}
        <div className="relative">
          <button
            type="button"
            ref={triggerRef}
            id={id ? `${id}-trigger` : undefined}
            disabled={disabled}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            onClick={() => {
              if (disabled) return;
              if (!isOpen) updatePosition();
              setIsOpen((prev) => !prev);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setIsOpen(false);
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (disabled) return;
                if (!isOpen) updatePosition();
                setIsOpen((prev) => !prev);
              }
            }}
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
            )}
          >
            <div className="flex items-center gap-2.5 truncate flex-1 min-w-0">
              <CalendarIcon className="h-4 w-4 shrink-0 text-blue-500 dark:text-blue-400" />
              {displayLabel ? (
                <span className="truncate text-gray-900 dark:text-white font-medium">
                  {displayLabel}
                </span>
              ) : (
                <span className="text-gray-400 dark:text-gray-500">
                  {placeholder ||
                    (isDateTime
                      ? isRTL
                        ? 'حدد التاريخ والوقت…'
                        : 'Select date & time…'
                      : isRTL
                        ? 'حدد التاريخ…'
                        : 'Select date…')}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {rawValue && !disabled && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={handleClear}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') handleClear();
                  }}
                  className="p-1 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-200/50 dark:hover:bg-gray-700/50 transition-colors"
                  title={isRTL ? 'مسح' : 'Clear'}
                >
                  <X className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
          </button>

          {/* Custom Popover Dropdown via Portal */}
          {isOpen &&
            typeof document !== 'undefined' &&
            createPortal(
              <div
                ref={popoverRef}
                dir={direction}
                style={{
                  position: 'fixed',
                  top: `${coords.top}px`,
                  left: `${coords.left}px`,
                  width: `${coords.width}px`,
                  zIndex: 99999,
                }}
                className={cn(
                  coords.openUpward ? 'origin-bottom' : 'origin-top',
                  'max-w-[calc(100vw-1rem)] max-h-[calc(100vh-1rem)] overflow-y-auto custom-dropdown-scrollbar',
                  'rounded-3xl border border-gray-100 dark:border-gray-800',
                  'bg-white dark:bg-gray-900 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.25)] dark:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)]',
                  'transition-all duration-150 animate-in fade-in-0 zoom-in-95',
                )}
              >
                {/* Header: Month & Year Controls */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800 bg-slate-50/70 dark:bg-gray-800/40">
                  <button
                    type="button"
                    onClick={isRTL ? nextMonth : prevMonth}
                    className="p-1.5 rounded-xl hover:bg-white dark:hover:bg-gray-700/70 text-gray-600 dark:text-gray-300 transition-colors shadow-xs"
                    aria-label="Previous Month"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <div className="flex items-center gap-1.5 text-sm font-bold text-gray-900 dark:text-white">
                    <span>{monthLabel}</span>
                    <div className="relative" ref={yearDropdownRef}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsYearDropdownOpen((prev) => !prev);
                        }}
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-blue-600 dark:text-blue-400 font-bold',
                          'hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer',
                          'focus:outline-none focus:ring-2 focus:ring-blue-500/20',
                          isYearDropdownOpen &&
                            'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-200 ring-1 ring-blue-500/30',
                        )}
                        title={isRTL ? 'تغيير السنة' : 'Change year'}
                        aria-haspopup="listbox"
                        aria-expanded={isYearDropdownOpen}
                      >
                        <span>{viewYear}</span>
                        <ChevronDown
                          className={cn(
                            'h-3.5 w-3.5 transition-transform duration-150',
                            isYearDropdownOpen && 'rotate-180',
                          )}
                        />
                      </button>

                      {isYearDropdownOpen && (
                        <div
                          className={cn(
                            'absolute top-full mt-1.5 z-40',
                            'left-1/2 -translate-x-1/2',
                            'w-28 max-h-52 overflow-y-auto custom-dropdown-scrollbar',
                            'rounded-2xl border border-gray-200/80 dark:border-gray-700',
                            'bg-white dark:bg-gray-900 shadow-2xl p-1.5 space-y-1',
                            'animate-in fade-in-0 zoom-in-95 duration-100',
                          )}
                        >
                          {yearsList.map((y) => {
                            const isSelected = y === viewYear;
                            return (
                              <button
                                key={y}
                                ref={isSelected ? selectedYearButtonRef : undefined}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectYear(y);
                                }}
                                className={cn(
                                  'w-full py-1.5 px-2 text-center rounded-xl text-xs font-semibold transition-colors duration-100 cursor-pointer',
                                  isSelected
                                    ? 'bg-blue-600 text-white font-bold shadow-xs'
                                    : 'text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-gray-800 hover:text-blue-600 dark:hover:text-blue-400',
                                )}
                              >
                                {y}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={isRTL ? prevMonth : nextMonth}
                    className="p-1.5 rounded-xl hover:bg-white dark:hover:bg-gray-700/70 text-gray-600 dark:text-gray-300 transition-colors shadow-xs"
                    aria-label="Next Month"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Main Body (Calendar + Optional Time Picker) */}
                <div className={cn('flex flex-col sm:flex-row', isRTL && 'sm:flex-row-reverse')}>
                  {/* Calendar Grid Container */}
                  <div className="p-3.5 flex-1 min-w-[280px]">
                    {/* Day of Week Labels */}
                    <div className="grid grid-cols-7 mb-2 text-center">
                      {dayNames.map((d, i) => (
                        <div
                          key={i}
                          className="text-[11px] font-semibold text-gray-400 dark:text-gray-500 py-1"
                        >
                          {d}
                        </div>
                      ))}
                    </div>

                    {/* 42 Calendar Day Cells */}
                    <div className="grid grid-cols-7 gap-1">
                      {calendarDays.map((dayItem, index) => {
                        const { isCurrentMonth, isToday, isSelected, dayNum } = dayItem;
                        return (
                          <button
                            key={index}
                            type="button"
                            onClick={() => handleSelectDay(dayItem)}
                            className={cn(
                              'h-8 w-8 mx-auto flex items-center justify-center rounded-xl text-xs font-medium transition-all duration-150 select-none cursor-pointer',
                              isSelected &&
                                'bg-blue-600 text-white font-bold shadow-md shadow-blue-500/30 scale-105',
                              isToday &&
                                !isSelected &&
                                'ring-1.5 ring-blue-500 text-blue-600 dark:text-blue-400 font-bold',
                              isCurrentMonth &&
                                !isSelected &&
                                !isToday &&
                                'text-gray-800 dark:text-gray-100 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 dark:hover:text-blue-400',
                              !isCurrentMonth &&
                                !isSelected &&
                                'text-gray-400/50 dark:text-gray-600 hover:text-gray-700 dark:hover:text-gray-300',
                            )}
                          >
                            {dayNum}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Time Picker Columns (Only if datetime-local) */}
                  {isDateTime && (
                    <div
                      className={cn(
                        'p-3 border-t sm:border-t-0 sm:border-l border-gray-100 dark:border-gray-800 bg-slate-50/40 dark:bg-gray-800/20 sm:w-[210px]',
                        isRTL && 'sm:border-l-0 sm:border-r',
                      )}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700 dark:text-gray-300 mb-2.5 px-1">
                        <Clock className="h-3.5 w-3.5 text-blue-500" />
                        <span>{isRTL ? 'الوقت' : 'Time'}</span>
                      </div>

                      <div className="flex gap-2">
                        {/* Hour Column */}
                        <div className="flex-1">
                          <div className="text-[10px] font-semibold text-center text-gray-400 dark:text-gray-500 mb-1">
                            {isRTL ? 'س' : 'HR'}
                          </div>
                          <div className="h-44 overflow-y-auto custom-dropdown-scrollbar pr-1 space-y-1">
                            {hourOptions.map((h) => {
                              const isHourActive = draftHour12 === h;
                              return (
                                <button
                                  key={h}
                                  type="button"
                                  onClick={() => updateTime(h, draftMinute, draftAmPm)}
                                  className={cn(
                                    'w-full py-1 text-center rounded-lg text-xs font-semibold transition-all duration-150',
                                    isHourActive
                                      ? 'bg-blue-600 text-white shadow-xs font-bold'
                                      : 'text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-gray-800 hover:text-blue-600',
                                  )}
                                >
                                  {pad2(h)}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Minute Column */}
                        <div className="flex-1">
                          <div className="text-[10px] font-semibold text-center text-gray-400 dark:text-gray-500 mb-1">
                            {isRTL ? 'د' : 'MIN'}
                          </div>
                          <div className="h-44 overflow-y-auto custom-dropdown-scrollbar pr-1 space-y-1">
                            {minuteOptions.map((m) => {
                              const isMinActive = draftMinute === m;
                              return (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => updateTime(draftHour12, m, draftAmPm)}
                                  className={cn(
                                    'w-full py-1 text-center rounded-lg text-xs font-semibold transition-all duration-150',
                                    isMinActive
                                      ? 'bg-blue-600 text-white shadow-xs font-bold'
                                      : 'text-gray-700 dark:text-gray-300 hover:bg-blue-50 dark:hover:bg-gray-800 hover:text-blue-600',
                                  )}
                                >
                                  {pad2(m)}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* AM / PM Column */}
                        <div className="w-12 flex flex-col justify-start gap-1 pt-4">
                          <button
                            type="button"
                            onClick={() => updateTime(draftHour12, draftMinute, 'AM')}
                            className={cn(
                              'w-full py-1.5 text-center rounded-lg text-xs font-bold transition-all duration-150',
                              draftAmPm === 'AM'
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:border-blue-400',
                            )}
                          >
                            {isRTL ? 'ص' : 'AM'}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateTime(draftHour12, draftMinute, 'PM')}
                            className={cn(
                              'w-full py-1.5 text-center rounded-lg text-xs font-bold transition-all duration-150',
                              draftAmPm === 'PM'
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:border-blue-400',
                            )}
                          >
                            {isRTL ? 'م' : 'PM'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between px-3.5 py-2.5 border-t border-gray-100 dark:border-gray-800 bg-slate-50/50 dark:bg-gray-800/30">
                  <button
                    type="button"
                    onClick={handleClear}
                    className="text-xs font-medium text-gray-500 hover:text-red-500 dark:hover:text-red-400 transition-colors px-2 py-1"
                  >
                    {isRTL ? 'مسح' : 'Clear'}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSetNow}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline px-2 py-1"
                    >
                      {isDateTime ? (isRTL ? 'الآن' : 'Now') : isRTL ? 'اليوم' : 'Today'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      className="flex items-center gap-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-xs transition-colors"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{isRTL ? 'تم' : 'Done'}</span>
                    </button>
                  </div>
                </div>
              </div>,
              document.body,
            )}
        </div>

        {error && (
          <p
            id={id ? `${id}-error` : undefined}
            role="alert"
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

DateTimePicker.displayName = 'DateTimePicker';
