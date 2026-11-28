import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  catalogueKinds,
  catalogueName,
  type CatalogueKind,
  type CatalogueEntry,
  type CatalogueHotel,
} from '../../../shared/catalogue/catalogue.contracts';
import {
  emptyLocalized,
  type QuotationOptions,
} from '../../../shared/quotations/quotation.contracts';
import { TableActionsDropdown } from '../../components/ui/TableActionsDropdown';
import { CatalogueForm } from './CatalogueForm';
import { CatalogueDetailsPage } from './CatalogueDetailsPage';
import { catalogueSectionName, catalogueListPath } from './catalogue-navigation';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { ConfirmationModal } from '../../components/ui/ConfirmationModal';
import { DataState } from '../../components/ui/DataState';
import { Pagination } from '../../components/ui/Pagination';
import {
  TableHeaderCell,
  TableIndexHeader,
  TableIndexCell,
} from '../../components/ui/TableHeaderCell';
import { useTableSort } from '../../hooks/useTableSort';
import { useApiResource } from '../../lib/http/useApiResource';
import { apiRequest } from '../../lib/http/api';
import { useQuotationText } from '../quotations/quotation.labels';
import { useAuth } from '../auth/useAuth';
import { useToastContext } from '../../hooks/useToastContext';

export function CataloguePage({ mode = 'list' }: { mode?: 'list' | 'new' | 'details' }) {
  const { kind, id } = useParams();
  const { text } = useQuotationText();
  const matching = catalogueKinds.find(
    (value) => value === (kind === 'multi-day-tours' ? 'multi-day-categories' : kind),
  );
  if (!matching)
    return <PageHeader title={text('Catalogue section unavailable', 'قسم الكتالوج غير متاح')} />;
  if (mode === 'details' && id) return <CatalogueDetailsPage key={id} kind={matching} id={id} />;
  if (mode === 'new') return <NewCatalogueEntry key={matching} kind={matching} />;
  return <Directory key={matching} kind={matching} />;
}

function NewCatalogueEntry({ kind }: { kind: CatalogueKind }) {
  const { text } = useQuotationText();
  const navigate = useNavigate();
  const options = useApiResource<QuotationOptions>('/quotations/options');
  const [en, ar] = catalogueSectionName(kind);
  const list = catalogueListPath(kind);
  const returnToList = () => navigate(list);
  return (
    <div className="page-container space-y-6">
      <PageHeader
        title={text('Add New', 'إضافة جديد')}
        description={text(en, ar)}
        back={list}
        backLabel={text(`All ${en}`, `كل ${ar}`)}
        className="[&>div:first-child]:flex-wrap"
      />
      <Card>
        <CardContent>
          <DataState {...options} retry={options.reload} />
          {options.data && !options.error && (
            <CatalogueForm
              kind={kind}
              options={options.data}
              linkedIds={[]}
              onSaved={returnToList}
              onCancel={returnToList}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
function Directory({ kind }: { kind: CatalogueKind }) {
  const { text, isRTL } = useQuotationText();
  const { csrfToken } = useAuth();
  const toast = useToastContext();
  const language = isRTL ? 'ar' : 'en';
  const navigate = useNavigate();
  const listPath = catalogueListPath(kind);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [edit, setEdit] = useState<CatalogueEntry | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CatalogueEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const options = useApiResource<QuotationOptions>('/quotations/options');
  const list = useApiResource<{ entries: CatalogueEntry[]; hasMore: boolean; pageSize?: number }>(
    `/catalogue/${kind}?${new URLSearchParams({ search, page: String(page), pageSize: String(pageSize) })}`,
  );
  const bundle = useApiResource<CatalogueHotel>(
    edit && kind === 'hotels' ? `/catalogue/hotels/${edit.id}/bundle` : null,
  );
  const entries = list.data?.entries ?? [];
  const { sortKey, sortDirection, toggleSort, sortedItems } = useTableSort(entries, '', 'asc', {
    name: (item) => catalogueName(item.name, language),
  });
  function saved() {
    setEdit(null);
    list.reload();
    options.reload();
  }
  async function executeDelete() {
    if (!confirmDelete || !csrfToken) return;
    setDeleting(true);
    try {
      await apiRequest(`/catalogue/${kind}/${confirmDelete.id}`, {
        method: 'DELETE',
        csrfToken,
      });
      toast.success(text('Catalogue entry deleted.', 'تم حذف سجل الكتالوج بنجاح.'));
      setConfirmDelete(null);
      if (edit && edit.id === confirmDelete.id) {
        setEdit(null);
      }
      list.reload();
      options.reload();
    } catch {
      toast.error(text('Could not delete this entry.', 'تعذّر حذف هذا السجل.'));
    } finally {
      setDeleting(false);
    }
  }
  return (
    <div className="page-container space-y-6">
      <PageHeader
        title={text(...catalogueSectionName(kind))}
        actions={
          <Button
            type="button"
            className="bg-white text-blue-700 hover:bg-blue-50"
            onClick={() => navigate(listPath + '/new')}
          >
            <Plus size={16} />
            {text('Add new', 'إضافة جديد')}
          </Button>
        }
      />
      {edit && (
        <Card>
          <CardContent>
            <DataState {...options} retry={options.reload} />
            {kind === 'hotels' && <DataState {...bundle} retry={bundle.reload} />}
            {options.data && (kind !== 'hotels' || bundle.data?.hotel.id === edit.id) && (
              <CatalogueForm
                key={edit.id}
                kind={kind}
                entry={edit}
                options={options.data}
                linkedIds={bundle.data?.options.map((option) => option.id) ?? []}
                onSaved={saved}
                onCancel={() => setEdit(null)}
                onDelete={() => setConfirmDelete(edit)}
              />
            )}
          </CardContent>
        </Card>
      )}
      <Card>
        <CardContent className="space-y-4">
          <Input
            id="catalogue-search"
            label={text('Search', 'بحث')}
            maxLength={160}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <div className="table-container">
            <table className="table-premium">
              <thead>
                <tr>
                  <TableIndexHeader />
                  <TableHeaderCell
                    sortable
                    active={sortKey === 'name'}
                    direction={sortDirection}
                    onSort={() => toggleSort('name')}
                  >
                    {text('Name', 'الاسم')}
                  </TableHeaderCell>
                  <TableHeaderCell
                    sortable
                    active={sortKey === 'details'}
                    direction={sortDirection}
                    onSort={() => toggleSort('details')}
                  >
                    {text('Details', 'التفاصيل')}
                  </TableHeaderCell>
                  <TableHeaderCell
                    sortable
                    active={sortKey === 'status'}
                    direction={sortDirection}
                    onSort={() => toggleSort('status')}
                  >
                    {text('Status', 'الحالة')}
                  </TableHeaderCell>
                  <th>{text('Actions', 'الإجراءات')}</th>
                </tr>
              </thead>
              <tbody>
                {sortedItems.map((entry, index) => (
                  <tr key={entry.id}>
                    <TableIndexCell index={index} page={page} pageSize={20} />
                    <td className="font-semibold" dir="auto">
                      {catalogueName(entry.name, language)}
                    </td>
                    <td>
                      {kind === 'rooms' ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>
                            {entry.hotelName
                              ? catalogueName(entry.hotelName, language)
                              : catalogueName(
                                  options.data?.catalogue.hotels.find((h) => h.id === entry.hotelId)
                                    ?.name ?? emptyLocalized(),
                                  language,
                                ) || '—'}
                          </span>
                          {entry.details.price && (
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                              •{' '}
                              <bdi>
                                {entry.details.price} {entry.details.currency ?? ''}
                              </bdi>
                            </span>
                          )}
                        </div>
                      ) : entry.details.rating ? (
                        <div className="flex items-center gap-2">
                          <span
                            className="text-amber-500 font-bold"
                            aria-label={`${entry.details.rating} stars`}
                          >
                            {'★'.repeat(Number(entry.details.rating))}
                          </span>
                          {entry.details.destinationId && (
                            <span className="text-xs text-slate-500">
                              (
                              {catalogueName(
                                options.data?.catalogue.destinations.find(
                                  (d) => d.id === entry.details.destinationId,
                                )?.name ?? emptyLocalized(),
                                language,
                              )}
                              )
                            </span>
                          )}
                        </div>
                      ) : entry.details.price ? (
                        <bdi className="font-medium">
                          {entry.details.price} {entry.details.currency}
                        </bdi>
                      ) : (
                        entry.slug || '—'
                      )}
                    </td>
                    <td>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          entry.active
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {entry.active ? text('Active', 'نشط') : text('Inactive', 'غير نشط')}
                      </span>
                    </td>
                    <td>
                      <TableActionsDropdown
                        label={text('Actions', 'الإجراءات')}
                        actions={[
                          {
                            icon: Eye,
                            label: text('View Details', 'عرض التفاصيل'),
                            onClick: () => navigate(listPath + '/' + entry.id),
                          },
                          {
                            icon: Pencil,
                            label: text('Edit', 'تعديل'),
                            onClick: () => setEdit(entry),
                          },
                          {
                            icon: Trash2,
                            label: text('Delete', 'حذف'),
                            variant: 'danger',
                            onClick: () => setConfirmDelete(entry),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DataState {...list} empty={!list.data?.entries.length} retry={list.reload} />
          {list.data && (
            <Pagination
              page={page}
              pageSize={list.data.pageSize ?? pageSize}
              hasMore={list.data.hasMore}
              onPage={(next) => setPage(next)}
              onPageSize={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          )}
        </CardContent>
      </Card>
      {confirmDelete && (
        <ConfirmationModal
          isOpen={Boolean(confirmDelete)}
          title={text('Confirm Deletion', 'تأكيد الحذف')}
          message={text(
            `Are you sure you want to delete "${catalogueName(confirmDelete.name, language)}"? This cannot be undone.`,
            `هل أنت متأكد من حذف "${catalogueName(confirmDelete.name, language)}"؟ لا يمكن التراجع عن هذا الإجراء.`,
          )}
          variant="danger"
          confirmText={text('Delete', 'حذف')}
          cancelText={text('Cancel', 'إلغاء')}
          isLoading={deleting}
          onClose={() => setConfirmDelete(null)}
          onConfirm={() => void executeDelete()}
        />
      )}
    </div>
  );
}
