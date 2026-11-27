import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Download, Eye, FileText } from 'lucide-react';
import type { FinanceInvoiceList, FinanceOptions } from '../../../shared/finance/finance.contracts';
import { formatFinanceMoney } from '../../../shared/finance/money';
import { useApiResource } from '../../lib/http/useApiResource';
import { apiRequest } from '../../lib/http/api';
import { useAuth } from '../auth/useAuth';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { DataState } from '../../components/ui/DataState';
import { formatDate } from '../../utils/format';
import {
  TableHeaderCell,
  TableIndexHeader,
  TableIndexCell,
} from '../../components/ui/TableHeaderCell';
import { useCsvExport } from '../../hooks/useCsvExport';
import { useFinanceCopy } from './finance.copy';
import { useInvoiceCopy } from './invoice.copy';
import { FinanceHeading, FinancePagination } from './FinanceComponents';
export function InvoicesPage() {
  const exportCsv = useCsvExport();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { copy, label, isRTL, locale, intlLocale } = useFinanceCopy();
  const invoiceCopy = useInvoiceCopy().copy;
  const [filters, setFilters] = useState({
    search: '',
    party: '',
    invoiceStatus: '',
    currency: '',
    sortKey: '',
    sortDirection: 'asc',
    page: '1',
    pageSize: '50',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const options = useApiResource<FinanceOptions>('/finance/options');
  const query = new URLSearchParams(filters).toString();
  const resource = useApiResource<FinanceInvoiceList>('/finance/invoices?' + query);
  const activeCurrency =
    filters.currency ||
    resource.data?.currency ||
    options.data?.defaultCurrency ||
    options.data?.baseCurrency ||
    '';
  const filter = (key: keyof typeof filters, value: string) =>
    setFilters((previous) => ({ ...previous, page: '1', [key]: value }));
  const invoices = resource.data?.invoices ?? [];
  const toggleSort = (key: string) => {
    setFilters((prev) => ({
      ...prev,
      page: '1',
      sortKey: key,
      sortDirection: prev.sortKey === key && prev.sortDirection === 'asc' ? 'desc' : 'asc',
    }));
  };
  const sortKey = filters.sortKey;
  const sortDirection = filters.sortDirection as 'asc' | 'desc';
  if (!user?.roles.includes('admin'))
    return <p role="alert">{isRTL ? 'غير مصرح' : 'Access denied'}</p>;
  async function download() {
    setBusy(true);
    setError('');
    try {
      const result = await apiRequest<FinanceInvoiceList>('/finance/invoices/export?' + query);
      exportCsv('invoices.csv', [
        [
          copy.invoiceNumber,
          copy.bookingId,
          copy.party,
          copy.billTo,
          copy.invoiceState,
          isRTL ? 'حالة السداد' : 'Payment Status',
          copy.currency,
          copy.amount,
          isRTL ? 'المدفوع' : 'Paid',
          isRTL ? 'المتبقي' : 'Balance',
          copy.issuedOn,
          copy.dueOn,
        ],
        ...result.invoices.map((invoice) => [
          invoice.number,
          invoice.bookingReference,
          label(invoice.party),
          invoice.billTo,
          label(invoice.status),
          invoice.paymentStatus || 'unpaid',
          invoice.currency,
          invoice.amount,
          invoice.paidAmount || '0.00',
          invoice.outstandingBalance || invoice.amount,
          invoice.issuedOn,
          invoice.dueOn,
        ]),
      ]);
    } catch {
      setError(copy.exportFailed);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="w-full space-y-6 pb-8">
      <FinanceHeading
        title={copy.invoices}
        description={invoiceCopy.subtitle}
        back
        actions={
          <>
            <Button
              className="bg-white/10 text-white hover:bg-white/20"
              onClick={() => navigate('/finance/supplier-invoice')}
            >
              <FileText size={16} />
              {copy.supplierInvoice}
            </Button>
            <Button
              className="bg-white text-blue-600 hover:bg-gray-50"
              onClick={() => navigate('/finance/issue-invoice')}
            >
              <Plus size={16} />
              {copy.issueInvoice}
            </Button>
          </>
        }
      />
      {resource.data?.source.status === 'pending_trips' && (
        <p className="text-sm text-gray-500">{invoiceCopy.pending}</p>
      )}
      <Card className="card-premium">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4 items-center">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input
                aria-label={copy.invoiceSearch}
                placeholder={copy.invoiceSearch}
                className="ps-10"
                value={filters.search}
                onChange={(event) => filter('search', event.target.value)}
              />
            </div>
            <Select
              aria-label={copy.party}
              value={filters.party}
              onChange={(event) => filter('party', event.target.value)}
            >
              <option value="">{copy.allParties}</option>
              <option value="customer">{label('customer')}</option>
              <option value="supplier">{label('supplier')}</option>
            </Select>
            <Select
              aria-label={copy.invoiceState}
              value={filters.invoiceStatus}
              onChange={(event) => filter('invoiceStatus', event.target.value)}
            >
              <option value="">{copy.allStatus}</option>
              {['draft', 'issued', 'void'].map((status) => (
                <option key={status} value={status}>
                  {label(status)}
                </option>
              ))}
            </Select>
            {(options.data?.currencies.length ?? 0) > 1 && (
              <Select
                aria-label={copy.currency}
                value={activeCurrency}
                onChange={(event) => filter('currency', event.target.value)}
                className="w-full md:w-28"
              >
                {options.data?.currencies.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </Select>
            )}
            <Button
              variant="outline"
              disabled={!resource.data || resource.error || resource.loading}
              loading={busy}
              onClick={() => void download()}
            >
              <Download size={16} />
              {copy.export}
            </Button>
          </div>
        </CardContent>
      </Card>
      {error && (
        <p role="alert" className="text-red-600">
          {error}
        </p>
      )}
      <div className="table-container">
        <table className="table-premium">
          <thead>
            <tr>
              <TableIndexHeader />
              <TableHeaderCell
                sortable
                active={sortKey === 'number'}
                direction={sortDirection}
                onSort={() => toggleSort('number')}
              >
                {copy.invoiceNumber}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'bookingReference'}
                direction={sortDirection}
                onSort={() => toggleSort('bookingReference')}
              >
                {copy.bookingId}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'billTo'}
                direction={sortDirection}
                onSort={() => toggleSort('billTo')}
              >
                {copy.billTo}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'kind'}
                direction={sortDirection}
                onSort={() => toggleSort('kind')}
              >
                {copy.kind}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'amount'}
                direction={sortDirection}
                onSort={() => toggleSort('amount')}
              >
                {copy.amount}
              </TableHeaderCell>
              <th>{isRTL ? 'المدفوع' : 'Paid'}</th>
              <th>{isRTL ? 'المتبقي' : 'Balance'}</th>
              <TableHeaderCell
                sortable
                active={sortKey === 'issuedOn'}
                direction={sortDirection}
                onSort={() => toggleSort('issuedOn')}
              >
                {copy.issuedOn}
              </TableHeaderCell>
              <TableHeaderCell
                sortable
                active={sortKey === 'status'}
                direction={sortDirection}
                onSort={() => toggleSort('status')}
              >
                {copy.invoiceState}
              </TableHeaderCell>
              <th>{isRTL ? 'حالة السداد' : 'Payment Status'}</th>
              <th>{copy.actions}</th>
            </tr>
          </thead>
          <tbody>
            {!resource.error &&
              invoices.map((invoice, index) => (
                <tr key={invoice.id}>
                  <TableIndexCell
                    index={index}
                    page={Number(filters.page) || 1}
                    pageSize={resource.data?.pageSize ?? 10}
                  />
                  <td className="font-bold bidi-isolate">
                    {invoice.referenceCode || invoice.number || copy.draft}
                    {invoice.number &&
                      invoice.referenceCode &&
                      invoice.number !== invoice.referenceCode && (
                        <span className="block text-[10px] text-gray-400 font-normal">
                          {invoice.number}
                        </span>
                      )}
                  </td>
                  <td className="bidi-isolate">{invoice.bookingReference || '—'}</td>
                  <td>
                    {invoice.billTo}
                    <p className="text-xs text-gray-500">{label(invoice.party)}</p>
                  </td>
                  <td>{label(invoice.kind)}</td>
                  <td className="font-bold bidi-isolate">
                    {formatFinanceMoney(invoice.amount, invoice.currency, intlLocale)}
                  </td>
                  <td className="bidi-isolate text-emerald-600 font-semibold">
                    {invoice.paidAmount
                      ? formatFinanceMoney(invoice.paidAmount, invoice.currency, intlLocale)
                      : '—'}
                  </td>
                  <td className="bidi-isolate text-rose-600 font-semibold">
                    {invoice.outstandingBalance
                      ? formatFinanceMoney(invoice.outstandingBalance, invoice.currency, intlLocale)
                      : '—'}
                  </td>
                  <td>{invoice.issuedOn ? formatDate(invoice.issuedOn, { locale }) : '—'}</td>
                  <td>
                    <StatusBadge
                      variant={
                        invoice.status === 'issued'
                          ? 'emerald'
                          : invoice.status === 'void'
                            ? 'rose'
                            : 'gray'
                      }
                    >
                      {label(invoice.status)}
                    </StatusBadge>
                  </td>
                  <td>
                    <StatusBadge
                      variant={
                        invoice.paymentStatus === 'paid'
                          ? 'emerald'
                          : invoice.paymentStatus === 'partially_paid'
                            ? 'amber'
                            : invoice.paymentStatus === 'void'
                              ? 'rose'
                              : 'blue'
                      }
                    >
                      {invoice.paymentStatus === 'paid'
                        ? isRTL
                          ? 'مدفوعة'
                          : 'Paid'
                        : invoice.paymentStatus === 'partially_paid'
                          ? isRTL
                            ? 'مدفوعة جزئياً'
                            : 'Partial'
                          : invoice.paymentStatus === 'void'
                            ? isRTL
                              ? 'ملغاة'
                              : 'Void'
                            : isRTL
                              ? 'غير مدفوعة'
                              : 'Unpaid'}
                    </StatusBadge>
                  </td>
                  <td>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={copy.viewDetails}
                      onClick={() => navigate(`/finance/invoices/${invoice.id}`)}
                    >
                      <Eye size={16} />
                    </Button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <DataState {...resource} empty={!invoices.length} retry={resource.reload} />
      </div>
      {resource.data && (
        <FinancePagination
          {...resource.data}
          onPage={(page) => filter('page', page)}
          onPageSize={(size) => filter('pageSize', String(size))}
        />
      )}
    </div>
  );
}
