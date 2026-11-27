import React from 'react';
import { cn } from '../../utils/cn';
import { pickDirectionalValue } from '../../localization/direction';
import { useLocale } from '../../localization/useLocale';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  ...props
}) => {
  const { direction } = useLocale();
  const baseStyles =
    'ui-button inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 hover:-translate-y-0.5 hover:shadow-md';

  const variants = {
    primary:
      'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500 shadow-xs hover:shadow-md hover:shadow-blue-500/20',
    secondary: 'bg-gray-600 text-white hover:bg-gray-700 focus:ring-gray-500',
    outline:
      'border border-slate-200/90 dark:border-gray-700/80 bg-white/70 dark:bg-gray-800/70 backdrop-blur-md text-gray-700 dark:text-gray-200 hover:bg-white dark:hover:bg-gray-800 hover:border-slate-300 dark:hover:border-gray-600 hover:shadow-sm focus:ring-blue-500',
    ghost:
      'text-gray-700 dark:text-gray-200 border border-transparent hover:bg-slate-100/75 dark:hover:bg-slate-800/60 hover:backdrop-blur-md hover:border-slate-200/80 dark:hover:border-slate-700/60 hover:shadow-xs focus:ring-gray-500',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-base',
  };

  let defaultTitle = '';
  if (!props.title && children) {
    let text = '';
    React.Children.forEach(children, (child) => {
      if (typeof child === 'string' || typeof child === 'number') {
        text += child;
      }
    });
    defaultTitle = text.trim();
  }

  return (
    <button
      type={props.type ?? 'button'}
      title={props.title || (defaultTitle ? defaultTitle : undefined)}
      className={cn(
        baseStyles,
        variants[variant],
        sizes[size],
        (disabled || loading) && 'opacity-50 cursor-not-allowed',
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && (
        <svg
          className={cn('h-4 w-4 animate-spin', pickDirectionalValue(direction, '-ml-1', '-mr-1'))}
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      )}
      {children}
    </button>
  );
};
