import { useState, useMemo } from 'react';

export function useTableSort<T>(
  items: T[] = [],
  defaultKey: string = '',
  defaultDirection: 'asc' | 'desc' = 'asc',
  customGetters?: Record<string, (item: T) => unknown>,
) {
  const [sortKey, setSortKey] = useState<string>(defaultKey);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(defaultDirection);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDirection('asc');
    }
  };

  const sortedItems = useMemo(() => {
    if (!sortKey || !items || items.length === 0) return items;
    return [...items].sort((a, b) => {
      let valA: unknown;
      let valB: unknown;

      if (customGetters && customGetters[sortKey]) {
        valA = customGetters[sortKey](a);
        valB = customGetters[sortKey](b);
      } else {
        valA = (a as Record<string, unknown>)[sortKey];
        valB = (b as Record<string, unknown>)[sortKey];
      }

      if (valA == null) valA = '';
      if (valB == null) valB = '';

      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDirection === 'asc' ? valA - valB : valB - valA;
      }

      const strA = String(valA).toLowerCase();
      const strB = String(valB).toLowerCase();

      if (strA < strB) return sortDirection === 'asc' ? -1 : 1;
      if (strA > strB) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [items, sortKey, sortDirection, customGetters]);

  return {
    sortKey,
    sortDirection,
    toggleSort,
    sortedItems,
  };
}
