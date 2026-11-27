import React from 'react';
import { ChevronsUpDown, ChevronUp, ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface TableHeaderCellProps {
  children?: React.ReactNode;
  sortable?: boolean;
  active?: boolean;
  direction?: 'asc' | 'desc';
  onSort?: () => void;
  className?: string;
  align?: 'left' | 'center' | 'right';
}

export function TableHeaderCell({
  children,
  sortable = false,
  active = false,
  direction = 'asc',
  onSort,
  className,
  align = 'left',
}: TableHeaderCellProps) {
  return (
    <th
      className={cn(
        'px-6 py-4 select-none',
        sortable &&
          onSort &&
          'cursor-pointer group hover:bg-gray-100/60 dark:hover:bg-gray-800/60 transition-colors',
        className,
      )}
      onClick={sortable ? onSort : undefined}
    >
      <div
        className={cn(
          'inline-flex items-center gap-1.5',
          align === 'center' && 'justify-center w-full',
          align === 'right' && 'justify-end w-full',
        )}
      >
        <span className={cn(active && 'text-blue-600 dark:text-blue-400 font-extrabold')}>
          {children}
        </span>
        {sortable &&
          (active ? (
            direction === 'asc' ? (
              <ChevronUp className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            )
          ) : (
            <ChevronsUpDown className="w-3.5 h-3.5 text-gray-400 group-hover:text-gray-600 dark:group-hover:text-gray-300 shrink-0 transition-colors" />
          ))}
      </div>
    </th>
  );
}

/**
 * Reusable header cell for the row counter (#)
 */
export function TableIndexHeader({ className }: { className?: string }) {
  return (
    <th
      className={cn(
        'w-12 px-4 py-4 text-center font-bold text-gray-500 uppercase tracking-widest select-none',
        className,
      )}
    >
      #
    </th>
  );
}

/**
 * Reusable body cell for the row counter (#)
 */
export function TableIndexCell({
  index,
  page,
  pageSize,
  className,
}: {
  index: number;
  page?: number;
  pageSize?: number;
  className?: string;
}) {
  const num = page && pageSize ? (page - 1) * pageSize + index + 1 : index + 1;
  return (
    <td
      className={cn(
        'w-12 px-4 py-4 text-center text-xs font-semibold text-gray-400 dark:text-gray-500 tabular-nums',
        className,
      )}
    >
      {num}
    </td>
  );
}
