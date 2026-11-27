import React, { forwardRef } from 'react';
import { cn } from '../../utils/cn';
import { ltrValueClassName, ltrValueProps } from '../../localization/direction';
import { useLocale } from '../../localization/useLocale';
import { PhoneInput } from './PhoneInput';
import { DateTimePicker } from './DateTimePicker';
import type { Country } from './countries';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  onCountryChange?: (country: Country) => void;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, className, onCountryChange, ...props }, ref) => {
    const { direction, isRTL } = useLocale();

    if (props.type === 'tel') {
      return (
        <PhoneInput
          ref={ref}
          label={label}
          error={error}
          className={className}
          onCountryChange={onCountryChange}
          {...props}
        />
      );
    }

    if (props.type === 'datetime-local' || props.type === 'date') {
      return (
        <DateTimePicker
          ref={ref}
          label={label}
          error={error}
          className={className}
          type={props.type}
          {...props}
        />
      );
    }

    const isLogicalLtrValue =
      props.type === 'email' ||
      props.type === 'url' ||
      props.type === 'number' ||
      props.type === 'date' ||
      props.type === 'datetime-local' ||
      props.type === 'time';

    return (
      <div className={cn('ui-field space-y-1', isRTL && 'rtl-safe-field')}>
        {label && (
          <label
            htmlFor={props.id}
            className={cn(
              'ui-field-label block text-sm font-medium text-gray-700 dark:text-gray-300',
              isRTL && 'text-right',
            )}
          >
            {label}
          </label>
        )}
        <input
          ref={ref}
          aria-invalid={Boolean(error)}
          aria-describedby={error && props.id ? `${props.id}-error` : undefined}
          {...(isLogicalLtrValue ? ltrValueProps : { dir: direction })}
          className={cn(
            'ui-field-control block w-full rounded-2xl h-12 border-0 px-4 py-2 shadow-sm',
            'placeholder-gray-400 dark:placeholder-gray-500 bg-slate-50 dark:bg-gray-800',
            'text-gray-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500',
            'transition-all duration-200',
            isRTL && !isLogicalLtrValue && 'text-right',
            isLogicalLtrValue && ltrValueClassName,
            error && 'border-red-500 focus:ring-red-500',
            className,
          )}
          {...props}
        />
        {error && (
          <p
            id={props.id ? `${props.id}-error` : undefined}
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

Input.displayName = 'Input';
