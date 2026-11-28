import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';
import { useLocale } from '../../localization/useLocale';
import { pickDirectionalValue } from '../../localization/direction';
import { cn } from '../../utils/cn';

export interface ActionItem {
  icon: React.ElementType;
  label: string;
  onClick: (e: React.MouseEvent) => void;
  variant?: 'default' | 'danger';
  hidden?: boolean;
}

interface TableActionsDropdownProps {
  actions: ActionItem[];
  label?: string;
  triggerClassName?: string;
  triggerIconClassName?: string;
}

export const TableActionsDropdown: React.FC<TableActionsDropdownProps> = ({
  actions,
  label = 'Actions',
  triggerClassName,
  triggerIconClassName,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [keyboardOpened, setKeyboardOpened] = useState(false);
  const { direction } = useLocale();
  const [coords, setCoords] = useState({ top: 0, left: 0, right: 0, openUpwards: false });

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleScroll = (event: Event) => {
      if (dropdownRef.current && dropdownRef.current.contains(event.target as Node)) {
        return;
      }
      if (isOpen) setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      timeoutId = setTimeout(() => {
        window.addEventListener('scroll', handleScroll, true);
        window.addEventListener('resize', handleScroll);
      }, 100);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      clearTimeout(timeoutId);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [isOpen]);

  useLayoutEffect(() => {
    if (isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUpwards = spaceBelow < 220 && spaceAbove > spaceBelow;

      setCoords({
        top: openUpwards ? rect.top + window.scrollY : rect.bottom + window.scrollY,
        left: rect.left + window.scrollX,
        right: rect.right + window.scrollX,
        openUpwards,
      });
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && keyboardOpened) dropdownRef.current?.querySelector('button')?.focus();
  }, [isOpen, keyboardOpened]);

  const visibleActions = actions.filter((a) => !a.hidden);
  if (visibleActions.length === 0) return null;

  const DROPDOWN_WIDTH = 160;

  const dropdownStyle: React.CSSProperties = {
    position: 'absolute',
    top: `${coords.top}px`,
    marginTop: coords.openUpwards ? '-4px' : '4px',
    transform: coords.openUpwards ? 'translateY(-100%)' : 'none',
    zIndex: 9999,
  };

  const windowWidth = typeof window !== 'undefined' ? window.innerWidth : 1024;
  if (direction === 'rtl') {
    const maxLeft = windowWidth - DROPDOWN_WIDTH - 8;
    dropdownStyle.left = `${Math.min(maxLeft, Math.max(8, coords.left))}px`;
  } else {
    const idealLeft = coords.right - DROPDOWN_WIDTH;
    dropdownStyle.left = `${Math.max(8, Math.min(windowWidth - DROPDOWN_WIDTH - 8, idealLeft))}px`;
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        onClick={(e) => {
          e.stopPropagation();
          setKeyboardOpened(e.detail === 0);
          setIsOpen(!isOpen);
        }}
        className={cn(
          'p-1.5 text-gray-400 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/40 inline-flex items-center justify-center',
          triggerClassName,
        )}
      >
        <MoreHorizontal className={cn('h-4 w-4', triggerIconClassName)} />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={dropdownRef}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              event.stopPropagation();
              setIsOpen(false);
              buttonRef.current?.focus();
            }}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
            }}
            style={dropdownStyle}
            className="w-40 min-w-[150px] rounded-lg bg-white dark:bg-gray-800 shadow-lg ring-1 ring-black/5 dark:ring-white/10 focus:outline-none p-1 space-y-0.5 overflow-hidden text-xs"
          >
            {visibleActions.map((action, index) => {
              const Icon = action.icon;
              const isDanger = action.variant === 'danger';
              return (
                <button
                  key={index}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsOpen(false);
                    if (keyboardOpened) buttonRef.current?.focus();
                    action.onClick(e);
                  }}
                  className={cn(
                    'w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors',
                    isDanger
                      ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20'
                      : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/60',
                    pickDirectionalValue(
                      direction,
                      'text-left justify-start',
                      'text-right justify-start flex-row-reverse',
                    ),
                  )}
                >
                  <Icon
                    className={cn(
                      'h-3.5 w-3.5 shrink-0',
                      isDanger
                        ? 'text-red-500 dark:text-red-400'
                        : 'text-gray-400 dark:text-gray-400',
                    )}
                  />
                  <span className="truncate">{action.label}</span>
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
};
