import { useState, useMemo } from 'react';

export function usePagination<T>(items: readonly T[], initialSize = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialSize);
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));

  // Clamp page to valid range [1, pageCount] without synchronous effect renders
  const safePage = Math.min(Math.max(1, page), pageCount);

  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  const from = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, total);

  const handlePageSize = (nextSize: number) => {
    setPageSize(nextSize);
    setPage(1);
  };

  return {
    page: safePage,
    pageSize,
    total,
    pageCount,
    pagedItems,
    from,
    to,
    setPage,
    setPageSize: handlePageSize,
  };
}
