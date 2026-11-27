import { useEffect, useState } from 'react';
import { Search, Download, FileText } from 'lucide-react';
import { usePortal } from './usePortal';
import { useLocale } from '../../localization/useLocale';
import { Card, CardContent } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Pagination } from '../../components/ui/Pagination';
import { usePagination } from '../../hooks/usePagination';
import type { PortalDocumentRecord } from '../../../shared/portal/portal.contracts';

export function PortalDocumentsPage() {
  const { portalFetch } = usePortal();
  const { isRTL } = useLocale();
  const [documents, setDocuments] = useState<PortalDocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    portalFetch<PortalDocumentRecord[]>('/documents')
      .then((data) => setDocuments(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [portalFetch]);

  const filtered = documents.filter((d) => {
    const term = search.toLowerCase();
    return (
      d.title.toLowerCase().includes(term) ||
      (d.reference && d.reference.toLowerCase().includes(term))
    );
  });

  const pagination = usePagination(filtered, 10);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {isRTL ? 'المستندات والعقود والملفات' : 'Shared Documents & Contracts'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isRTL
              ? 'العقود الرسمية، وثائق السفر، والمقترحات المعتمدة لشركتك.'
              : 'Official agreements, travel documents, and verified proposals for your organization.'}
          </p>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs">
        <CardContent className="p-4 sm:p-5">
          <div className="relative">
            <Search className="absolute top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 start-4" />
            <Input
              aria-label={isRTL ? 'بحث في المستندات' : 'Search documents'}
              placeholder={isRTL ? 'ابحث باسم الملف أو الرقم المرجعي…' : 'Search documents…'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 bg-slate-50 dark:bg-slate-950 border-0 rounded-2xl font-medium ps-11"
            />
          </div>
        </CardContent>
      </Card>

      {/* Documents List */}
      <Card className="rounded-3xl border border-slate-200/70 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 text-slate-500 text-xs uppercase tracking-wider font-bold">
                <th className="py-4 px-6 text-start">{isRTL ? 'اسم المستند' : 'Document Name'}</th>
                <th className="py-4 px-6 text-start">{isRTL ? 'النوع' : 'Category'}</th>
                <th className="py-4 px-6 text-start">{isRTL ? 'المرجع' : 'Reference'}</th>
                <th className="py-4 px-6 text-start">{isRTL ? 'تاريخ التحديث' : 'Date'}</th>
                <th className="py-4 px-6 text-center">{isRTL ? 'الإجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {loading ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-slate-400">
                    {isRTL ? 'جاري تحميل المستندات…' : 'Loading documents…'}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-slate-400">
                    {isRTL ? 'لا توجد مستندات مسجلة حالياً.' : 'No documents available.'}
                  </td>
                </tr>
              ) : (
                pagination.pagedItems.map((d) => (
                  <tr
                    key={d.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-850/50 transition-colors"
                  >
                    <td className="py-4 px-6 font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center shrink-0">
                        <FileText size={16} />
                      </div>
                      <span className="truncate max-w-sm">{d.title}</span>
                    </td>
                    <td className="py-4 px-6 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {d.kind}
                    </td>
                    <td className="py-4 px-6 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {d.reference || '—'}
                    </td>
                    <td className="py-4 px-6 text-slate-500 whitespace-nowrap">
                      {d.date ? new Date(d.date).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-4 px-6 text-center whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => window.open(`/q/${d.id}`, '_blank')}
                        className="rounded-xl border-slate-200 dark:border-slate-800 gap-1.5 font-semibold text-xs h-8 px-3"
                      >
                        <Download size={14} />
                        <span>{isRTL ? 'تحميل' : 'Download'}</span>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > 0 && (
          <Pagination
            page={pagination.page}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onPage={pagination.setPage}
            onPageSize={pagination.setPageSize}
            pageSizeOptions={[5, 10, 20]}
            cardFooter
          />
        )}
      </Card>
    </div>
  );
}
