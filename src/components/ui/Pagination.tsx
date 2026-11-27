import { useState, useRef, useEffect, useContext } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Check } from 'lucide-react';
import { LocaleContext } from '../../localization/LocaleContext';
import { cn } from '../../utils/cn';

export interface PaginationProps {
  /** Current 1-based page number */
  page: number;
  /** Number of items per page (default: 50) */
  pageSize?: number;
  /** Total item count across all pages */
  total?: number;
  /** For cursor/infinite pagination when total is unknown */
  hasMore?: boolean;
  /** Callback when page number changes */
  onPage: (page: number) => void;
  /** Optional callback when page size changes */
  onPageSize?: (pageSize: number) => void;
  /** Available page size choices (default: [10, 20, 30, 40, 50]) */
  pageSizeOptions?: number[];
  /** Whether to show rows-per-page dropdown (default: true) */
  showPageSize?: boolean;
  /** Additional CSS class names */
  className?: string;
  /** Compact mode for narrow sidebars / small cards */
  compact?: boolean;
  /** Whether pagination is embedded as a table card footer */
  cardFooter?: boolean;
}

function pageWindow(current: number, count: number): (number | '…')[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const set = new Set(
    [1, 2, current - 1, current, current + 1, count - 1, count].filter((n) => n >= 1 && n <= count),
  );
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push('…');
    out.push(n);
  });
  return out;
}

function RowsPerPageDropdown({
  size,
  options,
  onPageSize,
  isRTL,
}: {
  size: number;
  options: number[];
  onPageSize?: (next: number) => void;
  isRTL: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        disabled={!onPageSize}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={isRTL ? 'عدد الصفوف في الصفحة' : 'Rows per page'}
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'h-8.5 px-3 min-w-[60px] inline-flex items-center justify-between gap-1.5 rounded-xl border text-xs font-bold transition-all shadow-2xs cursor-pointer',
          'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-slate-800 dark:text-gray-100',
          'hover:border-blue-400 hover:bg-slate-50 dark:hover:bg-gray-700/60',
          'focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-500',
          isOpen && 'ring-2 ring-blue-500/25 border-blue-500 dark:border-blue-400 shadow-sm',
          !onPageSize && 'opacity-60 cursor-default',
        )}
      >
        <span>{size}</span>
        <ChevronDown
          size={13}
          className={cn(
            'text-gray-400 dark:text-gray-500 transition-transform duration-200',
            isOpen && 'rotate-180 text-blue-500 dark:text-blue-400',
          )}
        />
      </button>

      {isOpen && onPageSize && (
        <div
          role="listbox"
          aria-label={isRTL ? 'عدد الصفوف في الصفحة' : 'Rows per page'}
          className={cn(
            'absolute bottom-full mb-1.5 z-50 min-w-[76px]',
            isRTL ? 'right-0' : 'left-0',
            'rounded-xl border border-gray-100 dark:border-gray-700/80',
            'bg-white dark:bg-gray-900',
            'shadow-[0_10px_30px_-4px_rgba(0,0,0,0.12),0_4px_10px_-2px_rgba(0,0,0,0.04)] dark:shadow-[0_12px_32px_-4px_rgba(0,0,0,0.6)]',
            'p-1 space-y-0.5 overflow-hidden',
          )}
        >
          {options.map((opt) => {
            const isSelected = opt === size;
            return (
              <button
                key={opt}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onPageSize(opt);
                  setIsOpen(false);
                }}
                className={cn(
                  'w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all duration-150 cursor-pointer',
                  isSelected
                    ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400'
                    : 'text-slate-700 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-gray-800 hover:text-slate-900 dark:hover:text-white',
                )}
              >
                <span>{opt}</span>
                {isSelected && (
                  <Check size={12} className="text-blue-600 dark:text-blue-400 ms-1.5" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Pagination({
  page,
  pageSize = 50,
  total,
  hasMore,
  onPage,
  onPageSize,
  pageSizeOptions,
  showPageSize = true,
  className = '',
  compact = false,
  cardFooter = false,
}: PaginationProps) {
  const localeContext = useContext(LocaleContext);
  const isRTL = localeContext?.isRTL ?? false;

  const size = Math.max(1, pageSize);
  const pageCount =
    typeof total === 'number'
      ? Math.max(1, Math.ceil(total / size))
      : hasMore
        ? page + 1
        : Math.max(1, page);

  const from = total === 0 ? 0 : (page - 1) * size + 1;
  const to = typeof total === 'number' ? Math.min(page * size, total) : page * size;

  const defaultOptions = [10, 20, 30, 40, 50];
  const options =
    pageSizeOptions ??
    (defaultOptions.includes(size)
      ? defaultOptions
      : [...defaultOptions, size].sort((a, b) => a - b));

  const canPrev = page > 1;
  const canNext = typeof total === 'number' ? page < pageCount : Boolean(hasMore);

  if (compact) {
    return (
      <div
        className={cn(
          'flex items-center justify-between gap-2 p-3 border-t border-gray-100 dark:border-gray-800',
          className,
        )}
      >
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => onPage(page - 1)}
          className="min-w-8 h-8 px-2 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-slate-700 dark:text-gray-200 font-bold text-xs hover:border-blue-500 hover:text-blue-600 dark:hover:border-blue-400 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          aria-label={isRTL ? 'الصفحة السابقة' : 'Previous page'}
        >
          {isRTL ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>
        <span className="text-xs text-gray-500 dark:text-gray-400 font-semibold">
          {page} / {pageCount}
        </span>
        <button
          type="button"
          disabled={!canNext}
          onClick={() => onPage(page + 1)}
          className="min-w-8 h-8 px-2 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-slate-700 dark:text-gray-200 font-bold text-xs hover:border-blue-500 hover:text-blue-600 dark:hover:border-blue-400 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
          aria-label={isRTL ? 'الصفحة التالية' : 'Next page'}
        >
          {isRTL ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-4 flex-wrap',
        cardFooter
          ? 'px-6 py-4 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 rounded-b-3xl'
          : 'pt-4 mt-4 border-t border-gray-100 dark:border-gray-800',
        className,
      )}
    >
      {/* Left side: Item info & Rows per page */}
      <div className="flex items-center gap-3 sm:gap-4 text-xs sm:text-sm font-semibold text-gray-500 dark:text-gray-400">
        <span>
          {typeof total === 'number'
            ? total === 0
              ? isRTL
                ? 'عرض 0 من 0'
                : 'Showing 0 of 0'
              : isRTL
                ? `عرض ${from}-${to} من ${total}`
                : `Showing ${from}-${to} of ${total}`
            : isRTL
              ? `الصفحة ${page}`
              : `Page ${page}`}
        </span>

        {showPageSize && (
          <div className="inline-flex items-center gap-1.5 sm:gap-2">
            <span className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm">
              {isRTL ? 'الصفوف:' : 'Rows:'}
            </span>
            <RowsPerPageDropdown
              size={size}
              options={options}
              onPageSize={onPageSize}
              isRTL={isRTL}
            />
          </div>
        )}
      </div>

      {/* Right side: Page navigation buttons */}
      <div
        className="flex items-center gap-1.5"
        role="navigation"
        aria-label={isRTL ? 'ترقيم الصفحات' : 'Pagination'}
      >
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => onPage(page - 1)}
          className="min-w-9 h-9 px-2 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-slate-700 dark:text-gray-200 font-bold text-sm hover:border-blue-500 hover:text-blue-600 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:border-gray-200 dark:disabled:hover:border-gray-700 disabled:hover:text-slate-700 disabled:hover:bg-white dark:disabled:hover:bg-gray-800 transition-all shadow-2xs"
          aria-label={isRTL ? 'الصفحة السابقة' : 'Previous page'}
        >
          {isRTL ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>

        {pageWindow(page, pageCount).map((n, i) =>
          n === '…' ? (
            <span
              key={`gap-${i}`}
              className="px-1 text-gray-400 dark:text-gray-500 font-bold select-none text-xs"
            >
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              aria-current={n === page ? 'page' : undefined}
              onClick={() => onPage(n)}
              className={
                n === page
                  ? 'min-w-9 h-9 px-2 flex items-center justify-center rounded-xl bg-blue-600 text-white font-bold text-sm shadow-sm shadow-blue-500/20 transition-all'
                  : 'min-w-9 h-9 px-2 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-slate-700 dark:text-gray-200 font-bold text-sm hover:border-blue-500 hover:text-blue-600 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-all shadow-2xs'
              }
            >
              {n}
            </button>
          ),
        )}

        <button
          type="button"
          disabled={!canNext}
          onClick={() => onPage(page + 1)}
          className="min-w-9 h-9 px-2 flex items-center justify-center rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-slate-700 dark:text-gray-200 font-bold text-sm hover:border-blue-500 hover:text-blue-600 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:border-gray-200 dark:disabled:hover:border-gray-700 disabled:hover:text-slate-700 disabled:hover:bg-white dark:disabled:hover:bg-gray-800 transition-all shadow-2xs"
          aria-label={isRTL ? 'الصفحة التالية' : 'Next page'}
        >
          {isRTL ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
        </button>
      </div>
    </div>
  );
}
